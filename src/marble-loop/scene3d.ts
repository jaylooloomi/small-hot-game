import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SeededRng } from '../engine/prng';
import { carveRail, gearShape, lathe, linkShape, plate, roundedRect, turnBowl } from './geometry';
import { BALL_R, BOWLS, LIFTS, Lift, RAILS, RailId, SWITCH_POS, bowlHeight } from './layout';
import { MAX_BALLS, MarbleSimulation } from './simulation';
import { createWood, stampWood } from './wood';

export type CameraMode = 'orbit' | 'free' | 'follow';
type Grain = 'x' | 'y' | 'z';

const HOME = new THREE.Vector3(-7.6, 9.8, 13.2);
const LOOK = new THREE.Vector3(0.1, 1.95, 0.1);

export class MarbleScene {
  readonly canvas: HTMLCanvasElement;
  mode: CameraMode = 'orbit';
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 160);
  private readonly controls: OrbitControls;
  private readonly walnut = createWood({ dark: '#2a130a', light: '#87492a', rings: 6 });
  private readonly ebony = createWood({ dark: '#120906', light: '#38201a', rings: 9 });
  private readonly oak = createWood({ dark: '#6d3d18', light: '#c08646', rings: 9 });
  private readonly bench = createWood({ dark: '#3b2413', light: '#8a6443', rings: 3.5, contrast: 0.18, roughness: 0.72, clearcoat: 0 });
  private readonly shaving = createWood({ dark: '#b98a57', light: '#e7c493', rings: 5, roughness: 0.8, clearcoat: 0 });
  private readonly brass = new THREE.MeshStandardMaterial({ color: '#c39a4e', metalness: 1, roughness: 0.27 });
  private readonly steel = new THREE.MeshStandardMaterial({ color: '#dfe3e6', metalness: 1, roughness: 0.09 });
  private readonly statics = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private readonly balls: THREE.InstancedMesh;
  private readonly arms: THREE.Group[] = [];
  private readonly rods: THREE.Group[] = [];
  private readonly wheels: THREE.Group[] = [];
  private readonly gates: THREE.Mesh[] = [];
  private readonly gears: { mesh: THREE.Object3D; ratio: number; offset: number }[] = [];
  private paddle!: THREE.Group;
  private paddleAngle = -0.2;
  private followId = -1;
  private baseDistance = 1;
  private seed = 1;
  private pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  private frameAvg = 16;
  private readonly tmp = new THREE.Matrix4();
  private readonly v = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();

  constructor(private readonly host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;
    host.appendChild(this.canvas);

    this.camera.position.copy(HOME);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.copy(LOOK);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 60;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = 1.42;
    this.controls.autoRotateSpeed = 0.35;

    this.buildLights();
    this.buildBench();
    this.buildFrame();
    this.buildTracks();
    this.buildLifts();
    this.buildSwitch();
    this.buildGears();
    this.flushStatics();

    this.balls = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_R, 40, 24), this.steel, MAX_BALLS);
    this.balls.castShadow = true;
    this.balls.receiveShadow = true;
    this.balls.frustumCulled = false;
    this.scene.add(this.balls);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** 載入環境光。失敗時仍可用基本燈光運作。 */
  async loadEnvironment(url: string): Promise<void> {
    const hdr = await new RGBELoader().loadAsync(url);
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromEquirectangular(hdr).texture;
    this.scene.environmentIntensity = 0.75;
    this.scene.background = hdr;
    this.scene.backgroundBlurriness = 0.12;
    this.scene.backgroundIntensity = 0.5;
    pmrem.dispose();
  }

  setMode(mode: CameraMode): void {
    if (this.mode === 'follow' && mode !== 'follow') this.resetView();
    this.mode = mode;
    this.followId = -1;
  }

  /** 點擊畫面是否命中漏斗碗 */
  hitsFunnel(clientX: number, clientY: number): boolean {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const b = BOWLS.funnel;
    const y = bowlHeight(b, b.rMax);
    const hit = this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), this.v);
    return !!hit && Math.hypot(hit.x - b.x, hit.z - b.z) < b.rMax + 0.2;
  }

  render(sim: MarbleSimulation, dt: number): void {
    this.syncMachine(sim, dt);
    this.balls.count = sim.marbles.length;
    sim.marbles.forEach((m, i) => {
      this.balls.setMatrixAt(i, this.tmp.makeTranslation(m.pos.x, m.pos.y, m.pos.z));
    });
    this.balls.instanceMatrix.needsUpdate = true;
    this.updateCamera(sim, dt);
    this.adaptResolution(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private syncMachine(sim: MarbleSimulation, dt: number): void {
    LIFTS.forEach((lift, i) => {
      const arm = lift.armAngle(sim.motor);
      const crank = lift.crankAngle(sim.motor);
      const pin = lift.pinAngle(sim.motor);
      this.arms[i].rotation.z = arm;
      this.wheels[i].rotation.z = crank;
      const cx = Lift.PIN + lift.crank * Math.cos(crank);
      const cy = -Lift.ROD + lift.crank * Math.sin(crank);
      const px = Lift.PIN * Math.cos(pin);
      const py = Lift.PIN * Math.sin(pin);
      this.rods[i].position.set(cx, cy, this.rods[i].position.z);
      this.rods[i].rotation.z = Math.atan2(py - cy, px - cx);
      const open = lift.atBottom(sim.motor);
      const g = this.gates[i];
      const base = g.userData.y as number;
      g.position.y += ((open ? base - 0.45 : base) - g.position.y) * Math.min(1, dt * 16);
    });
    for (const g of this.gears) g.mesh.rotation.z = sim.motor * g.ratio + g.offset;
    const want = sim.route === 'funnel' ? -0.2 : -1.35;
    this.paddleAngle += (want - this.paddleAngle) * Math.min(1, dt * 9);
    this.paddle.rotation.y = this.paddleAngle;
  }

  private updateCamera(sim: MarbleSimulation, dt: number): void {
    this.controls.autoRotate = this.mode === 'orbit';
    if (this.mode === 'follow') {
      let m = sim.marbles.find((o) => o.id === this.followId);
      if (!m) {
        m = sim.marbles[0];
        this.followId = m.id;
      }
      const k = 1 - Math.exp(-dt * 3.2);
      this.v.set(m.pos.x, m.pos.y, m.pos.z).sub(this.controls.target).multiplyScalar(k);
      this.controls.target.add(this.v);
      this.camera.position.add(this.v);
      const want = 6.2 * this.baseDistance;
      const offset = this.camera.position.clone().sub(this.controls.target);
      const len = offset.length();
      if (len > want) {
        offset.setLength(len + (want - len) * (1 - Math.exp(-dt * 1.6)));
        this.camera.position.copy(this.controls.target).add(offset);
      }
    } else if (this.mode === 'orbit') {
      // 只在正面扇形內來回擺，機構永遠朝向觀眾
      const a = this.controls.getAzimuthalAngle();
      if (a > 0.75) this.controls.autoRotateSpeed = Math.abs(this.controls.autoRotateSpeed);
      if (a < -0.95) this.controls.autoRotateSpeed = -Math.abs(this.controls.autoRotateSpeed);
    }
    this.controls.update(dt);
  }

  private resetView(): void {
    this.controls.target.copy(LOOK);
    this.camera.position.copy(HOME).sub(LOOK).multiplyScalar(this.baseDistance).add(LOOK);
  }

  private resize(): void {
    const w = this.host.clientWidth || window.innerWidth;
    const h = this.host.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h);
    const next = Math.max(1, 1.25 / (w / h));
    if (next !== this.baseDistance) {
      this.baseDistance = next;
      if (this.mode !== 'follow') this.resetView();
    }
  }

  /** 低階顯卡自動降解析度，維持順暢 */
  private adaptResolution(dt: number): void {
    if (dt <= 0 || dt > 0.2) return;
    this.frameAvg += (dt * 1000 - this.frameAvg) * 0.02;
    if (this.frameAvg > 27 && this.pixelRatio > 0.8) {
      this.pixelRatio = Math.max(0.8, this.pixelRatio * 0.82);
      this.frameAvg = 18;
      this.renderer.setPixelRatio(this.pixelRatio);
    }
  }

  // ───────────── 建模 ─────────────

  private add(
    mat: THREE.Material, geo: THREE.BufferGeometry,
    place: { at?: readonly [number, number, number]; rot?: readonly [number, number, number]; grain?: Grain } = {}
  ): void {
    stampWood(geo, place.grain ?? 'x', this.seed++);
    if (place.rot) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...place.rot)));
    if (place.at) geo.translate(...place.at);
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const list = this.statics.get(mat);
    if (list) list.push(g);
    else this.statics.set(mat, [g]);
  }

  private flushStatics(): void {
    for (const [mat, list] of this.statics) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = mat !== this.bench;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      list.forEach((g) => g.dispose());
    }
    this.statics.clear();
  }

  private piece(mat: THREE.Material, geo: THREE.BufferGeometry, grain: Grain = 'x'): THREE.Mesh {
    const m = new THREE.Mesh(stampWood(geo, grain, this.seed++), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  private box(
    mat: THREE.Material, w: number, h: number, d: number, at: [number, number, number], grain: Grain = 'x'
  ): void {
    const g = plate(roundedRect(w, d, Math.min(0.08, w / 4, d / 4)), h, 0.025);
    g.rotateX(-Math.PI / 2);
    this.add(mat, g, { at, grain });
  }

  private buildLights(): void {
    this.scene.background = new THREE.Color('#2b211a');
    this.scene.add(new THREE.HemisphereLight('#fff1dc', '#3a2415', 0.55));
    const key = new THREE.DirectionalLight('#ffe2b8', 3.1);
    key.position.set(-7, 14, 8);
    key.target.position.set(0, 1.5, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -9;
    c.right = 9;
    c.top = 9;
    c.bottom = -9;
    c.near = 2;
    c.far = 32;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 5;
    this.scene.add(key, key.target);
    const rim = new THREE.DirectionalLight('#a9c8ff', 0.8);
    rim.position.set(9, 7, -8);
    this.scene.add(rim);
  }

  private buildBench(): void {
    const rng = new SeededRng(42);
    for (let i = 0; i < 9; i++) {
      this.box(this.bench, 34, 0.5, 2.44, [0, -0.55, -9.8 + i * 2.47]);
    }
    // 刨花
    for (let i = 0; i < 16; i++) {
      const turns = rng.range(1.1, 2.1);
      const r = rng.range(0.1, 0.2);
      const w = rng.range(0.12, 0.24);
      const pos: number[] = [];
      const idx: number[] = [];
      for (let k = 0; k <= 30; k++) {
        const a = (k / 30) * turns * Math.PI * 2;
        const rr = r * (0.55 + (0.6 * k) / 30);
        for (const e of [-1, 1]) pos.push(Math.cos(a) * rr, Math.sin(a) * rr + r, (e * w) / 2 + k * 0.006);
        if (k < 30) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const side = i % 2 ? 1 : -1;
      this.add(this.shaving, g, {
        rot: [0, rng.range(0, 6.28), 0],
        at: i < 10 ? [side * rng.range(6, 9), -0.29, rng.range(-4, 6)] : [rng.range(-6, 6), -0.29, rng.range(5.4, 8)],
      });
    }
    // 螺絲起子、黃銅砝碼
    const tool = -0.12;
    this.add(this.oak, lathe([[0, 0], [0.12, 0.02], [0.17, 0.25], [0.14, 0.7], [0.18, 1.1], [0.1, 1.4], [0, 1.42]]), {
      grain: 'y', rot: [0, 0.65, Math.PI / 2], at: [-7.2, tool, 4.4],
    });
    const blade = new THREE.CylinderGeometry(0.045, 0.045, 1.9, 16);
    blade.translate(0, 2.3, 0);
    this.add(this.steel, blade, { rot: [0, 0.65, Math.PI / 2], at: [-7.2, tool, 4.4] });
    this.add(
      this.brass,
      lathe([[0, 0], [0.46, 0], [0.5, 0.06], [0.46, 0.14], [0.2, 0.2], [0.13, 0.36], [0.15, 0.5], [0.33, 0.58], [0.35, 0.7], [0.28, 0.78], [0, 0.8]], 48),
      { at: [-7.0, -0.3, 0.9] }
    );
    for (const [x, z] of [[6.7, 3.4], [7.2, 4.1], [-6.2, 6.1]] as const) {
      const s = new THREE.SphereGeometry(BALL_R, 32, 20);
      this.add(this.steel, s, { at: [x, -0.3 + BALL_R, z] });
    }
  }

  private buildFrame(): void {
    // 兩層底座
    this.box(this.walnut, 11.3, 0.22, 9.5, [-0.12, -0.13, 0.15]);
    this.box(this.walnut, 10.9, 0.2, 9.1, [-0.12, 0.06, 0.15]);
    const label = document.createElement('canvas');
    label.width = 512;
    label.height = 96;
    const ctx = label.getContext('2d')!;
    ctx.fillStyle = '#c9a259';
    ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = '#4c3412';
    ctx.font = '600 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MARBLE  LOOP', 256, 50);
    for (const x of [26, 486]) {
      ctx.beginPath();
      ctx.arc(x, 48, 9, 0, 7);
      ctx.fill();
    }
    const map = new THREE.CanvasTexture(label);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const tag = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.27, 0.03),
      new THREE.MeshStandardMaterial({ map, metalness: 0.75, roughness: 0.35 })
    );
    tag.position.set(2.6, -0.02, 4.925);
    this.scene.add(tag);

    const post = (x: number, z: number, top: number, w = 0.5, d = 0.5) =>
      this.box(this.walnut, w, top - 0.1, d, [x, (top + 0.12) / 2, z], 'y');
    // 中段托盤與上段托盤
    post(-3.0, 1.75, 2.32, 0.75, 0.75);
    post(-3.05, -1.55, 3.85, 1.2, 0.8);
    post(-0.72, -3.4, 5.5, 0.4, 0.4);
    // 前槽與轉角
    for (const [id, s] of [['front', 1.6], ['front', 5.2], ['front', 7.9], ['feed', 0.35]] as const) {
      const p = RAILS[id as RailId].point(s);
      post(p.x, p.z, p.y - 0.38, 0.42, 0.42);
    }
    const mouth = RAILS.toFunnel.point(1.0);
    post(mouth.x, mouth.z, mouth.y - 0.38, 0.4, 0.4);

    // 漏斗碗三根車製柱與黃銅帽
    const f = BOWLS.funnel;
    const rimY = bowlHeight(f, f.rMax) - 0.05;
    for (const deg of [76, 130, -50]) {
      const a = (deg * Math.PI) / 180;
      const x = f.x + Math.cos(a) * 2.6;
      const z = f.z + Math.sin(a) * 2.6;
      this.add(
        this.walnut,
        lathe([
          [0, 0.1], [0.27, 0.1], [0.27, 0.2], [0.22, 0.26], [0.24, 0.34], [0.165, 0.44], [0.15, 2.4], [0.165, rimY - 0.75],
          [0.21, rimY - 0.62], [0.17, rimY - 0.54], [0.24, rimY - 0.36], [0.27, rimY - 0.25], [0.27, rimY + 0.1], [0.24, rimY + 0.14], [0, rimY + 0.14],
        ]),
        { grain: 'y', at: [x, 0, z] }
      );
      this.add(this.brass, lathe([[0, 0], [0.13, 0], [0.13, 0.05], [0.1, 0.07], [0.1, 0.18], [0.08, 0.2], [0, 0.2]], 24), {
        at: [x, rimY + 0.14, z],
      });
    }
  }

  private buildTracks(): void {
    const f = BOWLS.funnel;
    const d = BOWLS.dish;
    const cut: Partial<Record<RailId, [number, number]>> = {
      toFunnel: [0.84, RAILS.toFunnel.length - 0.85],
      toDish: [0.76, RAILS.toDish.length - 0.92],
    };
    for (const rail of Object.values(RAILS)) {
      const [a, b] = cut[rail.id] ?? [0, rail.length];
      const coil = rail.id === 'spiral' || rail.id === 'tower';
      this.add(this.walnut, carveRail(rail, a, b, coil ? 0.33 : 0.42));
    }
    const deg = Math.PI / 180;
    this.add(
      this.walnut,
      turnBowl(f, 0.34, 0.2, { from: -138 * deg, to: -88 * deg, top: RAILS.toFunnel.point(RAILS.toFunnel.length - 0.4).y - GROOVE_DROP })
    );
    this.add(
      this.walnut,
      turnBowl(d, 0.3, 0.18, { from: -68 * deg, to: -4 * deg, top: RAILS.toDish.point(RAILS.toDish.length - 0.35).y - GROOVE_DROP })
    );
    // 螺旋中柱與下方承盤
    this.add(this.ebony, new THREE.CylinderGeometry(0.2, 0.2, 1.96, 32), { grain: 'y', at: [f.x, 2.88, f.z] });
    this.add(this.ebony, new THREE.CylinderGeometry(0.2, 0.2, 3.48, 32), { grain: 'y', at: [d.x, 1.84, d.z] });
    this.add(
      this.walnut,
      lathe([[0.2, 2.1], [0.85, 1.9], [2.29, 1.0], [2.33, 0.92], [2.2, 0.82], [1.5, 0.7], [0.95, 0.55], [0.8, 0.36], [1.05, 0.22], [1.05, 0.1], [0, 0.1]], 96),
      { at: [f.x, 0, f.z] }
    );
    this.add(this.walnut, lathe([[0.2, 1.72], [0.3, 1.6], [0.26, 0.5], [0.5, 0.24], [0.5, 0.1], [0, 0.1]]), {
      grain: 'y', at: [d.x, 0, d.z],
    });
  }

  private buildLifts(): void {
    LIFTS.forEach((lift, i) => {
      const side = lift.side;
      const rig = new THREE.Group();
      const ex = new THREE.Vector3(lift.dir.x, 0, lift.dir.z);
      const up = new THREE.Vector3(0, 1, 0);
      rig.matrix.makeBasis(ex, up, new THREE.Vector3().crossVectors(ex, up)).setPosition(lift.pivot.x, lift.pivot.y, lift.pivot.z);
      rig.matrix.decompose(rig.position, rig.quaternion, rig.scale);
      this.scene.add(rig);

      const zArm = 0.74 * side;
      const arm = new THREE.Group();
      // 帶弧度的搖臂板
      const s = new THREE.Shape();
      const R = Lift.ARM;
      s.absarc(0, 0, 0.27, Math.PI * 0.5, Math.PI * 1.45, false);
      s.bezierCurveTo(R * 0.35, -0.34, R * 0.62, -0.5, R - 0.05, -0.42);
      s.absarc(R, -0.24, 0.19, -Math.PI / 2, Math.PI / 2, false);
      s.bezierCurveTo(R * 0.72, 0.0, R * 0.62, 0.34, 0, 0.27);
      s.holes.push(new THREE.Path().absarc(R * 0.24, -0.02, 0.1, 0, Math.PI * 2, true));
      const board = this.piece(this.walnut, plate(s, 0.2, 0.035));
      board.position.z = zArm;
      arm.add(board);
      // 杯子與伸進軌道平面的托座
      const cup = this.piece(
        this.walnut,
        new THREE.LatheGeometry(
          [[0, -0.36], [0.2, -0.36], [0.3, -0.26], [0.31, 0.0], [0.28, 0.03], [0.215, 0.02], [0.2, -0.06], [0.14, -0.14], [0, -0.185]].map(
            ([r, y]) => new THREE.Vector2(r, y)
          ),
          48
        )
      );
      cup.position.x = R;
      arm.add(cup);
      const reach = this.piece(this.walnut, new THREE.BoxGeometry(0.26, 0.2, 0.46), 'z');
      reach.position.set(R, -0.24, zArm * 0.58);
      arm.add(reach);
      // 連桿銷裝在搖臂上（隨四連桿角度修正）
      const pinAt = new THREE.Vector2(Math.cos(lift.pinOffset), Math.sin(lift.pinOffset)).multiplyScalar(Lift.PIN);
      const pin = this.piece(this.brass, pinGeometry(0.075, 0.62));
      pin.position.set(pinAt.x, pinAt.y, zArm + 0.12 * side);
      arm.add(pin);
      rig.add(arm);
      this.arms.push(arm);

      const axle = this.piece(this.brass, pinGeometry(0.09, 0.95));
      axle.position.z = zArm - 0.18 * side;
      rig.add(axle);

      const wheel = new THREE.Group();
      wheel.position.set(Lift.PIN, -Lift.ROD, 0.36 * side);
      const round = new THREE.Shape().absarc(0, 0, 0.62, 0, Math.PI * 2, false) as THREE.Shape;
      round.holes.push(new THREE.Path().absarc(-0.3, 0, 0.14, 0, Math.PI * 2, true));
      wheel.add(this.piece(this.ebony, plate(round, 0.2, 0.03)));
      const crankPin = this.piece(this.brass, pinGeometry(0.07, 0.86));
      crankPin.position.set(lift.crank, 0, 0.36 * side);
      wheel.add(crankPin);
      rig.add(wheel);
      this.wheels.push(wheel);

      const rod = new THREE.Group();
      rod.position.z = 0.98 * side;
      rod.add(this.piece(this.oak, plate(linkShape(Lift.ROD, 0.15, 0.13), 0.13, 0.025)));
      rig.add(rod);
      this.rods.push(rod);

      // 軸座：立柱在轉軸與曲柄後方
      const base = (localX: number, topLocal: number, z: number) => {
        const p = new THREE.Vector3(localX, 0, z).applyMatrix4(rig.matrix);
        const top = lift.pivot.y + topLocal;
        this.box(this.walnut, 0.36, top - 0.1, 0.36, [p.x, (top + 0.12) / 2, p.z], 'y');
      };
      base(0, 0.24, 0.34 * side);
      base(Lift.PIN, -Lift.ROD + 0.2, 0.05 * side);
      const shaft = this.piece(this.brass, pinGeometry(0.08, 0.5));
      shaft.position.set(Lift.PIN, -Lift.ROD, 0.3 * side);
      rig.add(shaft);

      // 杯子不在時擋住珠子的黃銅閘銷
      const feeder = RAILS[(['feed', 'mid', 'upper'] as const)[i]];
      const end = feeder.point(feeder.length);
      const t = feeder.tangent(feeder.length);
      const gate = this.piece(this.brass, new THREE.CylinderGeometry(0.035, 0.035, 0.5, 14));
      gate.position.set(end.x + t.x * (BALL_R + 0.04), end.y - 0.27, end.z + t.z * (BALL_R + 0.04));
      gate.userData.y = gate.position.y;
      this.scene.add(gate);
      this.gates.push(gate);
    });
  }

  private buildSwitch(): void {
    const floor = SWITCH_POS.y - 0.265;
    const table = lathe([[0, 0], [0.34, 0], [0.38, 0.05], [0.38, 0.16], [0.45, 0.16], [0.47, 0.12], [0.47, -0.3], [0.4, -0.34], [0, -0.34]], 96);
    // 只留背面弧牆，入口與兩個出口都要讓珠子通過
    const tp = table.getAttribute('position');
    for (let i = 0; i < tp.count; i++) {
      if (tp.getY(i) > 0 && tp.getZ(i) > -Math.abs(tp.getX(i)) * 1.05) tp.setY(i, 0);
    }
    table.computeVertexNormals();
    this.add(this.walnut, table, { at: [SWITCH_POS.x, floor, SWITCH_POS.z] });
    // 參考影片二的三角撥片：轉角在外側，兩個方向擋住不走的那一邊
    this.paddle = new THREE.Group();
    const tri = new THREE.Shape();
    tri.moveTo(-0.46, 0).lineTo(0.2, 0.17).lineTo(0.2, -0.17).closePath();
    const blade = this.piece(this.ebony, plate(tri, 0.14, 0.02));
    blade.rotation.x = -Math.PI / 2;
    this.paddle.add(blade);
    const knob = this.piece(this.brass, lathe([[0, 0], [0.09, 0], [0.09, 0.03], [0.07, 0.05], [0.07, 0.15], [0.05, 0.17], [0, 0.17]], 24));
    knob.position.y = 0.06;
    this.paddle.add(knob);
    this.paddle.position.set(SWITCH_POS.x + 0.42, floor + 0.44, SWITCH_POS.z + 0.42);
    this.scene.add(this.paddle);
    this.add(this.brass, new THREE.CylinderGeometry(0.04, 0.04, 0.5, 14), {
      at: [SWITCH_POS.x + 0.42, floor + 0.2, SWITCH_POS.z + 0.42],
    });
  }

  private buildGears(): void {
    const gear = (teeth: number, r: number, x: number, y: number, z: number, ratio: number, offset: number) => {
      const g = this.piece(this.ebony, plate(gearShape(teeth, r, 0.13), 0.18, 0.015));
      g.position.set(x, y, z);
      this.scene.add(g);
      const hub = this.piece(this.brass, pinGeometry(0.09, 0.5));
      hub.position.set(x, y, z);
      this.scene.add(hub);
      this.gears.push({ mesh: g, ratio, offset });
    };
    // 齒數比 24:12，中心距等於節圓半徑和，相位也對齊齒隙，所以真的咬合
    gear(24, 0.8, -2.95, 3.05, -0.85, -0.5, 0);
    gear(12, 0.4, -2.95 + 1.2 * Math.cos(-0.5), 3.05 + 1.2 * Math.sin(-0.5), -0.85, 1, 1.3798);
  }
}

const GROOVE_DROP = 0.26;

function pinGeometry(r: number, len: number): THREE.BufferGeometry {
  const g = lathe(
    [[0, -len / 2], [r * 0.8, -len / 2], [r, -len / 2 + 0.02], [r, len / 2 - 0.02], [r * 0.8, len / 2], [0, len / 2]], 20
  );
  g.rotateX(Math.PI / 2);
  return g;
}
