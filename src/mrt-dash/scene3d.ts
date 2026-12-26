import * as THREE from 'three';
import {
  CORRIDOR_BOTTOM_Z,
  CORRIDOR_HALF_W,
  CORRIDOR_TOP_Z,
} from './simulation';
import { CrowdEntity, CrowdKind, MrtSnapshot } from './types';

const OUTLINE_COLOR = 0x2c2038;
const SHIRT_PALETTE = [
  0x74c7ff, // sky blue
  0x8be2b4, // mint
  0xffd68a, // butter yellow
  0xd5b3ff, // lavender
  0xffb3ba, // blush
  0xf2f6ff, // crisp white
];

function createToonGradientMap(): THREE.DataTexture {
  // 3-step soft storybook cel-shading ramp (matches neochi-hitsuji's warm soft shading!)
  const colors = new Uint8Array([165, 165, 178, 255, 226, 226, 232, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createPlatformFloorTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Cozy Taipei MRT tiled platform in soft periwinkle/slate quilt grid (1:1 neochi visual rhythm!)
  const cols = 6;
  const rows = 14;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const alt = (r + col) % 2 === 0;
      ctx.fillStyle = alt ? '#7b87be' : '#6c77b0';
      ctx.fillRect(col * cw, r * ch, cw, ch);

      // Subtle inner tile frame
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col * cw + 5, r * ch + 5, cw - 10, ch - 10);

      // Subtle Taipei MRT directional waiting chevrons down the center lanes
      if ((col === 1 || col === 4) && r % 3 === 1 && r < rows - 2) {
        ctx.strokeStyle = 'rgba(255, 245, 210, 0.25)';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const cx = (col + 0.5) * cw;
        const cy = (r + 0.5) * ch;
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy + 8);
        ctx.lineTo(cx, cy - 8);
        ctx.lineTo(cx + 14, cy + 8);
        ctx.stroke();
      }
    }
  }

  // Bottom iconic Taipei MRT yellow tactile safety strip!
  const stripY = h - 76;
  ctx.fillStyle = '#f8d24b';
  ctx.fillRect(0, stripY, w, 40);
  // Embossed tactile bumps
  ctx.fillStyle = '#d9a91e';
  for (let x = 14; x < w; x += 26) {
    ctx.beginPath();
    ctx.arc(x, stripY + 12, 4.5, 0, Math.PI * 2);
    ctx.arc(x, stripY + 28, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crisp white platform edge border
  ctx.fillStyle = '#eef4ff';
  ctx.fillRect(0, stripY + 40, w, 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createRailStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const stripes = 18;
  const sh = c.height / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#68b9f5' : '#fff5e0';
    ctx.fillRect(0, i * sh, c.width, sh + 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createMrtHeaderTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f65b3';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 82, 512, 14);

  // BL Badge
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(22, 16, 68, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#0f65b3';
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BL', 56, 43);

  ctx.fillStyle = '#fff9e6';
  ctx.font = '900 34px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('板南線 · 即將關門', 110, 44);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarFieldTexture(): THREE.CanvasTexture {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,252,240,1)');
  g.addColorStop(0.35, 'rgba(255,244,215,0.7)');
  g.addColorStop(1, 'rgba(255,244,215,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(c);
}

interface BumpParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface ShockRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface CrowdMeshRecord {
  group: THREE.Group;
  kind: CrowdKind;
  shirtMat: THREE.MeshToonMaterial;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  bodyRoot: THREE.Object3D;
}

export class MrtDashScene3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private gradientMap: THREE.DataTexture;
  private outlineMat: THREE.MeshBasicMaterial;
  private resizeObserver: ResizeObserver;

  private mainGroup = new THREE.Group();
  private dioramaGroup = new THREE.Group();
  private heroGroup = new THREE.Group();
  private heroBodyRoot = new THREE.Group();
  private heroLeftLeg!: THREE.Object3D;
  private heroRightLeg!: THREE.Object3D;
  private heroLeftArm!: THREE.Object3D;
  private heroRightArm!: THREE.Object3D;
  private punchGloveGroup!: THREE.Group;
  private punchArcMesh!: THREE.Mesh;
  private punchArcMat!: THREE.MeshBasicMaterial;
  private shockRings: ShockRing[] = [];
  private ringGeom = new THREE.RingGeometry(0.35, 0.56, 24);
  private coralSparkMat = new THREE.MeshBasicMaterial({ color: 0xff6b84 });

  private dioramaHero = new THREE.Group();
  private dioramaCulpritSlot = new THREE.Group();
  private dioramaCulpritKind: CrowdKind | null = null;
  private dioramaCulpritShirt = -1;

  private crowdMap = new Map<number, CrowdMeshRecord>();
  private crowdPool: Record<CrowdKind, CrowdMeshRecord[]> = {
    commuter: [],
    backpacker: [],
    luggage: [],
    phone_dasher: [],
  };

  private floatingProps: Array<{ obj: THREE.Object3D; baseY: number; phase: number; rotSpeed: number }> = [];
  private doorBeacons: THREE.MeshBasicMaterial[] = [];
  private loseBarMat!: THREE.MeshBasicMaterial;
  private sunClockMesh!: THREE.Mesh;
  private sunClockGlowMat!: THREE.MeshBasicMaterial;
  private starsPoints!: THREE.Points;

  private particles: BumpParticle[] = [];
  private sparkGeom = new THREE.SphereGeometry(0.09, 7, 6);
  private sweatMat = new THREE.MeshBasicMaterial({ color: 0x9be7ff });
  private starMat = new THREE.MeshBasicMaterial({ color: 0xffe46b });

  private camPos = new THREE.Vector3(0, 3.2, 6.2);
  private camLook = new THREE.Vector3(0, 1.0, -0.5);
  private targetCamPos = new THREE.Vector3();
  private targetCamLook = new THREE.Vector3();
  private projTmp = new THREE.Vector3();

  private time = 0;
  private shake = 0;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#272b5e');
    this.scene.fog = new THREE.Fog('#272b5e', 20, 44);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 70);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.gradientMap = createToonGradientMap();
    this.outlineMat = new THREE.MeshBasicMaterial({
      color: OUTLINE_COLOR,
      side: THREE.BackSide,
    });

    this.setupLights();
    this.scene.add(this.mainGroup);
    this.scene.add(this.dioramaGroup);
    this.dioramaGroup.visible = false;

    this.buildSkyAndClouds();
    this.buildMrtCorridor();
    this.buildHeroCharacter();
    this.buildResultDiorama();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
  }

  private toonMat(color: number, extra?: Partial<THREE.MeshToonMaterialParameters>): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({
      color,
      gradientMap: this.gradientMap,
      ...extra,
    });
  }

  private makeOutlined(
    geom: THREE.BufferGeometry,
    mat: THREE.Material | THREE.Material[],
    outlineScale = 1.075
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(geom, mat));
    const outline = new THREE.Mesh(geom, this.outlineMat);
    outline.scale.setScalar(outlineScale);
    grp.add(outline);
    return grp;
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0xf6f0ff, 0x454684, 1.35);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4dd, 1.25);
    key.position.set(5, 13, 8);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x9bd2ff, 0.55);
    rim.position.set(-6, 7, -9);
    this.scene.add(rim);
  }

  private buildSkyAndClouds(): void {
    // Twinkling morning-twilight stars/bokeh
    const starCount = 220;
    const pos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 44;
      pos[i * 3 + 1] = 2 + Math.random() * 20;
      pos[i * 3 + 2] = -26 + Math.random() * 20;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starsPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        map: createStarFieldTexture(),
        size: 0.36,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.starsPoints);

    // Big glowing warm MRT Station Clock Orb perched cleanly ABOVE the MRT doors (1:1 neochi glowing moon!)
    this.sunClockGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffeeb5,
      transparent: true,
      opacity: 0.95,
    });
    this.sunClockMesh = new THREE.Mesh(new THREE.SphereGeometry(2.1, 28, 22), this.sunClockGlowMat);
    this.sunClockMesh.position.set(0, 5.2, -16.2);
    this.mainGroup.add(this.sunClockMesh);

    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(2.85, 24, 18),
      new THREE.MeshBasicMaterial({
        color: 0xffd782,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    this.sunClockMesh.add(halo);

    // Dreamy billowing multi-puff pastel clouds framing BOTH sides of the elevated MRT platform!
    const cloudMat = this.toonMat(0xa5a4d6);
    const cloudHighlightMat = this.toonMat(0xb8b7e6);
    const cloudGeom = new THREE.SphereGeometry(1, 14, 12);
    const cloudSpecs: Array<[number, number, number, number, boolean?]> = [
      [-6.8, -0.5, 4.2, 2.3],
      [-5.2, -0.2, 3.6, 1.35, true],
      [-5.6, -0.7, 1.4, 2.0],
      [-7.2, 0.1, 1.8, 1.4, true],
      [-6.5, -0.4, -2.1, 2.2],
      [-5.1, 0.0, -1.5, 1.25, true],
      [-5.8, -0.3, -5.8, 2.0],
      [-7.4, 0.2, -5.0, 1.4, true],
      [-6.2, 0.3, -9.8, 2.4],
      [-4.2, 0.8, -12.6, 2.1],
      [-6.4, 1.0, -12.2, 1.5, true],
      [6.8, -0.5, 4.2, 2.3],
      [5.2, -0.2, 3.6, 1.35, true],
      [5.6, -0.7, 1.4, 2.0],
      [7.2, 0.1, 1.8, 1.4, true],
      [6.5, -0.4, -2.1, 2.2],
      [5.1, 0.0, -1.5, 1.25, true],
      [5.8, -0.3, -5.8, 2.0],
      [7.4, 0.2, -5.0, 1.4, true],
      [6.2, 0.3, -9.8, 2.4],
      [4.2, 0.8, -12.6, 2.1],
      [6.4, 1.0, -12.2, 1.5, true],
      [-8.8, -1.6, -0.2, 2.7],
      [8.8, -1.6, -0.2, 2.7],
      [-8.5, -1.2, -6.5, 2.5],
      [8.5, -1.2, -6.5, 2.5],
    ];
    for (const [cx, cy, cz, r, hi] of cloudSpecs) {
      const puff = new THREE.Mesh(cloudGeom, hi ? cloudHighlightMat : cloudMat);
      puff.position.set(cx, cy, cz);
      puff.scale.set(r * 1.15, r * 0.78, r);
      this.mainGroup.add(puff);
    }

    // Floating Taipei commuter storybook props in the clouds (1:1 homage to floating teddy/clocks!)
    this.addFloatingProp(this.buildFloatingCoffeeCup(), -6.4, 1.9, -2.2, 0.0, 0.45);
    this.addFloatingProp(this.buildFloatingAlarmClock(), 6.3, 2.3, -5.4, 1.2, -0.35);
    this.addFloatingProp(this.buildFloatingEasyCard(), -5.9, 2.4, -8.8, 2.1, 0.55);
    this.addFloatingProp(this.buildFloatingBriefcase(), 6.8, 1.4, 0.6, 3.0, -0.4);
    this.addFloatingProp(this.buildFloatingStar(), -7.4, 2.5, -5.5, 0.8, 0.9);
    this.addFloatingProp(this.buildFloatingStar(), 5.5, 2.8, -9.8, 4.1, -0.8);
  }

  private addFloatingProp(
    obj: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    phase: number,
    rotSpeed: number
  ): void {
    obj.position.set(x, y, z);
    this.mainGroup.add(obj);
    this.floatingProps.push({ obj, baseY: y, phase, rotSpeed });
  }

  private buildFloatingCoffeeCup(): THREE.Group {
    const g = new THREE.Group();
    g.add(this.makeOutlined(new THREE.CylinderGeometry(0.42, 0.3, 0.92, 14), this.toonMat(0xfff5e4), 1.08));
    const sleeve = this.makeOutlined(new THREE.CylinderGeometry(0.4, 0.35, 0.34, 14), this.toonMat(0xc8834b), 1.06);
    g.add(sleeve);
    const lid = this.makeOutlined(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 14), this.toonMat(0x3a2a24), 1.07);
    lid.position.y = 0.5;
    g.add(lid);
    g.rotation.z = 0.22;
    return g;
  }

  private buildFloatingAlarmClock(): THREE.Group {
    const g = new THREE.Group();
    const body = this.makeOutlined(new THREE.CylinderGeometry(0.55, 0.55, 0.24, 18), this.toonMat(0xff6b7a), 1.08);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.44, 18), new THREE.MeshBasicMaterial({ color: 0xfff8ea }));
    face.position.z = 0.13;
    g.add(face);
    const hand1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.02), new THREE.MeshBasicMaterial({ color: 0x352538 }));
    hand1.position.set(0, 0.1, 0.15);
    g.add(hand1);
    const hand2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.02), new THREE.MeshBasicMaterial({ color: 0x352538 }));
    hand2.position.set(0.09, 0, 0.15);
    g.add(hand2);
    for (const sx of [-0.42, 0.42]) {
      const bell = this.makeOutlined(new THREE.SphereGeometry(0.2, 10, 8), this.toonMat(0xffd25a), 1.1);
      bell.position.set(sx, 0.48, 0);
      g.add(bell);
    }
    return g;
  }

  private buildFloatingEasyCard(): THREE.Group {
    const g = new THREE.Group();
    g.add(this.makeOutlined(new THREE.BoxGeometry(0.95, 0.62, 0.08), this.toonMat(0x4eb8f0), 1.08));
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.16, 14), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
    badge.position.set(-0.2, 0.05, 0.048);
    g.add(badge);
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.12), new THREE.MeshBasicMaterial({ color: 0xff6b8a }));
    stripe.position.set(0, -0.17, 0.048);
    g.add(stripe);
    g.rotation.z = -0.18;
    return g;
  }

  private buildFloatingBriefcase(): THREE.Group {
    const g = new THREE.Group();
    g.add(this.makeOutlined(new THREE.BoxGeometry(0.96, 0.68, 0.28), this.toonMat(0x8e5735), 1.07));
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.31), this.toonMat(0xffd25a));
    clasp.position.y = 0.06;
    g.add(clasp);
    const handle = this.makeOutlined(new THREE.TorusGeometry(0.16, 0.045, 8, 14, Math.PI), this.toonMat(0x6c3d22), 1.12);
    handle.position.y = 0.34;
    g.add(handle);
    return g;
  }

  private buildFloatingStar(): THREE.Group {
    const g = new THREE.Group();
    g.add(this.makeOutlined(new THREE.OctahedronGeometry(0.38, 0), this.toonMat(0xffd859), 1.12));
    return g;
  }

  private buildMrtCorridor(): void {
    const width = CORRIDOR_HALF_W * 2;
    const length = CORRIDOR_BOTTOM_Z - CORRIDOR_TOP_Z;
    const midZ = (CORRIDOR_BOTTOM_Z + CORRIDOR_TOP_Z) * 0.5;

    // 1. Platform Floor Deck (tiled Taipei MRT platform with bottom yellow tactile edge!)
    const floorTex = createPlatformFloorTexture();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.9, length),
      [
        this.toonMat(0x4c5888),
        this.toonMat(0x4c5888),
        new THREE.MeshToonMaterial({ map: floorTex, gradientMap: this.gradientMap }),
        this.toonMat(0x3a426c),
        this.toonMat(0x6d79ad),
        this.toonMat(0x4c5888),
      ]
    );
    deck.position.set(0, -0.45, midZ);
    this.mainGroup.add(deck);

    // Chunky wooden/steel station platform legs below bottom edge (matches neochi bed frame!)
    const frameMat = this.toonMat(0x526491);
    const frontBeam = this.makeOutlined(new THREE.BoxGeometry(width + 0.3, 0.36, 0.34), frameMat, 1.04);
    frontBeam.position.set(0, -1.05, CORRIDOR_BOTTOM_Z - 0.18);
    this.mainGroup.add(frontBeam);
    for (const sx of [-CORRIDOR_HALF_W + 0.22, CORRIDOR_HALF_W - 0.22]) {
      const leg = this.makeOutlined(new THREE.CylinderGeometry(0.16, 0.14, 1.35, 10), frameMat, 1.1);
      leg.position.set(sx, -1.6, CORRIDOR_BOTTOM_Z - 0.18);
      this.mainGroup.add(leg);
    }

    // 2. Left & Right Iconic Striped Cylindrical Guardrails (1:1 neochi rail silhouettes!)
    const railTex = createRailStripeTexture();
    const railMat = new THREE.MeshToonMaterial({ map: railTex, gradientMap: this.gradientMap });
    const railGeom = new THREE.CylinderGeometry(0.32, 0.32, length + 0.5, 16);
    railGeom.rotateX(Math.PI / 2);
    const capGeom = new THREE.SphereGeometry(0.33, 14, 12);
    const capMat = this.toonMat(0xffd24c);

    for (const sx of [-CORRIDOR_HALF_W - 0.14, CORRIDOR_HALF_W + 0.14]) {
      const rail = this.makeOutlined(railGeom, railMat, 1.06);
      rail.position.set(sx, 0.22, midZ);
      this.mainGroup.add(rail);

      const frontCap = this.makeOutlined(capGeom, capMat, 1.07);
      frontCap.position.set(sx, 0.22, CORRIDOR_BOTTOM_Z + 0.22);
      this.mainGroup.add(frontCap);
    }

    // 3. Glowing Pink-Coral Bottom Danger Strip right on the yellow safety edge!
    this.loseBarMat = new THREE.MeshBasicMaterial({
      color: 0xff6b8b,
      transparent: true,
      opacity: 0.82,
    });
    const loseBar = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.06, 0.24), this.loseBarMat);
    loseBar.position.set(0, 0.04, CORRIDOR_BOTTOM_Z - 0.55);
    this.mainGroup.add(loseBar);

    // 4. Far-Top Open Taipei MRT Train Doors & Gate Portal (1:1 replacement for white fence!)
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, CORRIDOR_TOP_Z - 0.25);

    const headerTex = createMrtHeaderTexture();
    const headerBox = this.makeOutlined(
      new THREE.BoxGeometry(width + 0.55, 0.88, 0.52),
      [
        this.toonMat(0x1368b8),
        this.toonMat(0x1368b8),
        this.toonMat(0xdce8f8),
        this.toonMat(0x1368b8),
        new THREE.MeshBasicMaterial({ map: headerTex }),
        this.toonMat(0x1368b8),
      ],
      1.03
    );
    headerBox.position.set(0, 2.38, 0);
    gateGroup.add(headerBox);

    // Left & Right MRT silver/blue door pillars (leaving wide open glowing center where commuters pour out!)
    const pillarMat = this.toonMat(0xe8f2ff);
    const blueStripeMat = this.toonMat(0x1874cc);
    for (const sx of [-CORRIDOR_HALF_W + 0.08, CORRIDOR_HALF_W - 0.08]) {
      const pillar = this.makeOutlined(new THREE.BoxGeometry(0.68, 2.15, 0.48), pillarMat, 1.05);
      pillar.position.set(sx, 1.08, 0);
      gateGroup.add(pillar);

      const band = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.34, 0.5), blueStripeMat);
      band.position.set(sx, 0.9, 0);
      gateGroup.add(band);

      // Blinking MRT door warning beacon on top!
      const bMat = new THREE.MeshBasicMaterial({ color: 0xff5555 });
      this.doorBeacons.push(bMat);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bMat);
      beacon.position.set(sx * 0.72, 2.92, 0.14);
      gateGroup.add(beacon);
    }

    // Warm glowing subway car interior behind the open doors
    const carGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.5, 2.1),
      new THREE.MeshBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.72 })
    );
    carGlow.position.set(0, 1.05, -0.35);
    gateGroup.add(carGlow);

    this.mainGroup.add(gateGroup);
  }

  private buildHeroCharacter(): void {
    const body = this.heroBodyRoot;
    this.heroGroup.add(body);

    // Legs (cute plump little dark navy trousers + shoes)
    const legGeom = new THREE.CapsuleGeometry(0.11, 0.16, 6, 10);
    const legMat = this.toonMat(0x2e3b5c);
    this.heroLeftLeg = this.makeOutlined(legGeom, legMat, 1.12);
    this.heroLeftLeg.position.set(-0.14, 0.2, 0);
    body.add(this.heroLeftLeg);

    this.heroRightLeg = this.makeOutlined(legGeom, legMat, 1.12);
    this.heroRightLeg.position.set(0.14, 0.2, 0);
    body.add(this.heroRightLeg);

    // Torso: crisp commuter white shirt + bright yellow safety vest / red tie pop!
    const torso = this.makeOutlined(
      new THREE.CapsuleGeometry(0.28, 0.26, 8, 14),
      this.toonMat(0xfff9ee),
      1.08
    );
    torso.position.set(0, 0.58, 0);
    body.add(torso);

    // Cute bright red necktie (front) + blue EasyCard lanyard
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.06), this.toonMat(0xff4f64));
    tie.position.set(0, 0.56, 0.27);
    body.add(tie);

    // Backpack on back (so from behind during gameplay the hero silhouette pops unmistakably!)
    const heroBag = this.makeOutlined(new THREE.BoxGeometry(0.42, 0.42, 0.22), this.toonMat(0xffc947), 1.09);
    heroBag.position.set(0, 0.62, -0.26);
    body.add(heroBag);

    // Arms + Briefcase in right hand
    const armGeom = new THREE.CapsuleGeometry(0.09, 0.2, 6, 10);
    const sleeveMat = this.toonMat(0xfff9ee);
    this.heroLeftArm = this.makeOutlined(armGeom, sleeveMat, 1.12);
    this.heroLeftArm.position.set(-0.34, 0.62, 0);
    body.add(this.heroLeftArm);

    this.heroRightArm = this.makeOutlined(armGeom, sleeveMat, 1.12);
    this.heroRightArm.position.set(0.34, 0.62, 0);
    const briefcase = this.makeOutlined(new THREE.BoxGeometry(0.14, 0.26, 0.34), this.toonMat(0x8e522d), 1.1);
    briefcase.position.set(0.06, -0.22, 0.04);
    this.heroRightArm.add(briefcase);
    body.add(this.heroRightArm);

    // Plump adorable head with neat commuter bangs & cozy tilted beanie (100% clear expressive face!)
    const head = this.makeOutlined(new THREE.SphereGeometry(0.35, 18, 14), this.toonMat(0xffdfc2), 1.07);
    head.position.set(0, 1.06, 0);
    body.add(head);

    // Cute dark brown hair bangs hugging forehead cleanly ABOVE the eyes
    const hair = this.makeOutlined(
      new THREE.SphereGeometry(0.365, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
      this.toonMat(0x4a3126),
      1.06
    );
    hair.position.set(0, 1.11, -0.02);
    body.add(hair);

    // Signature bright teal-green commuter beanie + golden pom-pom tilted jauntily on top (zero hair clipping!)
    const beanie = this.makeOutlined(
      new THREE.ConeGeometry(0.37, 0.45, 16),
      this.toonMat(0x18a898),
      1.07
    );
    beanie.position.set(0.04, 1.48, -0.04);
    beanie.rotation.set(-0.2, 0, -0.22);
    body.add(beanie);

    const beanieRim = this.makeOutlined(
      new THREE.TorusGeometry(0.35, 0.072, 8, 18),
      this.toonMat(0x148c7e),
      1.08
    );
    beanieRim.rotation.x = Math.PI / 2 - 0.14;
    beanieRim.position.set(0.01, 1.29, -0.01);
    body.add(beanieRim);

    const pom = this.makeOutlined(new THREE.SphereGeometry(0.11, 12, 10), this.toonMat(0xffd24c), 1.12);
    pom.position.set(0.14, 1.68, -0.12);
    body.add(pom);

    // Expressive eyes, determined eyebrows, rosy cheeks & tiny mouth cleanly visible on front (+Z)!
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2f2128 });
    const cheekMat = new THREE.MeshBasicMaterial({ color: 0xff8d94 });
    for (const sx of [-0.115, 0.115]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), eyeMat);
      eye.position.set(sx, 1.03, 0.325);
      body.add(eye);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      shine.position.set(sx - 0.016, 1.05, 0.365);
      body.add(shine);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), cheekMat);
      cheek.scale.set(1.25, 0.72, 0.5);
      cheek.position.set(sx * 1.62, 0.95, 0.3);
      body.add(cheek);
    }
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.024, 0.02), eyeMat);
    mouth.position.set(0, 0.93, 0.335);
    body.add(mouth);

    // Soft grounded shadow disc directly underneath hero
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 16),
      new THREE.MeshBasicMaterial({ color: 0x1c1b3a, transparent: true, opacity: 0.34 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    this.heroGroup.add(shadow);

    // Oversized cartoon golden-coral punching fist + glowing crescent wind arc (pops out on punch!)
    this.punchGloveGroup = new THREE.Group();
    const glove = this.makeOutlined(new THREE.SphereGeometry(0.34, 14, 12), this.toonMat(0xffd24c), 1.09);
    glove.scale.set(1.15, 0.92, 1.25);
    this.punchGloveGroup.add(glove);
    const cuff = this.makeOutlined(new THREE.CylinderGeometry(0.22, 0.24, 0.18, 12), this.toonMat(0xff5a6e), 1.1);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.z = -0.34;
    this.punchGloveGroup.add(cuff);
    this.punchGloveGroup.visible = false;
    this.heroBodyRoot.add(this.punchGloveGroup);

    this.punchArcMat = new THREE.MeshBasicMaterial({
      color: 0xffe878,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.punchArcMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 1.38, 22, 1, -Math.PI * 0.42, Math.PI * 0.84),
      this.punchArcMat
    );
    this.punchArcMesh.rotation.x = -Math.PI / 2;
    this.punchArcMesh.rotation.z = -Math.PI / 2;
    this.punchArcMesh.position.set(0, 0.72, 0.45);
    this.punchArcMesh.visible = false;
    this.heroBodyRoot.add(this.punchArcMesh);

    this.mainGroup.add(this.heroGroup);
  }

  private createCrowdMesh(kind: CrowdKind, shirtIdx: number): CrowdMeshRecord {
    const group = new THREE.Group();
    const bodyRoot = new THREE.Group();
    group.add(bodyRoot);

    const shirtMat = this.toonMat(SHIRT_PALETTE[shirtIdx % SHIRT_PALETTE.length]);
    const pantsMat = this.toonMat(0x3a4361);
    const skinMat = this.toonMat(0xffdfc2);

    const scale =
      kind === 'luggage' ? 1.32 : kind === 'backpacker' ? 1.16 : kind === 'phone_dasher' ? 1.02 : 0.92;

    const legGeom = new THREE.CapsuleGeometry(0.095 * scale, 0.14 * scale, 5, 8);
    const leftLeg = this.makeOutlined(legGeom, pantsMat, 1.12);
    leftLeg.position.set(-0.13 * scale, 0.18 * scale, 0);
    bodyRoot.add(leftLeg);

    const rightLeg = this.makeOutlined(legGeom, pantsMat, 1.12);
    rightLeg.position.set(0.13 * scale, 0.18 * scale, 0);
    bodyRoot.add(rightLeg);

    const torso = this.makeOutlined(
      new THREE.SphereGeometry(0.32 * scale, 14, 12),
      shirtMat,
      1.08
    );
    torso.scale.set(1.06, 1.05, 0.95);
    torso.position.set(0, 0.52 * scale, 0);
    bodyRoot.add(torso);

    const head = this.makeOutlined(
      new THREE.SphereGeometry(0.28 * scale, 14, 12),
      skinMat,
      1.08
    );
    head.position.set(0, 0.94 * scale, 0.03 * scale);
    bodyRoot.add(head);

    // Hair / Hat
    const hairColor = kind === 'phone_dasher' ? 0xff495c : 0x3b2d2b;
    const hair = this.makeOutlined(
      new THREE.SphereGeometry(0.295 * scale, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      this.toonMat(hairColor),
      1.07
    );
    hair.position.set(0, 0.98 * scale, 0.01);
    bodyRoot.add(hair);

    // Cute face facing +Z (charging straight down toward the player!)
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2b1e24 });
    for (const sx of [-0.095, 0.095]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036 * scale, 8, 6), eyeMat);
      eye.position.set(sx * scale, 0.94 * scale, 0.27 * scale);
      bodyRoot.add(eye);
    }

    // Signature silhouette accessories per commuter type!
    if (kind === 'backpacker') {
      const pack = this.makeOutlined(
        new THREE.BoxGeometry(0.76, 0.68, 0.44),
        this.toonMat(0xff7f50),
        1.07
      );
      pack.position.set(0, 0.68, -0.34);
      bodyRoot.add(pack);
    } else if (kind === 'luggage') {
      // Giant 29-inch hard-shell rolling suitcase with ribs, handle & wheels bulldozing right in front!
      const suitcase = this.makeOutlined(
        new THREE.BoxGeometry(0.88, 0.84, 0.48),
        this.toonMat(0xffc93c),
        1.06
      );
      suitcase.position.set(0.3, 0.5, 0.42);
      bodyRoot.add(suitcase);
      const ribMat = this.toonMat(0xe5a216);
      for (const rx of [-0.22, 0, 0.22]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.51), ribMat);
        rib.position.set(0.3 + rx, 0.5, 0.42);
        bodyRoot.add(rib);
      }
      const wheelMat = this.toonMat(0x2c2838);
      for (const wx of [-0.26, 0.26]) {
        const wheel = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), wheelMat);
        wheel.position.set(0.3 + wx, 0.08, 0.42);
        bodyRoot.add(wheel);
      }
      const handle = this.makeOutlined(
        new THREE.TorusGeometry(0.14, 0.036, 6, 12, Math.PI),
        this.toonMat(0x434d68),
        1.14
      );
      handle.position.set(0.3, 0.94, 0.38);
      bodyRoot.add(handle);
    } else if (kind === 'phone_dasher') {
      // Glowing smartphone held right in front of face while sprinting!
      const phone = this.makeOutlined(
        new THREE.BoxGeometry(0.22, 0.34, 0.05),
        new THREE.MeshBasicMaterial({ color: 0x6ef2ff }),
        1.14
      );
      phone.position.set(0, 0.72, 0.46);
      phone.rotation.x = -0.55;
      bodyRoot.add(phone);
    }

    // Grounded contact shadow disc
    const r = kind === 'luggage' ? 0.78 : kind === 'backpacker' ? 0.58 : 0.42;
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(r, 14),
      new THREE.MeshBasicMaterial({ color: 0x1b1a38, transparent: true, opacity: 0.32 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    return { group, kind, shirtMat, leftLeg, rightLeg, bodyRoot };
  }

  private acquireCrowdMesh(c: CrowdEntity): CrowdMeshRecord {
    const pool = this.crowdPool[c.kind];
    let rec = pool.pop();
    if (!rec) {
      rec = this.createCrowdMesh(c.kind, c.shirtColorIdx);
    }
    rec.shirtMat.color.setHex(SHIRT_PALETTE[c.shirtColorIdx % SHIRT_PALETTE.length]);
    rec.group.visible = true;
    rec.group.rotation.set(0, 0, 0);
    rec.bodyRoot.rotation.set(0, 0, 0);
    this.mainGroup.add(rec.group);
    this.crowdMap.set(c.id, rec);
    return rec;
  }

  private releaseCrowdMesh(id: number): void {
    const rec = this.crowdMap.get(id);
    if (!rec) return;
    rec.group.visible = false;
    this.mainGroup.remove(rec.group);
    this.crowdMap.delete(id);
    this.crowdPool[rec.kind].push(rec);
  }

  /**
   * 1:1 homage to neochi-05-late.png's iconic Game Over cloud diorama:
   * Our hero sprawled dramatically on fluffy clouds above the result card,
   * right next to the EXACT commuter who shoved them off!
   */
  private buildResultDiorama(): void {
    const cloudMat = this.toonMat(0x8886bd);
    const puffGeo = new THREE.SphereGeometry(1, 14, 12);
    const puffs: Array<[number, number, number, number]> = [
      [0, -0.3, 0, 2.3],
      [-2.3, -0.5, 0.4, 2.0],
      [2.3, -0.5, 0.4, 2.0],
      [-4.6, -0.8, 0.8, 2.2],
      [4.6, -0.8, 0.8, 2.2],
      [-1.4, -1.2, 2.1, 2.1],
      [1.4, -1.2, 2.1, 2.1],
      [-3.5, -1.5, 2.4, 2.2],
      [3.5, -1.5, 2.4, 2.2],
    ];
    for (const [x, y, z, r] of puffs) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      m.position.set(x, y, z);
      m.scale.set(r * 1.2, r * 0.85, r);
      this.dioramaGroup.add(m);
    }

    // Glowing golden moon/clock behind the sprawled hero
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 22, 18),
      new THREE.MeshBasicMaterial({ color: 0xffeeb5 })
    );
    moon.position.set(1.1, 2.75, -2.4);
    this.dioramaGroup.add(moon);

    // Sprawled defeated hero lying visibly ON TOP of the fluffy cloud (full face, red tie & flailing legs!)
    const cloneHero = this.heroBodyRoot.clone(true);
    cloneHero.rotation.set(-Math.PI * 0.34, 0.14, -0.22);
    cloneHero.position.set(-0.32, 1.88, 0.48);
    this.dioramaHero.add(cloneHero);
    this.dioramaGroup.add(this.dioramaHero);

    // Flanking bystander commuter on left
    const leftBuddy = this.createCrowdMesh('commuter', 0).group;
    leftBuddy.position.set(-2.15, 1.22, 0.25);
    leftBuddy.rotation.y = 0.42;
    this.dioramaGroup.add(leftBuddy);

    // Right slot holds the EXACT culprit who shoved you off!
    this.dioramaCulpritSlot.position.set(1.38, 1.16, 0.4);
    this.dioramaCulpritSlot.rotation.y = -0.32;
    this.dioramaGroup.add(this.dioramaCulpritSlot);
  }

  private syncDioramaCulprit(kind: CrowdKind, shirtIdx: number): void {
    if (this.dioramaCulpritKind === kind && this.dioramaCulpritShirt === shirtIdx) return;
    this.dioramaCulpritKind = kind;
    this.dioramaCulpritShirt = shirtIdx;
    while (this.dioramaCulpritSlot.children.length > 0) {
      this.dioramaCulpritSlot.remove(this.dioramaCulpritSlot.children[0]);
    }
    const culprit = this.createCrowdMesh(kind, shirtIdx).group;
    this.dioramaCulpritSlot.add(culprit);
  }

  spawnBumpBurst(x: number, z: number, heavy = false): void {
    this.shake = Math.min(0.42, this.shake + (heavy ? 0.28 : 0.14));
    const count = heavy ? 10 : 6;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeom, i % 2 === 0 ? this.starMat : this.sweatMat);
      m.position.set(x, 0.85, z);
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 2.0 + Math.random() * 2.4;
      this.mainGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 2.2 + Math.random() * 2.5,
        vz: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.2,
      });
    }
  }

  spawnPunchImpact(x: number, z: number, hitCount: number): void {
    this.shake = Math.min(0.62, this.shake + 0.24 + hitCount * 0.12);
    const count = Math.min(22, 10 + hitCount * 5);
    for (let i = 0; i < count; i++) {
      const mat = i % 3 === 0 ? this.coralSparkMat : i % 3 === 1 ? this.starMat : this.sweatMat;
      const m = new THREE.Mesh(this.sparkGeom, mat);
      m.position.set(x, 0.95, z);
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 3.2 + Math.random() * 4.2;
      this.mainGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 3.4 + Math.random() * 3.8,
        vz: Math.sin(a) * spd - 1.2,
        life: 0,
        maxLife: 0.48 + Math.random() * 0.22,
      });
    }

    const mat = new THREE.MeshBasicMaterial({
      color: hitCount >= 2 ? 0xff7a96 : 0xffe56b,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.ringGeom, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.72, z);
    this.mainGroup.add(ring);
    this.shockRings.push({
      mesh: ring,
      mat,
      age: 0,
      maxAge: 0.34,
      maxScale: hitCount >= 2 ? 4.4 : 3.2,
    });
  }

  projectWorldToScreen(x: number, y: number, z: number): { x: number; y: number } {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.projTmp.set(x, y, z).project(this.camera);
    return {
      x: (this.projTmp.x * 0.5 + 0.5) * w,
      y: (-this.projTmp.y * 0.5 + 0.5) * h,
    };
  }

  /** Projects hero & culprit 3D anchors into screen pixels so contextual arrows/bubbles lock onto them! */
  getScreenAnchors(snap: MrtSnapshot): {
    heroScreen: { x: number; y: number } | null;
    culpritScreen: { x: number; y: number } | null;
  } {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    const toScreen = (worldPos: THREE.Vector3) => {
      this.projTmp.copy(worldPos).project(this.camera);
      return {
        x: (this.projTmp.x * 0.5 + 0.5) * w,
        y: (-this.projTmp.y * 0.5 + 0.5) * h,
      };
    };

    let heroScreen: { x: number; y: number } | null = null;
    let culpritScreen: { x: number; y: number } | null = null;

    if (snap.status === 'playing') {
      heroScreen = toScreen(
        new THREE.Vector3(snap.player.x, 1.75 + Math.max(0, snap.player.fallY), snap.player.z)
      );
    } else if (snap.status === 'over') {
      const topY = snap.culpritKind === 'luggage' ? 3.05 : snap.culpritKind === 'backpacker' ? 2.85 : 2.55;
      culpritScreen = toScreen(new THREE.Vector3(1.38, topY, 0.4));
    }

    return { heroScreen, culpritScreen };
  }

  render(dtSec: number, snap: MrtSnapshot): void {
    const dt = Math.min(0.05, dtSec);
    this.time += dt;

    const showDiorama = snap.status === 'over' && snap.player.fallY < -1.4;
    this.mainGroup.visible = !showDiorama;
    this.dioramaGroup.visible = showDiorama;

    // Sky smoothly shifts from Taipei early-morning indigo -> rush-hour dawn lavender -> golden morning!
    const dawnT = Math.min(1, snap.elapsed / 75);
    const skyCol = new THREE.Color('#272b5e').lerp(new THREE.Color('#5a396b'), dawnT);
    this.scene.background = skyCol;
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.copy(skyCol);

    // Animate door beacons & lose line pulse
    const blink = Math.sin(this.time * 12) > 0 ? 0xff4f5e : 0x5c1824;
    for (const b of this.doorBeacons) b.color.setHex(blink);
    this.loseBarMat.opacity = 0.65 + Math.sin(this.time * 7) * 0.2 + snap.dangerRatio * 0.2;

    // Animate floating Taipei commuter props
    for (const fp of this.floatingProps) {
      fp.obj.position.y = fp.baseY + Math.sin(this.time * 1.5 + fp.phase) * 0.32;
      fp.obj.rotation.y += fp.rotSpeed * dt;
    }
    this.starsPoints.rotation.y = this.time * 0.012;

    if (showDiorama) {
      this.syncDioramaCulprit(snap.culpritKind, snap.culpritShirtIdx);
      this.dioramaHero.position.y = Math.sin(this.time * 2.4) * 0.08;
      this.dioramaCulpritSlot.position.y = 1.16 + Math.abs(Math.sin(this.time * 4.5)) * 0.1;

      this.targetCamPos.set(0, 3.85, 8.9);
      this.targetCamLook.set(0, 0.45, 0);
    } else {
      // Sync Hero mesh
      const p = snap.player;
      this.heroGroup.position.set(p.x, p.fallY, p.z);
      const desiredYaw = snap.status === 'title' ? 0 : Math.PI;
      const curYaw = this.heroBodyRoot.rotation.y;
      this.heroBodyRoot.rotation.y += (desiredYaw - curYaw) * Math.min(1, dt * 10);

      // Bouncy squash & stretch + running leg/arm cycle!
      const sq = p.squash * 0.24;
      this.heroBodyRoot.scale.set(1 + sq, 1 - sq * 0.85, 1 + sq);

      if (p.falling) {
        this.heroBodyRoot.rotation.x = p.fallRot;
      } else {
        const leanX = snap.status === 'playing' ? -0.18 - Math.min(0.22, snap.dangerRatio * 0.25) : 0;
        const leanZ = snap.status === 'playing' ? -p.vx * 0.055 : Math.sin(this.time * 3) * 0.04;
        this.heroBodyRoot.rotation.x = leanX;
        this.heroBodyRoot.rotation.z = leanZ;
        const stride = snap.status === 'playing' ? Math.sin(p.stepPhase) * 0.55 : Math.sin(this.time * 2.4) * 0.08;
        this.heroLeftLeg.rotation.x = stride;
        this.heroRightLeg.rotation.x = -stride;

        // Expressive cartoon giant-fist punch extension & shock arc!
        if (p.punchTimer > 0 && snap.status === 'playing') {
          const prog = 1 - p.punchTimer / 0.24; // 0 -> 1
          const thrust = Math.sin(Math.min(1, prog * 1.45) * Math.PI);
          const handSign = p.punchHand;
          this.punchGloveGroup.visible = true;
          this.punchGloveGroup.position.set(handSign * 0.36, 0.72, 0.45 + thrust * 1.25);
          const gScale = 0.75 + thrust * 0.85;
          this.punchGloveGroup.scale.setScalar(gScale);
          this.punchGloveGroup.rotation.z = handSign * (0.25 - prog * 0.5);

          this.punchArcMesh.visible = true;
          this.punchArcMesh.scale.setScalar(0.75 + prog * 1.15);
          this.punchArcMesh.position.set(0, 0.72, 0.55 + prog * 0.75);
          this.punchArcMat.opacity = Math.max(0, (1 - prog) * 0.88);

          this.heroBodyRoot.rotation.y += handSign * thrust * 0.45;
          this.heroLeftArm.rotation.x = handSign < 0 ? -1.45 * thrust : 0.45;
          this.heroRightArm.rotation.x = handSign > 0 ? -1.45 * thrust : 0.45;
        } else {
          this.punchGloveGroup.visible = false;
          this.punchArcMesh.visible = false;
          this.heroLeftArm.rotation.x = -stride * 0.8;
          this.heroRightArm.rotation.x = stride * 0.8;
        }

        this.heroBodyRoot.position.y =
          snap.status === 'playing' ? Math.abs(Math.sin(p.stepPhase)) * 0.09 : Math.abs(Math.sin(this.time * 2.4)) * 0.03;
      }

      // Sync active crowd meshes via object pool (zero GC!)
      const activeIds = new Set<number>();
      for (const c of snap.crowds) {
        activeIds.add(c.id);
        const rec = this.crowdMap.get(c.id) ?? this.acquireCrowdMesh(c);
        rec.group.position.set(c.x, c.fallY, c.z);
        if (c.falling) {
          rec.bodyRoot.rotation.x = c.fallRot;
          rec.bodyRoot.rotation.z = c.punched ? c.fallRot * 0.85 : c.fallRot * 0.45;
          rec.bodyRoot.rotation.y = c.punched ? c.fallRot * 0.7 : 0;
        } else if (c.stunTimer > 0) {
          // Dizzy wobble on heavy luggage hit!
          rec.bodyRoot.position.y = 0.06;
          rec.bodyRoot.rotation.z = Math.sin(this.time * 38) * 0.24;
          rec.bodyRoot.rotation.x = -0.18;
          rec.bodyRoot.scale.set(1.12, 0.9, 1.12);
        } else {
          const hop = Math.abs(Math.sin(c.swayPhase * 2.2));
          rec.bodyRoot.position.y = hop * (c.kind === 'luggage' ? 0.08 : 0.16);
          rec.bodyRoot.rotation.x = c.kind === 'phone_dasher' ? 0.28 : 0.1;
          rec.bodyRoot.rotation.y = 0;
          rec.bodyRoot.rotation.z = Math.sin(c.swayPhase * 2.2) * 0.09;
          rec.leftLeg.rotation.x = Math.sin(c.swayPhase * 2.2) * 0.5;
          rec.rightLeg.rotation.x = -Math.sin(c.swayPhase * 2.2) * 0.5;
          const flashScale = 1 + c.hitFlash * 0.15;
          rec.bodyRoot.scale.set(flashScale, 1 - c.hitFlash * 0.1, flashScale);
        }
      }
      for (const id of [...this.crowdMap.keys()]) {
        if (!activeIds.has(id)) this.releaseCrowdMesh(id);
      }

      // Step impact particles & shockwave rings
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life += dt;
        pt.vy -= 12 * dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        const s = Math.max(0.01, 1 - pt.life / pt.maxLife);
        pt.mesh.scale.setScalar(s);
        if (pt.life >= pt.maxLife) {
          this.mainGroup.remove(pt.mesh);
          this.particles.splice(i, 1);
        }
      }
      for (let i = this.shockRings.length - 1; i >= 0; i--) {
        const sr = this.shockRings[i];
        sr.age += dt;
        const t = Math.min(1, sr.age / sr.maxAge);
        const eased = 1 - Math.pow(1 - t, 3);
        sr.mesh.scale.setScalar(0.6 + eased * sr.maxScale);
        sr.mat.opacity = (1 - t) * 0.88;
        if (sr.age >= sr.maxAge) {
          this.mainGroup.remove(sr.mesh);
          sr.mat.dispose();
          this.shockRings.splice(i, 1);
        }
      }

      // Camera target: Title close-up vs Playing high tilted corridor view (1:1 neochi transition!)
      const aspect = (this.container.clientWidth || 1) / (this.container.clientHeight || 1);
      const narrowPull = aspect < 0.85 ? 2.4 : aspect < 1.15 ? 1.0 : 0;

      if (snap.status === 'title') {
        this.targetCamPos.set(0, 3.25, 6.45 + narrowPull * 0.55);
        this.targetCamLook.set(0, 1.35, -0.9);
      } else {
        this.targetCamPos.set(0, 13.7 + narrowPull * 1.45, 12.6 + narrowPull * 1.25);
        this.targetCamLook.set(0, -0.35, -2.55);
      }
    }

    const camLerp = Math.min(1, dt * 5.2);
    this.camPos.lerp(this.targetCamPos, camLerp);
    this.camLook.lerp(this.targetCamLook, camLerp);

    let sx = 0;
    let sy = 0;
    if (this.shake > 0.004) {
      sx = (Math.random() - 0.5) * this.shake;
      sy = (Math.random() - 0.5) * this.shake;
      this.shake *= Math.pow(0.01, dt);
    } else {
      this.shake = 0;
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);

    this.renderer.render(this.scene, this.camera);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 320);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  dispose(): void {
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.sparkGeom.dispose();
    this.ringGeom.dispose();
    this.sweatMat.dispose();
    this.starMat.dispose();
    this.coralSparkMat.dispose();
    this.punchArcMat.dispose();
    this.gradientMap.dispose();
    this.outlineMat.dispose();
    this.renderer.dispose();
  }
}
