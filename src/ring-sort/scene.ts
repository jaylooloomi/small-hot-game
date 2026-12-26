import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PartyFx } from './fx';
import { RingPile } from './pile';
import { Board, Move } from './puzzle';
import { RING_HEIGHT, Ring, RingRenderer } from './rings';
import { TROPHIES } from './trophies';
import { MOODS, Mood, PALETTES, Paint, RodId, SHAPES, Theme } from './themes';

const GAP = 1.2;
const FLOOR = 0.34;
const STACK_Y = FLOOR + 0.2;

type Phase = 'none' | 'drop' | 'hop' | 'leave';

interface PlayRing extends Ring {
  peg: number;
  slot: number;
  hidden: boolean;
  lift: number;
  phase: Phase;
  t: number;
  delay: number;
  from: THREE.Vector3;
  dropV: number;
  squashV: number;
  spin: number;
  angle: number;
  hoverY: number;
}

interface PegView {
  group: THREE.Group;
  rod: THREE.Mesh;
  knob: THREE.Mesh;
  collar: THREE.Mesh;
  pod: THREE.Mesh | null;
  plate: THREE.Mesh;
  x: number;
  z: number;
  grow: number;
  done: boolean;
  knobT: number;
  doneT: number;
  shake: number;
  marker: number;
}

export interface SceneEvents {
  onLand: (height: number, volume: number) => void;
  onReveal: () => void;
  onPegDone: (nth: number) => void;
}

const damp = THREE.MathUtils.damp;
const smooth = (k: number): number => k * k * (3 - 2 * k);
const asset = (path: string): string => `${import.meta.env.BASE_URL}assets/${path}`;

