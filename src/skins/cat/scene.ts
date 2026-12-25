import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EngineSnapshot } from '../../engine';
import { GameSceneAdapter, SkinItemVisual } from '../types';
import { RealisticAssetLoader, normalizeModelToHeight } from './assetLoader';
import { CatAnimMode, RealisticCatController } from './catController';
import { PreloadedItemModels, createCatItemMesh } from './itemModels';
import { RealisticOwnerController } from './ownerController';
import {
  createMonitorScreenTexture,
  createMoonLampTexture,
  createPlasterWallBumpTexture,
  createTaipeiSkylineTexture,
} from './proceduralMaps';
import { CAT_ITEM_MAP } from './tuning';
import { UE5PostPipeline, createUE5PostPipeline } from './ue5PostProcess';

interface FallingItem {
  mesh: THREE.Group;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  shattered: boolean;
  spec: SkinItemVisual;
}

interface Particle3D {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

const TABLE_Y = 0.74;
const DESK_RIGHT_EDGE = 0.215;
const ITEM_START_X = 0.088;
const ITEM_EDGE_X = 0.206;
const ITEM_Z = 0.195;

export class CatGameScene implements GameSceneAdapter {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private post: UE5PostPipeline;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private loader = new RealisticAssetLoader();

  private baseCameraPos = new THREE.Vector3(0.035, 0.965, 0.82);
  private baseCameraTarget = new THREE.Vector3(0.015, 0.985, -1.35);

  // Loaded 3D actors & preloaded photogrammetry item templates
  private cat: RealisticCatController | null = null;
  private owner: RealisticOwnerController | null = null;
  private preloadedItems: PreloadedItemModels = {};
  private catBasePos = new THREE.Vector3(-0.12, TABLE_Y + 0.002, 0.195);
  private ownerBasePos = new THREE.Vector3(0.08, -0.2, -1.34);

  // Dynamic lights & volumetric atmosphere
  private sunLight!: THREE.DirectionalLight;
  private dangerLight!: THREE.PointLight;
  private dustMotes!: THREE.Points;
  private godRayUniforms: { uTime: { value: number } }[] = [];

  // Items & FX
  private currentItemId = '';
  private currentItemMesh: THREE.Group | null = null;
  private currentItemDropAnim = 1;
  private nextItemId = '';
  private nextItemMesh: THREE.Group | null = null;
  private rareAuraRing!: THREE.Mesh;
  private fallingItems: FallingItem[] = [];
  private particles: Particle3D[] = [];
  private shardGeom = new THREE.OctahedronGeometry(0.012, 0);
  private dropletGeom = new THREE.SphereGeometry(0.0065, 8, 8);

  // State & timers
  private time = 0;
  private usePostComposer = true;
  private fpsFrames = 0;
  private fpsLastTs = performance.now();
  private lowFpsStrikes = 0;
  private shakeIntensity = 0;
  private caughtElapsed = 0;
  private warnBlend = 0;
  private dangerBlend = 0;
  private disposed = false;
  private assetsReady = false;
  private onCrashImpact?: (spec: SkinItemVisual) => void;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onCrashImpact?: (spec: SkinItemVisual) => void
  ) {
    this.container = container;
    this.onCrashImpact = onCrashImpact;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(width, height);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#131e20');
    this.scene.fog = new THREE.FogExp2('#1c1a18', 0.048);

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.04, 28);
    this.updateCameraForViewport(width, height);

    // Detect low-bandwidth GPUs (e.g. GT 710 / integrated / software) so they default to direct fast ACES rendering!
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const gpuName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      if (/GT 710|GT 720|GT 730|Intel.*HD|SwiftShader|llvmpipe|Microsoft Basic/i.test(gpuName)) {
        this.usePostComposer = false;
      }
    } catch {
      // ignore
    }

    // Unreal Engine 5-inspired post-processing pipeline (auto-adapts to GPU bandwidth for smooth gameplay!)
    this.post = createUE5PostPipeline(this.renderer, this.scene, this.camera, width, height);

    this.setupLights();
    this.buildStudioArchitecture();
    this.buildVolumetricAtmosphere();
    this.buildRareAura();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Async load all Meshopt GLB / Poly Haven 1K GLTF / HDRI assets without blocking UI boot
    void this.loadRealisticAssets();
  }

  private setupLights(): void {
    // Moody studio ambient bounce: warm amber sky vs deep dark teal floor bounce
    const hemi = new THREE.HemisphereLight('#ffc68a', '#162426', 0.42);
    this.scene.add(hemi);

    // Primary Taipei golden-hour sunset streaming diagonally through left wooden Venetian blinds!
    this.sunLight = new THREE.DirectionalLight('#ff9538', 3.4);
    this.sunLight.position.set(-4.1, 2.2, 0.45);
    this.sunLight.target.position.set(0.12, 0.78, -1.15);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 9.5;
    this.sunLight.shadow.camera.left = -2.1;
    this.sunLight.shadow.camera.right = 2.1;
    this.sunLight.shadow.camera.top = 2.1;
    this.sunLight.shadow.camera.bottom = -1.5;
    this.sunLight.shadow.bias = -0.0003;
    this.sunLight.shadow.normalBias = 0.012;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle warm sunset rim light kissing the cat's ears & fur silhouette
    const catRim = new THREE.SpotLight('#ff9f4a', 0.42, 2.4, Math.PI / 5, 0.85, 1.8);
    catRim.position.set(-0.72, 1.12, -0.02);
    catRim.target.position.set(-0.14, 0.84, 0.14);
    this.scene.add(catRim);
    this.scene.add(catRim.target);

    // Soft warm bounce from desktop so cat's amber eyes & pink nose stay vivid (positioned high so no white dot reflects on desk)
    const faceFill = new THREE.PointLight('#ffd8ad', 0.2, 1.0, 2.0);
    faceFill.position.set(-0.08, 1.18, 0.58);
    this.scene.add(faceFill);

    // Warm architect desk lamp pool near the left window desk (angled away from monitor glare)
    const lampLight = new THREE.PointLight('#ffb654', 1.45, 2.2, 1.9);
    lampLight.position.set(-0.46, 1.06, -1.52);
    this.scene.add(lampLight);

    // Subtle cool cyan monitor bounce on the owner's face & shoulders
    const monitorGlow = new THREE.PointLight('#6eb0e8', 0.75, 1.8, 2.0);
    monitorGlow.position.set(0.08, 1.12, -1.65);
    this.scene.add(monitorGlow);

    // Warm moon-lamp glow inside the right deep-teal bookshelf
    const moonLight = new THREE.PointLight('#ffb85c', 1.15, 1.5, 2.0);
    moonLight.position.set(0.68, 1.46, -1.84);
    this.scene.add(moonLight);

    // Dynamic thriller tension rim light when owner turns/glare/caught
    this.dangerLight = new THREE.PointLight('#ff3b30', 0, 3.2, 1.8);
    this.dangerLight.position.set(0.08, 1.45, -1.05);
    this.scene.add(this.dangerLight);
  }

  private buildStudioArchitecture(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const walnutDiff = this.loader.loadTexture('/assets/textures/walnut/diff.jpg', {
      srgb: true,
      repeatX: 2,
      repeatY: 2,
      maxAnisotropy: maxAniso,
    });
    const walnutNor = this.loader.loadTexture('/assets/textures/walnut/nor_gl.jpg', {
      srgb: false,
      repeatX: 2,
      repeatY: 2,
      maxAnisotropy: maxAniso,
    });
    const walnutRough = this.loader.loadTexture('/assets/textures/walnut/rough.jpg', {
      srgb: false,
      repeatX: 2,
      repeatY: 2,
      maxAnisotropy: maxAniso,
    });

    // Rich dark roasted oiled walnut wood (matches docs/concept/01-opening.png!)
    const walnutMat = new THREE.MeshPhysicalMaterial({
      map: walnutDiff,
      normalMap: walnutNor,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: walnutRough,
      roughness: 0.36,
      metalness: 0.04,
      clearcoat: 0.44,
      clearcoatRoughness: 0.26,
      color: new THREE.Color('#6c4223'),
      envMapIntensity: 0.9,
    });

    // 1. Foreground Walnut Desk with crisp beveled right drop-off edge clearly visible!
    const fgDeskGroup = new THREE.Group();
    const deskW = 1.12;
    const fgTop = new THREE.Mesh(
      new RoundedBoxGeometry(deskW, 0.048, 0.9, 4, 0.006),
      walnutMat
    );
    fgTop.position.set(DESK_RIGHT_EDGE - deskW / 2, TABLE_Y - 0.024, 0.16);
    fgTop.castShadow = true;
    fgTop.receiveShadow = true;
    fgDeskGroup.add(fgTop);

    const legMat = new THREE.MeshStandardMaterial({ color: '#2b190f', roughness: 0.65 });
    const fgLeg = new THREE.Mesh(new THREE.BoxGeometry(0.052, TABLE_Y - 0.04, 0.052), legMat);
    fgLeg.position.set(DESK_RIGHT_EDGE - 0.04, (TABLE_Y - 0.04) / 2, 0.46);
    fgDeskGroup.add(fgLeg);
    this.scene.add(fgDeskGroup);

    // 2. Background Computer Desk for Owner
    const bgDesk = new THREE.Mesh(
      new RoundedBoxGeometry(2.05, 0.044, 0.72, 3, 0.005),
      walnutMat
    );
    bgDesk.position.set(0.08, TABLE_Y - 0.02, -1.78);
    bgDesk.receiveShadow = true;
    this.scene.add(bgDesk);

    // 3. Moody Deep-Teal Plaster Walls & Dark Hardwood Floor
    const plasterBump = createPlasterWallBumpTexture();
    const wallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1d3032'),
      bumpMap: plasterBump,
      bumpScale: 0.004,
      roughness: 0.92,
      metalness: 0.02,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.6), wallMat);
    backWall.position.set(0.2, 1.55, -2.22);
    backWall.receiveShadow = true;
    this.scene.add(backWall);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 6.0),
      new THREE.MeshStandardMaterial({ color: '#281d15', roughness: 0.72 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 6.0),
      new THREE.MeshStandardMaterial({ color: '#1b2323', roughness: 0.94 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 2.95;
    this.scene.add(ceiling);

    // 4. Left Window Wall with 30-Slat InstancedMesh Wooden Venetian Blinds & Taipei 101 Skyline!
    const winGroup = new THREE.Group();
    winGroup.position.set(-0.66, 0, -1.18);
    winGroup.rotation.y = Math.PI * 0.46;

    const sillWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 0.14), wallMat);
    sillWall.position.set(0, 0.475, 0);
    sillWall.receiveShadow = true;
    winGroup.add(sillWall);

    const frameMat = new THREE.MeshStandardMaterial({ color: '#332013', roughness: 0.56 });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.05, 0.22), frameMat);
    sill.position.set(0, 0.96, 0.03);
    winGroup.add(sill);

    for (const sx of [-1.08, -0.05, 1.05]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.95, 0.12), frameMat);
      mullion.position.set(sx, 1.92, 0.01);
      mullion.castShadow = true;
      winGroup.add(mullion);
    }

    const slatMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7a4d2a'),
      roughness: 0.52,
      metalness: 0.04,
    });
    const slatCount = 30;
    const slatGeom = new THREE.BoxGeometry(2.14, 0.011, 0.036);
    const blindInstances = new THREE.InstancedMesh(slatGeom, slatMat, slatCount);
    blindInstances.castShadow = true;
    blindInstances.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < slatCount; i++) {
      dummy.position.set(0, 1.02 + i * 0.062, 0.042);
      dummy.rotation.set(0.16, 0, 0);
      dummy.updateMatrix();
      blindInstances.setMatrixAt(i, dummy.matrix);
    }
    blindInstances.instanceMatrix.needsUpdate = true;
    winGroup.add(blindInstances);

    // Photorealistic Golden-Hour Taipei 101 Sunset Skyline visible right through the blinds
    const skylineTex = createTaipeiSkylineTexture();
    const skyline = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 2.5),
      new THREE.MeshBasicMaterial({ map: skylineTex })
    );
    skyline.position.set(-0.22, 1.85, -0.35);
    winGroup.add(skyline);
    this.scene.add(winGroup);

    // 5. Framed Taipei 101 Sunset Print on Back Wall above Owner
    const photoGroup = new THREE.Group();
    photoGroup.position.set(-0.02, 1.76, -2.18);
    const pFrame = new THREE.Mesh(
      new RoundedBoxGeometry(0.42, 0.48, 0.026, 2, 0.003),
      new THREE.MeshStandardMaterial({ color: '#382417', roughness: 0.52 })
    );
    pFrame.castShadow = true;
    photoGroup.add(pFrame);
    const pMatte = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.42),
      new THREE.MeshStandardMaterial({ color: '#ebe4d6', roughness: 0.9 })
    );
    pMatte.position.z = 0.014;
    photoGroup.add(pMatte);
    const pArt = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.34),
      new THREE.MeshPhysicalMaterial({
        map: skylineTex,
        roughness: 0.18,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
      })
    );
    pArt.position.z = 0.016;
    photoGroup.add(pArt);
    this.scene.add(photoGroup);

    // 6. Ultrawide Dual-Pane Monitor on Back Desk
    const monGroup = new THREE.Group();
    monGroup.position.set(0.08, TABLE_Y, -1.84);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: '#14171c',
      roughness: 0.34,
      metalness: 0.45,
    });
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.014, 0.16), bezelMat);
    standBase.position.y = 0.007;
    monGroup.add(standBase);
    const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.028), bezelMat);
    standNeck.position.set(0, 0.13, -0.04);
    monGroup.add(standNeck);

    const monitorBody = new THREE.Mesh(
      new RoundedBoxGeometry(0.98, 0.42, 0.026, 2, 0.004),
      bezelMat
    );
    monitorBody.position.set(0, 0.36, 0);
    monitorBody.castShadow = true;
    monGroup.add(monitorBody);

    const screenTex = createMonitorScreenTexture();
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.94, 0.38),
      new THREE.MeshStandardMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.72,
        roughness: 0.48,
        metalness: 0.02,
      })
    );
    screen.position.set(0, 0.36, 0.015);
    monGroup.add(screen);
    this.scene.add(monGroup);

    // 7. Signature Bookshelf Props matching docs/concept/01-opening.png!
    // 7a. Glowing cratered Moon Lamp
    const moonTex = createMoonLampTexture();
    const moonLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 24, 20),
      new THREE.MeshStandardMaterial({
        map: moonTex,
        emissiveMap: moonTex,
        emissive: new THREE.Color('#ffaa3b'),
        emissiveIntensity: 2.5,
        roughness: 0.72,
      })
    );
    moonLamp.position.set(0.7, 1.44, -1.86);
    this.scene.add(moonLamp);

    // 7b. Ceramic White Lucky Cat (招財貓) on upper shelf
    const luckyGroup = new THREE.Group();
    luckyGroup.position.set(0.61, 1.84, -1.88);
    const whitePorcelain = new THREE.MeshPhysicalMaterial({
      color: 0xfaf7f0,
      roughness: 0.14,
      clearcoat: 0.95,
    });
    const lcBody = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 14), whitePorcelain);
    lcBody.scale.set(0.95, 1.15, 0.9);
    lcBody.position.y = 0.045;
    luckyGroup.add(lcBody);
    const lcHead = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 14), whitePorcelain);
    lcHead.position.y = 0.1;
    luckyGroup.add(lcHead);
    const lcCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.005, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xc82333, roughness: 0.4 })
    );
    lcCollar.rotation.x = Math.PI / 2;
    lcCollar.position.y = 0.078;
    luckyGroup.add(lcCollar);
    this.scene.add(luckyGroup);

    // 7c. Miniature Taipei 101 collectible on middle shelf
    const mini101 = new THREE.Group();
    mini101.position.set(0.61, 1.4, -1.87);
    const miniMat = new THREE.MeshPhysicalMaterial({
      color: 0x7cb0c4,
      roughness: 0.25,
      metalness: 0.4,
      clearcoat: 0.6,
    });
    for (let t = 0; t < 6; t++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.011, 0.022, 4), miniMat);
      seg.position.y = 0.02 + t * 0.023;
      mini101.add(seg);
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.006, 0.055, 6), miniMat);
    spire.position.y = 0.175;
    mini101.add(spire);
    this.scene.add(mini101);

    // 7d. Trailing Pothos Ivy Vines draping organically down the left edge of the bookshelf!
    const ivyGroup = new THREE.Group();
    ivyGroup.position.set(0.36, 2.24, -1.86);
    const leafMat1 = new THREE.MeshPhysicalMaterial({
      color: 0x3f6e34,
      roughness: 0.42,
      clearcoat: 0.28,
      side: THREE.DoubleSide,
    });
    const leafMat2 = new THREE.MeshPhysicalMaterial({
      color: 0x52823d,
      roughness: 0.45,
      clearcoat: 0.25,
      side: THREE.DoubleSide,
    });
    const leafGeom = new THREE.SphereGeometry(0.028, 8, 6);
    leafGeom.scale(1.1, 0.18, 1.45);
    for (let strand = 0; strand < 4; strand++) {
      const sx = strand * 0.048 - 0.04;
      const count = 11 - strand * 2;
      for (let i = 0; i < count; i++) {
        const y = -i * 0.068;
        const leaf = new THREE.Mesh(leafGeom, (i + strand) % 2 ? leafMat1 : leafMat2);
        leaf.position.set(
          sx + Math.sin(i * 1.1 + strand) * 0.032,
          y,
          Math.cos(i * 0.9 + strand) * 0.025
        );
        leaf.rotation.set(0.45 + (i % 3) * 0.2, i * 0.9 + strand, (i % 2 ? 1 : -1) * 0.4);
        ivyGroup.add(leaf);
      }
    }
    this.scene.add(ivyGroup);
  }

  /**
   * Adds UE5-grade volumetric sunset god-ray shafts streaming from the Venetian blinds
   * plus drifting golden sunlit dust motes in the study air.
   */
  private buildVolumetricAtmosphere(): void {
    const rayVertex = /* glsl */ `
      varying vec2 vUv;
      varying float vFade;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
        vFade = smoothstep(0.0, 0.25, uv.y) * smoothstep(1.0, 0.15, uv.y)
              * smoothstep(0.0, 0.22, uv.x) * smoothstep(1.0, 0.78, uv.x);
      }
    `;
    const rayFragment = /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        float stripes = 0.65 + 0.35 * sin(vUv.x * 28.0 + uTime * 0.15);
        float alpha = vFade * stripes * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `;

    for (let i = 0; i < 3; i++) {
      const uniforms = {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#ffbe73') },
        uOpacity: { value: 0.058 - i * 0.01 },
      };
      this.godRayUniforms.push(uniforms);
      const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: rayVertex,
        fragmentShader: rayFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.2), mat);
      beam.position.set(-0.22 + i * 0.18, 1.38 - i * 0.1, -1.15 + i * 0.36);
      beam.rotation.set(0.12, 0.24, -0.58);
      this.scene.add(beam);
    }

    // Floating sunlit dust motes
    const count = 95;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 1.8;
      pos[i * 3 + 1] = 0.78 + Math.random() * 1.45;
      pos[i * 3 + 2] = -1.7 + Math.random() * 2.1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustMotes = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: '#ffe4b5',
        size: 0.0085,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.scene.add(this.dustMotes);
  }

  private buildRareAura(): void {
    this.rareAuraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.055, 0.085, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffcf40,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.rareAuraRing.rotation.x = -Math.PI / 2;
    this.rareAuraRing.position.set(ITEM_START_X, TABLE_Y + 0.002, ITEM_Z);
    this.scene.add(this.rareAuraRing);
  }

  private async loadRealisticAssets(): Promise<void> {
    try {
      await this.loader.init();

      const [
        envMap,
        catGltf,
        ownerGltf,
        chairGltf,
        shelfGltf,
        plantGltf,
        eraserGltf,
        lampGltf,
        cameraGltf,
        booksGltf,
        vaseGltf,
        succulentGltf,
        laptopGltf,
      ] = await Promise.all([
        this.loader.loadHDRI('/assets/hdri/pine_attic_1k.hdr', this.renderer),
        this.loader.loadGLB('/assets/models/cat_shorthair_opt.glb'),
        this.loader.loadGLB('/assets/models/owner_olive.glb'),
        this.loader.loadGLB('/assets/models/office_chair_dark.glb'),
        this.loader.loadGLB('/assets/models/bookshelf_teal.glb'),
        this.loader.loadGLB('/assets/models/houseplant_opt.glb'),
        this.loader.loadGLB('/assets/models/eraser_pink.glb'),
        this.loader.loadGLB('/assets/models/desk_lamp.glb'),
        this.loader.loadGLB('/assets/models/vintage_camera.glb'),
        this.loader.loadGLB('/assets/models/books_set.glb'),
        this.loader.loadGLB('/assets/models/antique_ceramic_vase_01/antique_ceramic_vase_01_1k.gltf'),
        this.loader.loadGLB('/assets/models/potted_plant_02/potted_plant_02_1k.gltf'),
        this.loader.loadGLB('/assets/models/classic_laptop/classic_laptop_1k.gltf'),
      ]);

      if (this.disposed) return;

      this.scene.environment = envMap;
      this.scene.environmentIntensity = 0.62;

      // Preload real photogrammetry item templates scaled cleanly to real-world desktop meters!
      this.preloadedItems.eraser = normalizeModelToHeight(eraserGltf.scene, 0.02);
      this.preloadedItems.vase = normalizeModelToHeight(vaseGltf.scene, 0.195);
      this.preloadedItems.succulent = normalizeModelToHeight(succulentGltf.scene, 0.145);
      this.preloadedItems.laptop = normalizeModelToHeight(laptopGltf.scene, 0.165);

      // Enhance real porcelain vase glaze clearcoat
      this.preloadedItems.vase.traverse((o) => {
        if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) {
          o.material.roughness = 0.14;
          o.material.envMapIntensity = 1.25;
        }
      });

      // 1. Hero GPU-Skinned Super-Fluffy Tabby Cat on Foreground-Left Dark Walnut Desk
      // rotation.y = 1.72 rad (~98 deg) shows her cute face & green-gold eye + white chest + reaching right paw cleanly!
      this.cat = new RealisticCatController(catGltf);
      this.cat.root.position.copy(this.catBasePos);
      this.cat.root.rotation.y = 1.72;
      this.scene.add(this.cat.root);

      // 2. Rigged Adult Male Owner seated in front of ultrawide dual-pane monitor
      this.owner = new RealisticOwnerController(ownerGltf);
      this.owner.root.position.copy(this.ownerBasePos);
      this.owner.root.rotation.y = Math.PI;
      this.scene.add(this.owner.root);

      // 3. Dark Ergonomic Office Chair behind Owner (naturally framing lower back)
      const chair = normalizeModelToHeight(chairGltf.scene, 1.04);
      chair.position.set(0.08, 0.0, -1.25);
      chair.rotation.y = Math.PI;
      this.scene.add(chair);

      const disableShadowCast = (obj: THREE.Object3D) => {
        obj.traverse((o) => {
          if (o instanceof THREE.Mesh) o.castShadow = false;
        });
      };

      // 4. Deep Teal Bookshelf on Back-Right Wall
      const shelf = normalizeModelToHeight(shelfGltf.scene, 2.3);
      shelf.position.set(0.72, 0.0, -2.0);
      disableShadowCast(shelf);
      this.scene.add(shelf);

      // 5. Poly Haven Vintage SLR Camera + Hardcover Books on Bookshelf
      const cameraProp = normalizeModelToHeight(cameraGltf.scene, 0.11);
      cameraProp.position.set(0.62, 1.06, -1.9);
      cameraProp.rotation.y = -0.22;
      disableShadowCast(cameraProp);
      this.scene.add(cameraProp);

      const booksProp = normalizeModelToHeight(booksGltf.scene, 0.24);
      booksProp.position.set(0.56, 1.38, -1.95);
      disableShadowCast(booksProp);
      this.scene.add(booksProp);

      // 6. Poly Haven Architect Desk Lamp on Left Side of Back Desk
      const lamp = normalizeModelToHeight(lampGltf.scene, 0.56);
      lamp.position.set(-0.42, TABLE_Y, -1.55);
      lamp.rotation.y = 0.78;
      disableShadowCast(lamp);
      this.scene.add(lamp);

      // 7. Potted Houseplant near Left Window Sill
      const plant = normalizeModelToHeight(plantGltf.scene, 0.62);
      plant.position.set(-0.5, TABLE_Y - 0.04, -1.32);
      disableShadowCast(plant);
      this.scene.add(plant);

      // Force current/next items to upgrade to real GLB/GLTF meshes if currently showing fallback
      this.assetsReady = true;
      const cur = this.currentItemId;
      const nxt = this.nextItemId;
      this.currentItemId = '';
      this.nextItemId = '';
      if (cur && nxt) this.syncItems(cur, nxt);
    } catch (err) {
      console.error('[CatGameScene] Asset loading failed:', err);
    }
  }

  private syncItems(currentId: string, nextId: string): void {
    if (this.currentItemId !== currentId || !this.currentItemMesh) {
      if (this.currentItemMesh) this.scene.remove(this.currentItemMesh);
      this.currentItemId = currentId;
      this.currentItemMesh = createCatItemMesh(currentId, this.preloadedItems);
      this.currentItemMesh.position.set(ITEM_START_X, TABLE_Y + 0.09, ITEM_Z);
      this.currentItemDropAnim = 0.01;
      this.scene.add(this.currentItemMesh);
    }

    if (this.nextItemId !== nextId || !this.nextItemMesh) {
      if (this.nextItemMesh) this.scene.remove(this.nextItemMesh);
      this.nextItemId = nextId;
      this.nextItemMesh = createCatItemMesh(nextId, this.preloadedItems);
      this.nextItemMesh.scale.setScalar(0.68);
      this.nextItemMesh.position.set(0.055, TABLE_Y, -0.095);
      this.nextItemMesh.rotation.y = 0.35;
      this.scene.add(this.nextItemMesh);
    }
  }

  launchCompletedItem(itemId: string): void {
    const spec = CAT_ITEM_MAP.get(itemId);
    if (!spec) return;

    let meshToFall: THREE.Group;
    if (this.currentItemMesh && this.currentItemId === itemId) {
      meshToFall = this.currentItemMesh;
      this.currentItemMesh = null;
      this.currentItemId = '';
    } else {
      meshToFall = createCatItemMesh(itemId, this.preloadedItems);
      meshToFall.position.set(ITEM_EDGE_X, TABLE_Y, ITEM_Z);
      this.scene.add(meshToFall);
    }

    meshToFall.scale.setScalar(1);
    this.fallingItems.push({
      mesh: meshToFall,
      vel: new THREE.Vector3(0.46, 0.14, 0.04),
      rotVel: new THREE.Vector3(1.5, 1.8, -5.8),
      age: 0,
      shattered: false,
      spec,
    });

    // Signature 3D coffee splash droplets bursting out as mug tips over (homage to 02-push-cup.png!)
    if (itemId === 'mug') {
      this.spawnCoffeeSplash(new THREE.Vector3(ITEM_EDGE_X + 0.03, TABLE_Y + 0.09, ITEM_Z));
    }
  }

  private spawnCoffeeSplash(origin: THREE.Vector3): void {
    const coffeeMat = new THREE.MeshPhysicalMaterial({
      color: 0x3a1c08,
      roughness: 0.06,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    for (let i = 0; i < 22; i++) {
      const drop = new THREE.Mesh(this.dropletGeom, coffeeMat);
      drop.position.copy(origin);
      drop.scale.setScalar(0.45 + Math.random() * 1.15);
      this.scene.add(drop);
      this.particles.push({
        mesh: drop,
        vel: new THREE.Vector3(
          0.18 + Math.random() * 0.45,
          0.35 + Math.random() * 0.58,
          (Math.random() - 0.5) * 0.35
        ),
        rotVel: new THREE.Vector3(0, 0, 0),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        gravity: 2.6,
      });
    }
  }

  private spawnShatterBurst(origin: THREE.Vector3, spec: SkinItemVisual): void {
    const count = spec.tier === 'jackpot' ? 28 : spec.tier === 'rare' ? 20 : 14;
    for (let i = 0; i < count; i++) {
      const color = spec.shardColors[i % spec.shardColors.length];
      const shard = new THREE.Mesh(
        this.shardGeom,
        new THREE.MeshPhysicalMaterial({
          color,
          roughness: spec.soundKind === 'gold' ? 0.14 : 0.28,
          metalness: spec.soundKind === 'gold' ? 0.92 : 0.08,
          clearcoat: 0.7,
        })
      );
      shard.position.copy(origin);
      shard.scale.set(
        0.5 + Math.random() * 1.1,
        0.35 + Math.random() * 0.9,
        0.5 + Math.random() * 1.1
      );
      this.scene.add(shard);
      this.particles.push({
        mesh: shard,
        vel: new THREE.Vector3(
          (Math.random() - 0.3) * 0.85,
          0.55 + Math.random() * 0.85,
          (Math.random() - 0.5) * 0.55
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16
        ),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.4,
        gravity: 3.1,
      });
    }
    this.shakeIntensity = Math.min(
      0.032,
      spec.tier === 'jackpot' ? 0.028 : spec.tier === 'rare' ? 0.018 : 0.011
    );
  }

  triggerCaughtShake(): void {
    this.shakeIntensity = 0.036;
    this.caughtElapsed = 0;
  }

  clearFallingFX(): void {
    this.caughtElapsed = 0;
    for (const f of this.fallingItems) this.scene.remove(f.mesh);
    this.fallingItems = [];
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
  }

  render(dtSec: number, snapshot: EngineSnapshot): void {
    const dt = Math.min(dtSec, 0.05);
    this.time += dt;

    if (snapshot.status === 'ended' && snapshot.endReason === 'caught') {
      this.caughtElapsed += dt;
    } else {
      this.caughtElapsed = 0;
    }

    for (const u of this.godRayUniforms) {
      u.uTime.value = this.time;
    }
    if (this.dustMotes) {
      this.dustMotes.rotation.y = this.time * 0.018;
      this.dustMotes.position.y = Math.sin(this.time * 0.35) * 0.02;
    }

    this.syncItems(snapshot.currentItem.id, snapshot.nextItem.id);
    this.animateCatAndOwner(dt, snapshot);
    this.animateCurrentItem(dt, snapshot);
    this.animatePhysicsFX(dt);
    this.animateCameraAndPost(dt, snapshot);

    if (this.usePostComposer) {
      this.post.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // Live FPS telemetry + automatic dynamic quality guard (never lets FPS stay choppy!)
    this.fpsFrames += 1;
    const now = performance.now();
    if (now - this.fpsLastTs >= 500) {
      const fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastTs));
      (window as unknown as { __GAME_FPS__?: number }).__GAME_FPS__ = fps;
      if (this.usePostComposer && fps > 0 && fps < 22) {
        this.lowFpsStrikes += 1;
        if (this.lowFpsStrikes >= 3) {
          this.usePostComposer = false;
        }
      } else {
        this.lowFpsStrikes = 0;
      }
      this.fpsFrames = 0;
      this.fpsLastTs = now;
    }
  }

  private animateCatAndOwner(dt: number, snap: EngineSnapshot): void {
    const isCaught = snap.status === 'ended' && snap.endReason === 'caught';
    const isPushing = snap.status === 'playing' && snap.acting;
    const isLicking =
      snap.status === 'playing' && !snap.acting && snap.watcherState === 'look';

    let catMode: CatAnimMode = 'idle';
    if (isCaught) catMode = 'caught';
    else if (isPushing) catMode = 'pushing';
    else if (isLicking) catMode = 'lick_paw';

    if (this.cat) {
      this.cat.update(dt, catMode, snap.itemProgress);

      // Subtle weight-step follow only as item moves far right (paw does the real reaching!)
      const lift = isCaught ? Math.max(0, Math.min(1, (this.caughtElapsed - 0.32) / 0.45)) : 0;
      const targetX = isCaught
        ? THREE.MathUtils.lerp(this.catBasePos.x, 0.02, lift)
        : this.catBasePos.x + (isPushing ? snap.itemProgress * 0.055 : 0);
      const targetY = isCaught ? TABLE_Y + 0.004 + lift * 0.28 : this.catBasePos.y;
      const targetZ = isCaught
        ? THREE.MathUtils.lerp(this.catBasePos.z, -0.35, lift)
        : this.catBasePos.z;
      const targetRotY = isCaught
        ? THREE.MathUtils.lerp(1.72, 0.62, lift)
        : isPushing
          ? 1.94
          : 1.72;

      const k = Math.min(1, dt * 10);
      this.cat.root.position.x += (targetX - this.cat.root.position.x) * k;
      this.cat.root.position.y += (targetY - this.cat.root.position.y) * k;
      this.cat.root.position.z += (targetZ - this.cat.root.position.z) * k;
      this.cat.root.rotation.y += (targetRotY - this.cat.root.rotation.y) * k;
    }

    if (this.owner) {
      this.owner.update(dt, snap);

      const lift = isCaught ? Math.max(0, Math.min(1, (this.caughtElapsed - 0.32) / 0.45)) : 0;
      const targetOz = isCaught ? THREE.MathUtils.lerp(this.ownerBasePos.z, -0.68, lift) : this.ownerBasePos.z;
      const targetOy = isCaught ? THREE.MathUtils.lerp(this.ownerBasePos.y, 0.02, lift) : this.ownerBasePos.y;
      const targetOrot = isCaught ? THREE.MathUtils.lerp(Math.PI, 0, lift) : Math.PI;
      const k = Math.min(1, dt * 8);
      this.owner.root.position.z += (targetOz - this.owner.root.position.z) * k;
      this.owner.root.position.y += (targetOy - this.owner.root.position.y) * k;
      this.owner.root.rotation.y += (targetOrot - this.owner.root.rotation.y) * k;
    }
  }

  private animateCurrentItem(dt: number, snap: EngineSnapshot): void {
    if (!this.currentItemMesh) return;

    this.currentItemDropAnim = Math.min(1, this.currentItemDropAnim + dt * 5.6);
    const t = this.currentItemDropAnim;
    const easeOutBack = t < 1 ? 1 + 1.5 * Math.pow(t - 1, 3) + 0.5 * Math.pow(t - 1, 2) : 1;
    this.currentItemMesh.scale.setScalar(Math.max(0.01, easeOutBack));

    const p = snap.itemProgress;
    const x = ITEM_START_X + (ITEM_EDGE_X - ITEM_START_X) * p;
    const dropY = (1 - t) * 0.085;
    this.currentItemMesh.position.set(x, TABLE_Y + dropY, ITEM_Z);

    // Dramatic teetering tilt over the right walnut edge (matches 02-push-cup.png & 04-lick-paw.png!)
    const teeterStart = 0.54;
    if (p > teeterStart) {
      const k = (p - teeterStart) / (1 - teeterStart);
      const wobble = Math.sin(this.time * (18 + k * 22)) * (0.045 + k * 0.11);
      this.currentItemMesh.rotation.z = -k * 0.38 + (snap.acting ? wobble : wobble * 0.35);
      this.currentItemMesh.position.y += Math.abs(wobble) * 0.015;
    } else if (snap.acting && snap.status === 'playing') {
      this.currentItemMesh.rotation.z = Math.sin(this.time * 24) * 0.032;
    } else {
      this.currentItemMesh.rotation.z *= Math.max(0, 1 - dt * 12);
    }

    const isValuable = snap.currentItem.tier === 'rare' || snap.currentItem.tier === 'jackpot';
    const auraMat = this.rareAuraRing.material as THREE.MeshBasicMaterial;
    if (isValuable) {
      this.rareAuraRing.position.x = x;
      this.rareAuraRing.rotation.z = this.time * 1.8;
      const pulse = 0.92 + Math.sin(this.time * 6) * 0.12;
      this.rareAuraRing.scale.setScalar(
        (snap.currentItem.tier === 'jackpot' ? 1.45 : 1.1) * pulse
      );
      auraMat.color.setHex(snap.currentItem.tier === 'jackpot' ? 0xffcf40 : 0x5cc8ff);
      auraMat.opacity = 0.65;
    } else {
      auraMat.opacity = 0;
    }
  }

  private animatePhysicsFX(dt: number): void {
    for (let i = this.fallingItems.length - 1; i >= 0; i--) {
      const f = this.fallingItems[i];
      f.age += dt;
      f.vel.y -= 3.8 * dt;
      f.mesh.position.addScaledVector(f.vel, dt);
      f.mesh.rotation.x += f.rotVel.x * dt;
      f.mesh.rotation.y += f.rotVel.y * dt;
      f.mesh.rotation.z += f.rotVel.z * dt;

      if (!f.shattered && f.mesh.position.y <= 0.12) {
        f.shattered = true;
        this.spawnShatterBurst(
          new THREE.Vector3(f.mesh.position.x, 0.25, f.mesh.position.z),
          f.spec
        );
        this.onCrashImpact?.(f.spec);
        this.scene.remove(f.mesh);
        this.fallingItems.splice(i, 1);
      } else if (f.age > 1.35) {
        this.scene.remove(f.mesh);
        this.fallingItems.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      const remain = Math.max(0, 1 - p.life / p.maxLife);
      p.mesh.scale.multiplyScalar(0.96 + remain * 0.04);

      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private animateCameraAndPost(dt: number, snap: EngineSnapshot): void {
    const isCaught = snap.status === 'ended' && snap.endReason === 'caught';
    const targetWarn =
      snap.watcherState === 'tell' || snap.watcherState === 'turning' ? 1 : 0;
    const targetDanger = isCaught ? 1 : snap.watcherState === 'look' ? 0.85 : 0;

    this.warnBlend += (targetWarn - this.warnBlend) * Math.min(1, dt * 10);
    this.dangerBlend += (targetDanger - this.dangerBlend) * Math.min(1, dt * 10);

    this.dangerLight.intensity = this.dangerBlend * 1.45 + this.warnBlend * 0.55;
    this.dangerLight.color.setHex(this.dangerBlend > 0.3 ? 0xff3b30 : 0xffa833);

    this.post.updateUniforms(this.time, this.warnBlend, this.dangerBlend);

    // Subtle organic handheld camera breathing + dramatic zoom on look/caught
    const breathX = Math.sin(this.time * 0.7) * 0.0025;
    const breathY = Math.cos(this.time * 0.55) * 0.002;
    const zoomZ = isCaught
      ? -0.14
      : snap.watcherState === 'look'
        ? -0.045
        : snap.acting && snap.currentItem.tier === 'jackpot'
          ? -0.035
          : 0;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.0004) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.015, dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(
      this.baseCameraPos.x + breathX + shakeX,
      this.baseCameraPos.y + breathY + shakeY,
      this.baseCameraPos.z + zoomZ
    );
    const targetY = isCaught ? this.baseCameraTarget.y + 0.14 : this.baseCameraTarget.y;
    this.camera.lookAt(this.baseCameraTarget.x, targetY, this.baseCameraTarget.z);
  }

  private updateCameraForViewport(width: number, height: number): void {
    const aspect = width / height;
    this.camera.aspect = aspect;

    if (aspect < 0.78) {
      // Portrait 9:16 framing faithfully matching docs/concept/01-opening.png!
      this.camera.fov = 52;
      this.baseCameraPos.set(0.035, 0.99, 0.87);
      this.baseCameraTarget.set(0.015, 0.87, -1.35);
    } else if (aspect < 1.25) {
      this.camera.fov = 45;
      this.baseCameraPos.set(0.035, 1.0, 0.9);
      this.baseCameraTarget.set(0.015, 0.87, -1.35);
    } else {
      // Widescreen 16:9 cinema framing (cat & yellow mug sit 100% cleanly above slim bottom HUD!)
      this.camera.fov = 39;
      this.baseCameraPos.set(0.015, 1.01, 0.93);
      this.baseCameraTarget.set(0.01, 0.85, -1.35);
    }
    this.camera.updateProjectionMatrix();
  }

  private handleResize(): void {
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.updateCameraForViewport(width, height);
    this.renderer.setSize(width, height);
    this.post.resize(width, height, this.renderer.getPixelRatio());
  }

  dispose(): void {
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.clearFallingFX();
    this.loader.dispose();
    this.post.dispose();
    this.renderer.dispose();
    void this.assetsReady;
  }
}