export class RingSortScene {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.5, 90);
  private rings: PlayRing[] = [];
  private pegs: PegView[] = [];
  private pegRoot = new THREE.Group();
  private ringRenderer: RingRenderer;
  private pile: RingPile;
  private fx: PartyFx;
  private capacity = 4;
  private theme: Theme | null = null;
  private selected = -1;
  private selectedCount = 0;
  private hintTo = -1;
  private time = 0;
  private doneCount = 0;
  private pilePending = 0;
  private pileSpawnAt = 0;
  private pileHalf: number;
  private pileFront: number;

  private key: THREE.SpotLight;
  private fill: THREE.HemisphereLight;
  private rimL: THREE.SpotLight;
  private rimR: THREE.SpotLight;
  private curtainMat: THREE.MeshStandardMaterial;
  private tableMat: THREE.MeshStandardMaterial;
  private plank: THREE.Mesh | null = null;
  private plankWidth = 1;
  private bokeh: THREE.Sprite[] = [];
  private woodTex: THREE.Texture;
  private woodNor: THREE.Texture;
  private woodRough: THREE.Texture;
  private pegMats: Record<RodId, THREE.MeshStandardMaterial>;
  private goldMat: THREE.MeshStandardMaterial;
  private collarMats: THREE.MeshPhysicalMaterial[];
  private podMat: THREE.MeshStandardMaterial;
  private plateMats = new Map<number, THREE.MeshStandardMaterial>();

  private camPos = new THREE.Vector3(0, 5, 22);
  private camTarget = new THREE.Vector3(0, 2, 0);
  private camGoal = new THREE.Vector3(0, 5, 22);
  private targetGoal = new THREE.Vector3(0, 2, 0);
  private pointer = new THREE.Vector2();
  private celebrate = 0;
  private maxRatio: number;
  private ratio: number;
  private slow = 0;
  private frame = 0;
  /** 低階裝置：陰影改成每 3 幀更新一次 */
  private lazyShadow = false;
  private trophy = 0;
  private fast = 0;
  speed = 1;
  /** 收尾慢動作：>0 時時間變慢、鏡頭推向最後一根桿 */
  private finaleT = 0;
  private finalePeg = -1;
  private kick = 0;
  private arrow: THREE.Mesh;
  private arrowPeg = -1;
  private arrowK = 0;
  /** 介面上下佔掉的像素，鏡頭取景會避開 */
  private safeTop = 84;
  private safeBottom = 90;
  private safeRight = 0;

  constructor(
    private host: HTMLElement,
    private events: SceneEvents
  ) {
    const small = Math.min(window.innerWidth, window.innerHeight) < 600;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.maxRatio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.75);
    this.ratio = this.maxRatio;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    host.appendChild(this.renderer.domElement);

    this.scene.environment = this.buildStudioEnv();
    this.scene.environmentIntensity = 0.62;

    const loader = new THREE.TextureLoader();
    const wood = (file: string, srgb: boolean): THREE.Texture => {
      const t = loader.load(asset(`textures/walnut/${file}.jpg`));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    this.woodTex = wood('diff', true);
    this.woodNor = wood('nor_gl', false);
    this.woodRough = wood('rough', false);

    this.goldMat = new THREE.MeshStandardMaterial({ color: 0xffc64a, metalness: 1, roughness: 0.18 });
    this.pegMats = {
      steel: new THREE.MeshStandardMaterial({ color: 0xaab2bd, metalness: 1, roughness: 0.28 }),
      brass: new THREE.MeshStandardMaterial({ color: 0xd6a14a, metalness: 1, roughness: 0.26 }),
      iron: new THREE.MeshStandardMaterial({ color: 0x4a4743, metalness: 0.9, roughness: 0.45 }),
      dowel: new THREE.MeshStandardMaterial({ color: 0xd9a566, metalness: 0, roughness: 0.6 }),
    };
    this.collarMats = [0x8f1f18, 0x14161c, 0x12489a, 0xe0a010].map(
      (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.12 })
    );
    this.podMat = new THREE.MeshStandardMaterial({
      map: this.woodTex, normalMap: this.woodNor, roughnessMap: this.woodRough, color: 0xffd2a0,
    });

    // 桌面
    const tMap = this.woodTex.clone();
    const tNor = this.woodNor.clone();
    const tRough = this.woodRough.clone();
    for (const t of [tMap, tNor, tRough]) t.repeat.set(5, 4);
    this.tableMat = new THREE.MeshStandardMaterial({
      map: tMap, normalMap: tNor, roughnessMap: tRough, roughness: 0.9, color: 0xffffff, envMapIntensity: 0.5,
    });
    const table = new THREE.Mesh(new THREE.PlaneGeometry(46, 32), this.tableMat);
    table.rotation.x = -Math.PI / 2;
    table.position.z = 9;
    table.receiveShadow = true;
    this.scene.add(table);

    this.curtainMat = new THREE.MeshStandardMaterial({ color: 0x1d2942, roughness: 0.92, envMapIntensity: 0.25 });
    this.scene.add(this.buildCurtain());

    // 燈光
    this.key = new THREE.SpotLight(0xffffff, 500, 60, 0.62, 0.7, 2);
    this.key.position.set(-5.5, 13.5, 11);
    this.key.target.position.set(0, 1.4, 0.8);
    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(small ? 1024 : 2048);
    this.key.shadow.camera.near = 4;
    this.key.shadow.camera.far = 34;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.radius = 5;
    this.fill = new THREE.HemisphereLight(0xffffff, 0x3a2a1c, 0.6);
    this.rimL = new THREE.SpotLight(0xffffff, 100, 40, 0.8, 0.9, 2);
    this.rimL.position.set(-9, 6, -3);
    this.rimR = new THREE.SpotLight(0xffffff, 100, 40, 0.8, 0.9, 2);
    this.rimR.position.set(9, 6, -3);
    for (const l of [this.key, this.rimL, this.rimR]) this.scene.add(l, l.target);
    this.rimL.target.position.set(0, 1.5, 0.5);
    this.rimR.target.position.set(0, 1.5, 0.5);
    this.scene.add(this.fill);

    this.buildBokeh();
    this.scene.add(this.pegRoot);
    this.ringRenderer = new RingRenderer(this.scene);
    this.fx = new PartyFx(this.scene);
    this.arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.42, 24),
      new THREE.MeshStandardMaterial({ color: 0xff8a00, emissive: 0xff7a00, emissiveIntensity: 0.45, roughness: 0.3 })
    );
    this.arrow.rotation.x = Math.PI;
    this.arrow.visible = false;
    this.scene.add(this.arrow);

    this.pileHalf = window.innerWidth < window.innerHeight ? 4.6 : 8.2;
    this.pileFront = window.innerWidth < window.innerHeight ? 12 : 5.9;
    this.pilePending = small ? 42 : 46;
    this.pile = new RingPile(this.pileHalf, this.pileFront, small ? 54 : 64);
    this.pile.onHit = (s) => this.events.onLand(Math.random() * 0.4, s * 0.28);

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointermove', (e) => {
      this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    });
    this.applyMood(MOODS[0], 1);
    this.resize();
  }

  /** 柔光箱棚燈環境貼圖：漆面上那種長條高光就是靠它反射出來的。 */
  private buildStudioEnv(): THREE.Texture {
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x15171d);
    const panel = (w: number, h: number, x: number, y: number, z: number, power: number, c = 0xffffff): void => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(power), side: THREE.DoubleSide })
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    panel(6, 3, 0, 8, 1, 7);
    panel(1.6, 7, -7, 2.5, 5, 8, 0xfff2e0);
    panel(1.0, 6, 7.5, 2, 4, 5, 0xe4eeff);
    panel(12, 1.2, 0, 1.4, 10, 1.1);
    panel(5, 5, 0, 2, -9, 0.9, 0xbcd0ff);
    panel(20, 20, 0, -6, 0, 0.22, 0xa06a3c);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const tex = pmrem.fromScene(env, 0.02).texture;
    pmrem.dispose();
    return tex;
  }

  private buildCurtain(): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(56, 24, 520, 8);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const w = x + Math.sin(x * 0.37) * 0.9 + Math.sin(y * 0.22 + x * 0.4) * 0.12;
      pos.setZ(i, Math.pow(Math.abs(Math.sin(w * 1.55)), 0.7) * 0.75 + Math.sin(w * 4.3) * 0.09 + Math.sin(w * 0.6) * 0.3);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.curtainMat);
    mesh.position.set(0, 9, -6.2);
    mesh.receiveShadow = true;
    return mesh;
  }

  private buildBokeh(): void {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,.55)');
    grad.addColorStop(0.78, 'rgba(255,255,255,.6)');
    grad.addColorStop(0.9, 'rgba(255,255,255,.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(c);
    for (let i = 0; i < 26; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })
      );
      s.position.set((Math.random() - 0.5) * 26, 1.5 + Math.random() * 10, -4.9 + Math.random() * 0.8);
      s.scale.setScalar(0.3 + Math.random() * 0.75);
      this.bokeh.push(s);
      this.scene.add(s);
    }
  }

  private applyMood(mood: Mood, k: number): void {
    const mix = (c: THREE.Color, hex: number): void => void c.lerp(new THREE.Color(hex), k);
    mix(this.curtainMat.color, mood.curtain);
    mix(this.tableMat.color, mood.table);
    mix(this.key.color, mood.key);
    mix(this.fill.color, mood.fill);
    mix(this.rimL.color, mood.rimLeft);
    mix(this.rimR.color, mood.rimRight);
    this.key.intensity += (mood.keyPower - this.key.intensity) * k;
    this.fill.intensity += (mood.fillPower - this.fill.intensity) * k;
    this.rimL.intensity += (mood.rimPower - this.rimL.intensity) * k;
    this.rimR.intensity += (mood.rimPower - this.rimR.intensity) * k;
    this.bokeh.forEach((s, i) => {
      mix(s.material.color, mood.bokeh[i % mood.bokeh.length]);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * (0.4 + (i % 5) * 0.13) + i * 1.7);
      const goal = mood.bokehPower * 0.42 * (0.35 + 0.65 * pulse);
      s.material.opacity += (goal - s.material.opacity) * k;
    });
  }

  private paintRing(paint: Paint, shape: number): Ring {
    const color = new THREE.Color(paint.hex);
    color.offsetHSL(0, 0, (Math.random() - 0.5) * 0.018);
    return {
      shape, color, metal: paint.metal, seed: Math.random(), scale: 1, glow: 0, veil: 0, mark: -1,
      pos: new THREE.Vector3(), quat: new THREE.Quaternion(), squash: 0,
    };
  }

  private plateMaterial(n: number): THREE.MeshStandardMaterial {
    const cached = this.plateMats.get(n);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#d8aa55';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#7a5418';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(64, 64, 54, 0, 7);
    g.stroke();
    g.fillStyle = '#2a1a08';
    g.font = '900 78px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n), 64, 69);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map, metalness: 0.35, roughness: 0.4 });
    this.plateMats.set(n, mat);
    return mat;
  }

  private makePeg(index: number): PegView {
    const theme = this.theme!;
    const group = new THREE.Group();
    const shadow = (m: THREE.Mesh): THREE.Mesh => {
      m.castShadow = m.receiveShadow = true;
      group.add(m);
      return m;
    };
    const len = this.capacity * RING_HEIGHT + 0.5;
    const r = theme.rod === 'dowel' ? 0.125 : 0.1;
    const rodGeo = new THREE.CapsuleGeometry(r, len + 0.2, 6, 18);
    rodGeo.translate(0, (len + 0.2) / 2, 0);
    const rod = shadow(new THREE.Mesh(rodGeo, this.pegMats[theme.rod]));
    rod.position.y = STACK_Y - 0.2;

    const collarGeo = new THREE.LatheGeometry(
      [[0, 0], [0.27, 0], [0.31, 0.03], [0.31, 0.07], [0.27, 0.1], [0.31, 0.13], [0.31, 0.17], [0.27, 0.2], [0, 0.2]].map(
        ([x, y]) => new THREE.Vector2(x, y)
      ),
      32
    );
    const collar = shadow(
      new THREE.Mesh(collarGeo, this.collarMats[Math.floor(theme.woodSeed * 4) % 4])
    );
    collar.position.y = FLOOR;

    let pod: THREE.Mesh | null = null;
    if (theme.base !== 'plank') {
      const podGeo = new THREE.LatheGeometry(
        [[0, 0], [0.55, 0], [0.58, 0.04], [0.58, 0.14], [0.53, 0.2], [0.5, 0.28], [0.45, FLOOR], [0, FLOOR]].map(
          ([x, y]) => new THREE.Vector2(x, y)
        ),
        40
      );
      pod = shadow(new THREE.Mesh(podGeo, this.podMat));
    }
    const knob = shadow(new THREE.Mesh(TROPHIES[this.trophy].build(), this.goldMat));
    knob.visible = false;

    const plate = new THREE.Mesh(new THREE.CircleGeometry(0.13, 32), this.plateMaterial(index + 1));
    plate.position.set(0, 0.17, theme.base === 'plank' ? 0.606 : 0.597);
    group.add(plate);
    this.pegRoot.add(group);
    return {
      group, rod, knob, collar, pod, plate, x: 0, z: 0, grow: 0,
      done: false, knobT: 0, doneT: 0, shake: 0, marker: 0,
    };
  }

  private pegSpot(i: number, n: number): [number, number] {
    const x = (i - (n - 1) / 2) * GAP;
    if (this.theme!.base === 'arc') return [x, -1.1 * (1 - (2 * i / Math.max(1, n - 1) - 1) ** 2) + 0.35];
    if (this.theme!.base === 'zigzag') return [x, i % 2 === 0 ? 0.12 : -0.4];
    return [x, 0];
  }

  private get top(): number {
    return STACK_Y + this.capacity * RING_HEIGHT + 0.5;
  }

  /** 開新關：桿子長出來，木環一層一層從上方落下。 */
  loadLevel(board: Board, hidden: boolean[][], capacity: number, theme: Theme): void {
    for (const p of this.pegs) {
      this.pegRoot.remove(p.group);
      p.rod.geometry.dispose();
      p.collar.geometry.dispose();
      p.knob.geometry.dispose();
      p.plate.geometry.dispose();
      p.pod?.geometry.dispose();
    }
    if (this.plank) {
      this.pegRoot.remove(this.plank);
      this.plank.geometry.dispose();
      this.plank = null;
    }
    this.capacity = capacity;
    this.theme = theme;
    this.selected = -1;
    this.hintTo = -1;
    this.arrowPeg = -1;
    this.finaleT = 0;
    this.doneCount = 0;
    this.celebrate = 0;
    this.pegs = board.map((_, i) => this.makePeg(i));
    this.pegs.forEach((p, i) => ([p.x, p.z] = this.pegSpot(i, this.pegs.length)));

    if (theme.base === 'plank') {
      this.plank = new THREE.Mesh(new RoundedBoxGeometry(1, FLOOR, 1.2, 4, 0.05), this.podMat);
      this.plank.position.y = FLOOR / 2;
      this.plank.castShadow = this.plank.receiveShadow = true;
      this.plankWidth = this.pegs.length * GAP + 0.3;
      this.plank.scale.x = this.plankWidth;
      this.pegRoot.add(this.plank);
    }

    this.rings = [];
    let order = 0;
    for (let slot = 0; slot < capacity; slot++) {
      board.forEach((peg, i) => {
        if (slot >= peg.length) return;
        const c = peg[slot];
        const ring = this.paintRing(theme.paints[c], theme.shapes[c]);
        const isHidden = hidden[i]?.[slot] ?? false;
        this.rings.push({
          ...ring,
          mark: c,
          peg: i, slot, hidden: isHidden, veil: isHidden ? 1 : 0, lift: 0,
          phase: 'drop', t: 0, delay: 0.35 + order * 0.034,
          from: new THREE.Vector3(0, this.top + 5, 0),
          dropV: 0, squashV: 0, spin: (Math.random() - 0.5) * 5, angle: Math.random() * 6.28, hoverY: 0,
        });
        order++;
      });
    }
    this.fitCamera();
  }

  addPeg(): void {
    this.pegs.push(this.makePeg(this.pegs.length));
    const p = this.pegs[this.pegs.length - 1];
    [p.x, p.z] = this.pegSpot(this.pegs.length - 1, this.pegs.length);
    this.fitCamera();
  }

  private onPeg(peg: number): PlayRing[] {
    return this.rings.filter((r) => r.peg === peg && r.phase !== 'leave').sort((a, b) => a.slot - b.slot);
  }

  select(peg: number, count: number): void {
    this.selected = peg;
    this.selectedCount = count;
  }

  hint(to: number): void {
    this.hintTo = to;
  }

  /** 在桿子上方放一個跳動箭頭；-1 收起。 */
  point(peg: number): void {
    this.arrowPeg = peg;
  }

  /** 最後一步：放慢時間、推近鏡頭，讓最後一顆環落下有份量。 */
  finale(peg: number): void {
    this.finaleT = 2.2;
    this.finalePeg = peg;
  }

  shake(peg: number): void {
    if (this.pegs[peg]) this.pegs[peg].shake = 1;
  }

  /** 依序把 count 顆環從一根桿搬到另一根，順序與真人一次拿一顆相同。 */
  moveRings(move: Move, quick = false): void {
    this.selected = -1;
    this.hintTo = -1;
    const src = this.onPeg(move.from);
    let slot = this.onPeg(move.to).length;
    const hoverY = this.top + 0.32;
    for (let k = 0; k < move.count; k++) {
      const ring = src[src.length - 1 - k];
      ring.peg = move.to;
      ring.slot = slot++;
      ring.phase = 'hop';
      ring.from.copy(ring.pos);
      ring.t = 0;
      ring.delay = k * (quick ? 0.03 : 0.085);
      ring.hoverY = hoverY + Math.random() * 0.06;
      ring.spin = (Math.random() - 0.5) * 7;
    }
  }

  reveal(peg: number, slot: number): void {
    const ring = this.onPeg(peg)[slot];
    if (!ring?.hidden) return;
    ring.hidden = false;
    this.events.onReveal();
    this.fx.burst(ring.pos, ring.color, 22, 0.8);
  }

  /** 標記整根完成；等最後一顆落定後才放煙火。 */
  setPegDone(peg: number, done: boolean): void {
    this.pegs[peg].done = done;
    if (!done) {
      this.finaleT = 0;
      this.pegs[peg].doneT = 0;
      this.pegs[peg].knobT = 0;
      this.doneCount = this.pegs.filter((p) => p.doneT > 0).length;
    }
  }

  party(): void {
    this.finaleT = 0;
    this.celebrate = 1;
    this.fx.party(this.theme!.paints.map((p) => new THREE.Color(p.hex)), (this.pegs.length * GAP) / 2, this.top);
  }

  /** 過關後所有環離開桿子，倒進桌面環堆。 */
  releaseRings(): void {
    this.celebrate = 0;
    this.pegs.forEach((p) => {
      p.done = false;
      p.knobT = 0;
      p.doneT = 0;
    });
    this.selected = -1;
    for (const r of this.rings) {
      const height = this.onPeg(r.peg).length;
      r.from.copy(r.pos);
      r.t = 0;
      r.delay = (height - 1 - r.slot) * 0.06 + r.peg * 0.035;
    }
    for (const r of this.rings) r.phase = 'leave';
  }

  get busy(): boolean {
    return this.rings.some((r) => r.phase !== 'none');
  }

  /** 還有完成的桿子在等最後一顆環落定 */
  get unfinished(): boolean {
    return this.pegs.some((p) => p.done && p.doneT === 0);
  }

  get empty(): boolean {
    return this.rings.length === 0;
  }

  /** 螢幕座標 → 最近的桿；點在桿外上下太遠則回傳 -1。 */
  pick(clientX: number, clientY: number): number {
    const v = new THREE.Vector3();
    const w = window.innerWidth;
    const h = window.innerHeight;
    let best = -1;
    let bestD = Infinity;
    this.pegs.forEach((p, i) => {
      v.set(p.x, this.top * 0.5, p.z).project(this.camera);
      const sx = (v.x * 0.5 + 0.5) * w;
      v.set(p.x + GAP * 0.5, this.top * 0.5, p.z).project(this.camera);
      const half = Math.max(22, Math.abs((v.x * 0.5 + 0.5) * w - sx));
      v.set(p.x, this.top + 0.9, p.z).project(this.camera);
      const yTop = (0.5 - v.y * 0.5) * h;
      v.set(p.x, 0, p.z + 0.6).project(this.camera);
      const yBottom = (0.5 - v.y * 0.5) * h;
      const d = Math.abs(clientX - sx);
      if (d <= half && d < bestD && clientY > yTop - 30 && clientY < yBottom + 26) {
        best = i;
        bestD = d;
      }
    });
    return best;
  }

  private resize(): void {
    const w = this.host.clientWidth || window.innerWidth;
    const h = this.host.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fitCamera();
  }

  setTrophy(index: number): void {
    this.trophy = index;
    this.goldMat.color.setHex(TROPHIES[index].color);
    this.goldMat.metalness = TROPHIES[index].metal;
    this.goldMat.flatShading = TROPHIES[index].id === 'gem';
    this.goldMat.needsUpdate = true;
    for (const p of this.pegs) {
      p.knob.geometry.dispose();
      p.knob.geometry = TROPHIES[index].build();
    }
  }

  setMarks(on: boolean): void {
    this.ringRenderer.showMarks = on;
  }

  setSafeArea(top: number, bottom: number, right: number): void {
    if (top === this.safeTop && bottom === this.safeBottom && right === this.safeRight) return;
    this.safeTop = top;
    this.safeBottom = bottom;
    this.safeRight = right;
    this.fitCamera();
  }

  /** 找出剛好能把整排桿子框進安全區的最近距離（橫式、直式都適用）。 */
  fitCamera(): void {
    if (this.pegs.length === 0) return;
    const w = this.host.clientWidth || window.innerWidth;
    const h = this.host.clientHeight || window.innerHeight;
    // 右側有面板時整個畫面往左讓半個面板寬
    if (this.safeRight > 0) this.camera.setViewOffset(w, h, this.safeRight / 2, 0, w, h);
    else this.camera.clearViewOffset();
    const half = ((this.pegs.length - 1) * GAP) / 2 + 0.72;
    const yMax = 1 - (2 * this.safeTop) / h;
    const yMin = -1 + (2 * this.safeBottom) / h;
    const cam = this.camera.clone();
    cam.clearViewOffset();
    const v = new THREE.Vector3();
    const elevation = 0.29;
    let lo = 5;
    let hi = 60;
    let targetY = this.top * 0.45;
    for (let i = 0; i < 26; i++) {
      const d = (lo + hi) / 2;
      const place = (): void => {
        cam.position.set(0, targetY + Math.sin(elevation) * d, Math.cos(elevation) * d);
        cam.lookAt(0, targetY, 0);
        cam.updateMatrixWorld();
      };
      let topY = 0;
      let botY = 0;
      let sideX = 0;
      for (let k = 0; k < 6; k++) {
        place();
        topY = v.set(0, this.top + 1.05, 0).project(cam).y;
        botY = v.set(0, 0, 2.2).project(cam).y;
        sideX = v.set(half, this.top * 0.6, 0.5).project(cam).x;
        targetY += ((topY + botY) / 2 - (yMax + yMin) / 2) * d * 0.24;
      }
      if (topY <= yMax && botY >= yMin && sideX <= 0.985 - this.safeRight / w) hi = d;
      else lo = d;
    }
    this.targetGoal.set(0, targetY, 0);
    this.camGoal.set(0, targetY + Math.sin(elevation) * hi, Math.cos(elevation) * hi);
  }

  /** 開場直接就定位，不做遠距離滑入 */
  snapCamera(): void {
    this.camPos.copy(this.camGoal).multiplyScalar(1.12);
    this.camTarget.copy(this.targetGoal);
  }

  private spawnPile(dt: number): void {
    if (this.pilePending <= 0) return;
    this.pileSpawnAt -= dt;
    while (this.pileSpawnAt <= 0 && this.pilePending > 0) {
      this.pileSpawnAt += 0.022;
      this.pilePending--;
      const paints = PALETTES[Math.floor(Math.random() * PALETTES.length)].paints;
      const ring = this.paintRing(
        paints[Math.floor(Math.random() * paints.length)],
        Math.floor(Math.random() * SHAPES.length)
      );
      ring.pos.set((Math.random() - 0.5) * 2 * (this.pileHalf - 0.8), 3 + Math.random() * 3, 2.8 + Math.random() * (this.pileFront - 3.6));
      ring.quat.setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 6, Math.random() * 3));
      this.pile.add(ring, new THREE.Vector3((Math.random() - 0.5) * 2, -2, (Math.random() - 0.5) * 2));
    }
  }

  private updateRing(r: PlayRing, dt: number, tilt: THREE.Euler): void {
    const peg = this.pegs[r.peg];
    const x = peg.group.position.x;
    const z = peg.group.position.z;
    const restY = STACK_Y + (r.slot + 0.5) * RING_HEIGHT;
    let rz = 0;

    const land = (v: number): void => {
      r.phase = 'none';
      r.squashV = 5 + v * 4;
      r.lift = 0;
      peg.shake = Math.max(peg.shake, 0.25);
      this.events.onLand(r.slot / this.capacity, v);
    };

    if (r.phase !== 'none' && r.delay > 0) {
      r.delay -= dt;
      r.pos.copy(r.from);
      if (r.phase === 'drop') r.pos.set(x, r.from.y, z);
    } else if (r.phase === 'drop') {
      r.dropV += 34 * dt;
      const y = r.pos.y - r.dropV * dt;
      r.angle += r.spin * dt;
      r.pos.set(x, Math.max(restY, y), z);
      if (y <= restY) land(0.55);
    } else if (r.phase === 'hop') {
      // 三段：沿桿上升 → 橫移（帶弧度與傾斜）→ 沿目標桿落下
      const up = 0.07 + Math.max(0, r.hoverY - r.from.y) * 0.055;
      const across = 0.12 + Math.abs(x - r.from.x) * 0.03;
      const down = 0.07 + Math.sqrt(Math.max(0.1, r.hoverY - restY)) * 0.105;
      r.t += dt;
      r.angle += r.spin * dt;
      if (r.t < up) {
        const k = smooth(r.t / up);
        r.pos.set(r.from.x, r.from.y + (r.hoverY - r.from.y) * k, r.from.z);
      } else if (r.t < up + across) {
        const k = (r.t - up) / across;
        const e = smooth(k);
        r.pos.set(
          r.from.x + (x - r.from.x) * e,
          r.hoverY + Math.sin(k * Math.PI) * 0.34,
          r.from.z + (z - r.from.z) * e
        );
        rz = -Math.sin(k * Math.PI) * 0.4 * Math.sign(x - r.from.x);
      } else {
        const k = Math.min(1, (r.t - up - across) / down);
        r.pos.set(x, r.hoverY + (restY - r.hoverY) * k * k, z);
        if (k >= 1) land(1);
      }
    } else if (r.phase === 'leave') {
      r.t += dt;
      const k = Math.min(1, r.t / 0.42);
      r.pos.set(r.from.x, r.from.y + (this.top + 0.4 - r.from.y) * k * k, r.from.z);
      r.angle += dt * 8 * k;
    } else {
      const run = this.onPegCount(r.peg);
      const isLifted = r.peg === this.selected && r.slot >= run - this.selectedCount;
      const goal = isLifted ? 0.42 + (r.slot - (run - this.selectedCount)) * 0.055 : 0;
      r.lift = damp(r.lift, goal, 18, dt);
      const bob = isLifted ? Math.sin(this.time * 5 + r.slot * 0.4) * 0.025 : 0;
      r.pos.set(x, restY + r.lift + bob, z);
      if (isLifted) r.angle += dt * 0.9;
      // 完成的整根由下往上亮起一道光
      const wave = peg.doneT > 0 ? Math.exp(-(((peg.doneT * 9 - r.slot) / 1.3) ** 2)) : 0;
      const party = this.celebrate > 0 ? 0.16 + 0.16 * Math.sin(this.time * 7 - r.slot * 0.7 + r.peg) : 0;
      r.glow = damp(r.glow, Math.max(isLifted ? 0.24 : 0, wave * 0.9, party), 16, dt);
      if (wave > 0.05 || this.celebrate > 0) r.angle += dt * 5 * Math.max(wave, 0.35);
    }
    if (r.phase !== 'none') r.glow = damp(r.glow, r.phase === 'hop' ? 0.12 : 0, 10, dt);

    // 落地的擠壓回彈
    r.squashV += (-r.squash * 900 - r.squashV * 22) * dt;
    r.squash = THREE.MathUtils.clamp(r.squash + r.squashV * dt, -0.08, 0.14);
    r.veil = damp(r.veil, r.hidden ? 1 : 0, 9, dt);
    const sway = peg.shake * Math.sin(this.time * 55) * 0.02;
    r.pos.x += sway * (r.pos.y / this.top);
    tilt.set(0, r.angle, rz, 'ZXY');
    r.quat.setFromEuler(tilt);
  }

  private counts: number[] = [];
  private onPegCount(peg: number): number {
    return this.counts[peg] ?? 0;
  }

  private updatePeg(p: PegView, i: number, dt: number): void {
    [p.x, p.z] = this.pegSpot(i, this.pegs.length);
    const g = p.group.position;
    if (p.grow === 0) g.set(p.x, 0, p.z);
    p.grow = Math.min(1, p.grow + dt * 2.6);
    g.x = damp(g.x, p.x, 9, dt);
    g.z = damp(g.z, p.z, 9, dt);
    const k = 1 - (1 - p.grow) ** 3;
    p.rod.scale.y = Math.max(0.01, k);
    p.shake = damp(p.shake, 0, 9, dt);
    p.rod.rotation.z = Math.sin(this.time * 55) * 0.012 * p.shake;

    // 提示目標：號碼牌跳動
    p.marker = damp(p.marker, i === this.hintTo ? 1 : 0, 10, dt);
    p.plate.scale.setScalar(1 + p.marker * (0.55 + 0.25 * Math.sin(this.time * 9)));

    if (p.done && p.doneT === 0) {
      const settled = this.rings.every((r) => r.peg !== i || r.phase === 'none');
      if (settled) {
        p.doneT = 0.001;
        this.doneCount++;
        this.kick = 1;
        this.events.onPegDone(this.doneCount - 1);
        const ring = this.rings.find((r) => r.peg === i);
        const at = new THREE.Vector3(g.x, this.top, g.z);
        for (let y = STACK_Y; y < this.top; y += 0.6) this.fx.burst(at.setY(y), ring!.color, 8, 0.9);
      }
    }
    if (p.doneT > 0) {
      p.doneT += dt;
      p.knobT = Math.min(1, p.knobT + dt * 2.4);
    }
    p.knob.visible = p.knobT > 0;
    p.knob.rotation.y = Math.sin(this.time * 1.4 + i) * 0.5;
    if (p.knob.visible) {
      // 金色桿帽落下並彈一下
      const t = p.knobT;
      const drop = t < 0.6 ? 1 - (t / 0.6) ** 2 : 0.09 * Math.sin(((t - 0.6) / 0.4) * Math.PI);
      p.knob.position.set(0, this.top + 0.08 + drop * 1.6, 0);
    }
  }

  update(rawDt: number): void {
    if (this.finaleT > 0) this.finaleT -= rawDt;
    const slow = this.finaleT > 0;
    const dt = rawDt * this.speed * (slow ? 0.42 : 1);
    this.time += dt;
    if (this.theme) this.applyMood(MOODS[this.theme.mood], 1 - Math.exp(-2.4 * rawDt));
    this.spawnPile(rawDt);

    this.counts = this.pegs.map(() => 0);
    for (const r of this.rings) if (r.phase !== 'leave') this.counts[r.peg]++;
    this.pegs.forEach((p, i) => this.updatePeg(p, i, dt));
    if (this.plank) {
      this.plankWidth = damp(this.plankWidth, this.pegs.length * GAP + 0.3, 9, dt);
      this.plank.scale.x = this.plankWidth;
    }
    const tilt = new THREE.Euler();
    // 切小步，避免低幀率時彈簧發散
    const steps = Math.ceil(dt / 0.017);
    for (let s = 0; s < steps; s++) for (const r of this.rings) this.updateRing(r, dt / steps, tilt);
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      if (r.phase !== 'leave' || r.t < 0.42) continue;
      this.rings.splice(i, 1);
      r.glow = 0;
      r.veil = 0;
      r.mark = -1;
      r.squash = 0;
      this.pile.add(r, new THREE.Vector3((Math.random() - 0.5) * 4, 1.5 + Math.random() * 1.5, 3.5 + Math.random() * 4.5));
    }
    this.pile.update(Math.min(rawDt * Math.min(this.speed, 1.5), 0.07));
    this.fx.update(dt);

    const portrait = this.camera.aspect < 1;
    const sway = this.celebrate > 0 ? Math.sin(this.time * 0.7) * 0.9 : 0;
    const zoom = slow ? 0.86 : this.celebrate > 0 ? 1.03 : 1;
    const focus = slow ? (this.pegs[this.finalePeg]?.group.position.x ?? 0) * 0.8 : 0;
    const px = (portrait ? 0 : this.pointer.x * 0.9) + Math.sin(this.time * 0.23) * 0.25 + sway + focus;
    this.camPos.x = damp(this.camPos.x, this.camGoal.x + px, slow ? 6 : 2.6, rawDt);
    this.camPos.y = damp(this.camPos.y, this.camGoal.y * zoom - (portrait ? 0 : this.pointer.y * 0.4), 2.6, rawDt);
    this.camPos.z = damp(this.camPos.z, this.camGoal.z * zoom, 2.6, rawDt);
    this.camTarget.x = damp(this.camTarget.x, focus, slow ? 6 : 3, rawDt);
    this.camTarget.y = damp(this.camTarget.y, this.targetGoal.y, 3, rawDt);
    this.kick = damp(this.kick, 0, 7, rawDt);
    this.camera.position.copy(this.camPos);
    this.camera.position.y += Math.sin(this.time * 60) * 0.05 * this.kick;
    this.arrowK = damp(this.arrowK, this.arrowPeg >= 0 ? 1 : 0, 12, rawDt);
    const aim = this.pegs[this.arrowPeg];
    if (aim) {
      const lifted = this.arrowPeg === this.selected ? 0.5 : 0;
      this.arrow.position.set(
        aim.group.position.x,
        this.top + 0.55 + lifted + Math.abs(Math.sin(this.time * 4.5)) * 0.3,
        aim.group.position.z
      );
    }
    this.arrow.rotation.y += rawDt * 3;
    this.arrow.scale.setScalar(Math.max(0.001, this.arrowK));
    this.arrow.visible = this.arrowK > 0.02;
    this.camera.lookAt(this.camTarget);
    this.ringRenderer.sync([this.rings, this.pile.rings]);
  }

  render(): void {
    if (this.lazyShadow) this.renderer.shadowMap.needsUpdate = this.frame++ % 3 === 0;
    this.renderer.render(this.scene, this.camera);
  }

  /** 掉幀就降解析度，順了再慢慢升回來。 */
  tuneQuality(frameSec: number): void {
    if (frameSec > 0.25) return;
    if (frameSec > 0.026) {
      this.slow++;
      this.fast = 0;
    } else {
      this.slow = Math.max(0, this.slow - 1);
      this.fast++;
    }
    let next = this.ratio;
    // 解析度已降到底還是慢：再省陰影
    if (this.slow > 45 && this.ratio <= 0.76 && !this.lazyShadow) {
      this.lazyShadow = true;
      this.renderer.shadowMap.autoUpdate = false;
      this.slow = 0;
      return;
    }
    if (this.slow > 45) next = Math.max(0.75, this.ratio * 0.85);
    else if (this.fast > 900) next = Math.min(this.maxRatio, this.ratio * 1.1);
    if (next !== this.ratio) {
      this.ratio = next;
      this.slow = this.fast = 0;
      this.renderer.setPixelRatio(next);
    }
  }
}
