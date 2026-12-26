import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BUTTON_POS, BUBBLE_R, Device, buildDevice } from './device';
import { BUBBLE_COUNT, BUBBLE_POS, LevelSpec } from './levels';
import { PropSet, buildProps, clothTextures } from './props';
import { Mood as FaceMood } from './face';
import { HouseDesign, Look } from './houses';
import { Room, buildRoom } from './rooms';
import { LedPair, Mood, ShellDesign, ledFor, trapLedFor } from './shells';

const REST_Y = 0.72;
/** 機身下墊著斜架，微微朝玩家抬起，鏡頭才能壓低看到房間。 */
const BASE_TILT = 0.3;
const SWAP_S = 1.05;
const PARTICLES = 260;

interface MoodSpec { key: number; keyI: number; sky: number; ground: number; hemiI: number; env: number; bg: number; exposure: number; pos: [number, number, number] }
const MOODS: Record<Mood, MoodSpec> = {
  day: { key: 0xfff1dc, keyI: 1.45, sky: 0xffffff, ground: 0xb8a994, hemiI: 0.16, env: 0.27, bg: 0xb9b2a7, exposure: 0.92, pos: [-7, 11, 1] },
  sunset: { key: 0xff9c55, keyI: 2.0, sky: 0xffc79a, ground: 0x7a5a66, hemiI: 0.2, env: 0.17, bg: 0x9c7462, exposure: 0.95, pos: [-12, 7.5, -2] },
  night: { key: 0x8fa8ff, keyI: 0.55, sky: 0x7f93d8, ground: 0x2a2438, hemiI: 0.22, env: 0.1, bg: 0x141726, exposure: 1.05, pos: [7, 12, -2] },
};

/** 移軸模糊＋暗角：讓前後景糊掉，像手機近拍玩具。 */
const LENS_SHADER = {
  uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2() }, uRed: { value: 0 }, uHeat: { value: 0 }, uTop: { value: 0.72 }, uBottom: { value: 0.1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uRed; uniform float uHeat; uniform float uTop; uniform float uBottom;
void main() {
  float b = smoothstep(uTop, uTop + 0.28, vUv.y) + 0.6 * smoothstep(uBottom, uBottom - 0.18, vUv.y);
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  if (b > 0.01) {
    float w = 1.0;
    for (int i = 1; i < 20; i++) {
      float r = sqrt(float(i) / 20.0) * 2.6 * b, a = float(i) * 2.39996;
      c += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * r * uPx).rgb; w += 1.0;
    }
    c /= w;
  }
  vec2 q = vUv - 0.5;
  float v = smoothstep(0.35, 0.95, length(q) * 1.25);
  c *= 1.0 - 0.3 * v;
  c = mix(c, vec3(0.95, 0.08, 0.06), uRed * v * 0.85);
  // 狂熱：四周透出暖金光
  c += vec3(1.0, 0.55, 0.12) * uHeat * v * 0.75;
  gl_FragColor = vec4(c, 1.0);
}`,
};

interface Particle { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number }

export type Hit = { kind: 'bubble'; index: number } | { kind: 'button'; index: number } | null;

export class BubbleScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(46, 1, 0.5, 80);
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private lens = new ShaderPass(LENS_SHADER);
  private key = new THREE.DirectionalLight(0xffffff, 2);
  private hemi = new THREE.HemisphereLight(0xffffff, 0x999999, 0.5);
  private ledLight = new THREE.PointLight(0xff5522, 0, 14, 1.6);
  private table: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private rig = new THREE.Group();
  private device: Device | null = null;
  private props: PropSet | null = null;
  private design: ShellDesign | null = null;
  private roomMood: Mood | null = null;
  private house: HouseDesign | null = null;
  private room: Room | null = null;
  private pending: Look | null = null;
  private swapT = -1;
  private moving = false;
  private led: LedPair = ledFor(0x7cc62f, 0, false);
  private trapLed: LedPair = trapLedFor(this.led);

  private lit = new Float32Array(BUBBLE_COUNT);
  private litTarget = new Float32Array(BUBBLE_COUNT);
  private isTrap = Array<boolean>(BUBBLE_COUNT).fill(false);
  private flash = new Float32Array(BUBBLE_COUNT);
  private press = new Float32Array(BUBBLE_COUNT).fill(1);
  private pressV = new Float32Array(BUBBLE_COUNT);
  private hold = new Float32Array(BUBBLE_COUNT);
  private btnPress = [0, 0, 0];
  private pose = { yaw: 0, tilt: BASE_TILT };
  private poseNow = { yaw: 0, tilt: BASE_TILT };
  private kick = new THREE.Vector2();
  private shake = 0;
  private red = 0;
  private heat = 0;
  private heatTarget = 0;
  private danger = 0;
  private punch = 0;
  private rainbow = 0;
  /** 魔王現身程度 0..1 */
  private boss = 0;
  private bossOn = false;
  private time = 0;
  private camHome = new THREE.Vector3();
  private camNow = new THREE.Vector3();
  private lookAt = new THREE.Vector3(0, 0, -0.35);

  private parts: THREE.InstancedMesh;
  private pool: Particle[] = [];
  private cursor = 0;
  private shocks: { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; t: number }[] = [];
  private tmpM = new THREE.Matrix4();
  private tmpQ = new THREE.Quaternion();
  private tmpC = new THREE.Color();
  private tmpV = new THREE.Vector3();
  private raycaster = new THREE.Raycaster();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private frameAvg = 16;
  private frameCount = 0;
  private quality: number;
  private readonly lockQuality: boolean;

  constructor(host: HTMLElement, forceQuality: number | null) {
    this.lockQuality = forceQuality !== null;
    this.quality = forceQuality ?? 2;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    pmrem.dispose();

    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.03;
    Object.assign(this.key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
    this.scene.add(this.key, this.hemi, this.rig);

    this.table = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 11.4), new THREE.MeshStandardMaterial({ roughness: 0.92, bumpScale: 2.2 }));
    this.table.rotation.x = -Math.PI / 2;
    this.table.position.set(0, 0.03, 0.8);
    this.table.receiveShadow = true;
    this.scene.add(this.table);

    this.ledLight.position.set(0, 0, 2.4);
    this.rig.add(this.ledLight);

    this.parts = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: true }), PARTICLES);
    this.parts.frustumCulled = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < PARTICLES; i++) {
      this.pool.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 0 });
      this.parts.setMatrixAt(i, zero);
      this.parts.setColorAt(i, new THREE.Color(1, 1, 1));
    }
    this.scene.add(this.parts);
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.86, 1, 56),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      mesh.visible = false;
      this.rig.add(mesh);
      this.shocks.push({ mesh, t: 1 });
    }

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.38, 0.5, 1.12);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(this.lens);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** 抬起角度越大，機身中心就要越高，下緣才會剛好貼著桌面。 */
  private get restY(): number {
    return REST_Y + Math.sin(this.poseNow.tilt) * 2.75;
  }

  /** 搬家時的關門程度 0..1，給 DOM 的門片用。 */
  get door(): number {
    if (!this.moving || this.swapT < 0) return 0;
    return THREE.MathUtils.clamp(1.9 - Math.abs(this.swapT - 0.5) * 5, 0, 1);
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /** 換機：第一次直接放上桌，之後做翻轉、翻到側面的瞬間換殼。 */
  setLook(look: Look): void {
    if (!this.device) {
      this.install(look);
      return;
    }
    this.pending = look;
    this.swapT = 0;
    this.moving = look.house.id !== this.house?.id || look.house.colors !== this.house.colors;
  }

  setLevel(spec: LevelSpec): void {
    const target = this.pending?.shell ?? this.design;
    if (!target) return;
    this.led = ledFor(target.silicone, spec.ledRoll, target.multi);
    this.trapLed = trapLedFor(this.led);
    this.pose = { yaw: spec.yaw, tilt: spec.tilt + BASE_TILT };
    this.bossOn = spec.kind === 'boss';
    this.rainbow = spec.kind === 'boss' && !target.multi ? 1 : 0;
  }

  /** 倒數燈環；left < 0 表示不計時。danger 0..1 控制緊張感。 */
  setTimer(left: number, danger: number): void {
    this.danger = danger;
    const t = this.device?.timer;
    if (!t) return;
    t.uOn.value = left < 0 ? 0 : 1;
    t.uLeft.value = left;
    const pulse = danger > 0 ? 1.1 + 0.6 * Math.sin(this.time * 20) : 1;
    t.uTint.value.setHSL(THREE.MathUtils.clamp((left - 0.12) / 0.5, 0, 1) * 0.36, 1, 0.5).multiplyScalar(pulse);
  }

  /** 連擊熱度 0..1：燈更亮、鏡頭更近、邊緣泛金光。 */
  setHeat(h: number): void {
    this.heatTarget = h;
  }

  react(mood: FaceMood, seconds: number): void {
    this.device?.face.react(mood, seconds);
  }

  /** 魔王被打掉一格血。 */
  hitBoss(): void {
    this.react('shocked', 0.4);
    this.kick.y = 0.16;
    this.red = Math.max(this.red, 0.4);
    if (!this.calm) this.shake = 0.3;
    this.burst(0, 0, new THREE.Color(0xff3b30), 26, 1.7);
  }

  /** 打倒魔王：收角、燈光恢復。 */
  endBoss(): void {
    this.bossOn = false;
  }

  /** 叫窗外的訪客出來湊熱鬧。 */
  summonVisitor(): void {
    this.room?.visitor.summon();
  }

  /** 鏡頭瞬間推近，給千鈞一髮用。 */
  zoomPunch(): void {
    if (!this.calm) this.punch = 1;
  }

  /** 重畫一次並取出畫面，給戰績圖用（WebGL 緩衝區只在同一個工作內有效）。 */
  snapshot(w: number, h: number): HTMLCanvasElement {
    this.lens.uniforms.uRed.value = 0;
    this.composer.render();
    const src = this.canvas;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const k = Math.max(w / src.width, h / src.height);
    c.getContext('2d')!.drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k);
    return c;
  }

  setBubble(i: number, lit: boolean, trap: boolean, need: number): void {
    this.litTarget[i] = lit ? 1 : 0;
    // 熄燈淡出期間保留原色，避免閃一下別的顏色
    if (!lit) return;
    this.isTrap[i] = trap;
    if (this.device) this.device.domes[i].u.uMark.value = trap ? 1 : need > 1 ? 2 : 0;
  }

  popBubble(i: number, power: number): void {
    this.pushDown(i);
    this.flash[i] = 0.55;
    this.device?.face.lookAt(...BUBBLE_POS[i]);
    const [x, y] = BUBBLE_POS[i];
    const c = this.bubbleColor(i, this.tmpC).clone();
    this.burst(x, y, c, 7 + Math.min(9, power * 2), 1);
    this.shock(x, y, c);
    if (!this.calm) this.shake = Math.min(0.16, this.shake + 0.035);
  }

  missBubble(i: number, trap: boolean): void {
    this.pushDown(i);
    this.red = Math.max(this.red, trap ? 1 : 0.45);
    if (!this.calm) this.shake = trap ? 0.4 : 0.16;
    if (trap) this.burst(BUBBLE_POS[i][0], BUBBLE_POS[i][1], new THREE.Color(this.trapLed.core), 20, 1.4);
  }

  celebrate(big: boolean): void {
    const c = new THREE.Color();
    for (let k = 0; k < (big ? 110 : 34); k++) {
      c.setHSL(Math.random(), 0.9, 0.58);
      this.burst((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 3.4, c, 1, big ? 1.9 : 1.35);
    }
    for (let i = 0; i < BUBBLE_COUNT; i++) this.flash[i] = 0.3;
  }

  failFlash(): void {
    this.red = 1;
    if (!this.calm) this.shake = 0.35;
  }

  pressButton(i: number): void {
    this.btnPress[i] = 1;
  }

  pick(clientX: number, clientY: number): Hit {
    if (!this.device || this.swapT >= 0) return null;
    const r = this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    this.rig.updateWorldMatrix(true, false);
    const ray = this.raycaster.ray.clone().applyMatrix4(this.rig.matrixWorld.clone().invert());
    // 打在泡泡腰部高度的平面上，再找最近的一顆：手指稍微偏掉也按得到
    const t = (0.68 - ray.origin.z) / ray.direction.z;
    if (t < 0) return null;
    const p = ray.at(t, this.tmpV);
    const near = (list: readonly (readonly [number, number])[], max: number): number => {
      let best = -1, bd = max;
      list.forEach(([x, y], i) => {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bd) { bd = d; best = i; }
      });
      return best;
    };
    const b = near(BUBBLE_POS, 0.66);
    if (b >= 0) return { kind: 'bubble', index: b };
    const s = near(BUTTON_POS, 0.42);
    return s >= 0 ? { kind: 'button', index: s } : null;
  }

  /** 泡泡在螢幕上的位置，給 DOM 飄字用。 */
  project(i: number): { x: number; y: number } {
    const [x, y] = BUBBLE_POS[i];
    const v = this.rig.localToWorld(this.tmpV.set(x, y, 1)).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }

  update(dt: number): void {
    this.time += dt;
    this.updateSwap(dt);
    const k = 1 - Math.exp(-dt * 7);
    this.poseNow.yaw += (this.pose.yaw - this.poseNow.yaw) * k;
    this.poseNow.tilt += (this.pose.tilt - this.poseNow.tilt) * k;
    this.kick.multiplyScalar(Math.exp(-dt * 13));
    if (this.swapT < 0) {
      this.rig.position.y = this.restY;
      this.rig.rotation.set(-Math.PI / 2 + this.poseNow.tilt + this.kick.y, this.kick.x, this.poseNow.yaw);
    }
    this.updateBubbles(dt);
    this.updateParticles(dt);

    this.shake *= Math.exp(-dt * 9);
    this.red *= Math.exp(-dt * 2.6);
    this.heat += (this.heatTarget - this.heat) * (1 - Math.exp(-dt * 4));
    this.punch *= Math.exp(-dt * 3.2);
    this.lens.uniforms.uHeat.value = this.heat * (0.8 + 0.2 * Math.sin(this.time * 9));
    this.lens.uniforms.uRed.value = Math.max(this.red, this.danger * (0.45 + 0.2 * Math.sin(this.time * 10)), this.boss * 0.22);
    this.updateBoss(dt);
    this.room?.visitor.update(dt);
    this.device?.face.update(dt, this.danger > 0 ? 'worried' : this.bossOn ? 'angry' : 'normal');
    const s = this.shake;
    const sway = this.calm ? 0 : 0.12;
    if (this.camNow.lengthSq() === 0) this.camNow.copy(this.camHome);
    this.camNow.lerp(this.camHome, k);
    this.camera.position.set(
      this.camNow.x + Math.sin(this.time * 0.37) * sway + (Math.random() - 0.5) * s,
      this.camNow.y + Math.sin(this.time * 0.29) * sway * 0.6 + (Math.random() - 0.5) * s,
      this.camNow.z);
    this.camera.lookAt(this.lookAt);
    // 用縮放而不是移動鏡頭，畫面中心和點擊判定都不會跑掉
    const zoom = 1 + this.heat * 0.035 + this.punch * 0.13;
    if (Math.abs(zoom - this.camera.zoom) > 0.0005) {
      this.camera.zoom = zoom;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateBoss(dt: number): void {
    // 換機途中先不現身，等新機台翻正面才長角
    const on = this.bossOn && this.swapT < 0 ? 1 : 0;
    this.boss += (on - this.boss) * (1 - Math.exp(-dt * 6));
    const b = this.boss < 0.01 ? 0 : this.boss;
    if (this.device) {
      this.device.horns.visible = b > 0;
      this.device.horns.scale.setScalar(b * (1 + 0.04 * Math.sin(this.time * 7)));
    }
    if (!this.design) return;
    const m = MOODS[this.design.mood];
    const dim = 1 - b * 0.5;
    this.key.intensity = m.keyI * dim;
    this.hemi.intensity = m.hemiI * dim;
    this.scene.environmentIntensity = m.env * dim;
  }

  render(dtMs: number): void {
    this.composer.render();
    if (this.lockQuality) return;
    // 自動降畫質：連續一段時間掉到 42fps 以下才降一級
    this.frameAvg += (Math.min(dtMs, 100) - this.frameAvg) * 0.04;
    if (++this.frameCount > 150 && this.frameAvg > 24 && this.quality > 0) {
      this.quality--;
      this.frameCount = 0;
      this.frameAvg = 16;
      this.resize();
    }
  }

  get stats(): string {
    return `q${this.quality} ${(1000 / this.frameAvg).toFixed(0)}fps`;
  }

  private resize(): void {
    const w = innerWidth, h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, [0.85, 1.25, 2][this.quality]);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.bloom.enabled = this.quality > 0;
    this.lens.uniforms.uPx.value.set(1 / w, 1 / h);

    // 機身固定占滿可視寬或高（取較小者），直式與橫式都看得到整台
    const aspect = w / h;
    this.camera.aspect = aspect;
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const dist = Math.max((this.design?.shape === 'pad' ? 4.8 : 4.15) / (tanV * aspect), 5.3 / tanV);
    const elev = THREE.MathUtils.degToRad(aspect < 0.8 ? 47 : 42);
    this.lookAt.set(0, aspect < 0.8 ? 1.2 : 1.5, -1.2);
    this.camHome.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist);
    this.lens.uniforms.uTop.value = aspect < 0.8 ? 0.74 : 0.82;
    this.lens.uniforms.uBottom.value = aspect < 0.8 ? 0.22 : 0.1;
    this.camera.updateProjectionMatrix();
  }

  private install({ shell: d, house }: Look): void {
    if (this.device) {
      this.rig.remove(this.device.group);
      this.device.dispose();
    }
    if (this.props) {
      this.scene.remove(this.props.group);
      this.props.dispose();
    }
    this.design = d;
    this.resize();
    this.device = buildDevice(d);
    this.rig.add(this.device.group);
    this.props = buildProps(d);
    this.scene.add(this.props.group);
    if (this.house?.id !== house.id || this.house.colors !== house.colors || this.roomMood !== d.mood) {
      if (this.room) {
        this.scene.remove(this.room.group);
        this.room.dispose();
      }
      this.house = house;
      this.roomMood = d.mood;
      this.room = buildRoom(house, d.mood, d.propSeed);
      this.scene.add(this.room.group);
    }

    const mat = this.table.material;
    mat.map?.dispose();
    mat.bumpMap?.dispose();
    const cloth = clothTextures(d.cloth);
    const fresh = mat.map === null;
    mat.map = cloth.map;
    mat.bumpMap = cloth.bump;
    if (fresh) mat.needsUpdate = true;

    const m = MOODS[d.mood];
    this.key.color.set(m.key);
    this.key.intensity = m.keyI;
    this.key.position.set(...m.pos);
    this.hemi.color.set(m.sky);
    this.hemi.groundColor.set(m.ground);
    this.hemi.intensity = m.hemiI;
    this.scene.environmentIntensity = m.env;
    this.scene.background = new THREE.Color(m.bg);
    this.scene.fog = new THREE.Fog(m.bg, 40, 90);
    this.renderer.toneMappingExposure = m.exposure;
  }

  private updateSwap(dt: number): void {
    if (this.swapT < 0) return;
    this.swapT += dt / SWAP_S;
    const t = Math.min(1, this.swapT);
    if (this.pending && t >= 0.5) {
      this.install(this.pending);
      this.pending = null;
    }
    // 前半翻到背面、後半由背面翻回正面；換殼發生在看不到泡泡的那一刻
    const e = t * t * (3 - 2 * t);
    this.rig.position.y = this.restY + Math.sin(t * Math.PI) * 3.4;
    this.rig.rotation.set(-Math.PI / 2 + this.poseNow.tilt, e * Math.PI * 2, this.poseNow.yaw);
    if (t >= 1) {
      this.swapT = -1;
      this.kick.y = 0.05;
      if (!this.calm) this.shake = 0.12;
    }
  }

  private bubbleColor(i: number, out: THREE.Color, rim = false): THREE.Color {
    if (this.isTrap[i]) return out.set(rim ? this.trapLed.rim : this.trapLed.core);
    if (this.rainbow) return out.setHSL((i / BUBBLE_COUNT + this.time * 0.25) % 1, 1, rim ? 0.45 : 0.55);
    return out.set(rim ? this.led.rim : this.led.core);
  }

  private pushDown(i: number): void {
    this.hold[i] = 0.07;
    this.pressV[i] = 0;
    const [x, y] = BUBBLE_POS[i];
    this.kick.x += x * 0.011;
    this.kick.y -= y * 0.014;
  }

  private updateBubbles(dt: number): void {
    const dev = this.device;
    if (!dev) return;
    const glow = dev.glow.uGlowCol.value;
    let total = 0;
    const avg = this.ledLight.color.setRGB(0, 0, 0);
    for (let i = 0; i < BUBBLE_COUNT; i++) {
      const { mesh, u } = dev.domes[i];
      const target = this.litTarget[i];
      this.lit[i] += (target - this.lit[i]) * (1 - Math.exp(-dt * (target ? 34 : 20)));
      this.flash[i] *= Math.exp(-dt * 14);
      // 按下：瞬間翻成凹面，放手後彈簧回彈
      if (this.hold[i] > 0) {
        this.hold[i] -= dt;
        this.press[i] += (-0.62 - this.press[i]) * (1 - Math.exp(-dt * 75));
      } else {
        const h = Math.min(dt, 0.033) / 2;
        for (let s = 0; s < 2; s++) {
          this.pressV[i] += ((1 - this.press[i]) * 620 - this.pressV[i] * 24) * h;
          this.press[i] += this.pressV[i] * h;
        }
      }
      const z = this.press[i];
      mesh.scale.z = Math.abs(z) < 0.05 ? 0.05 : z;

      const pulse = this.isTrap[i] ? 0.86 + 0.14 * Math.sin(this.time * 11) : 1;
      const lit = this.lit[i] * pulse;
      u.uLit.value = lit;
      u.uFlash.value = this.flash[i];
      this.bubbleColor(i, u.uCore.value);
      this.bubbleColor(i, u.uRim.value, true);
      glow[i].copy(u.uRim.value).multiplyScalar(lit);
      avg.add(glow[i]);
      total += lit;
    }
    for (let i = 0; i < BUBBLE_COUNT; i++) {
      const b = dev.domes[i].u.uBleed.value.setRGB(0, 0, 0);
      for (let j = 0; j < BUBBLE_COUNT; j++) {
        if (j === i) continue;
        const d2 = (BUBBLE_POS[i][0] - BUBBLE_POS[j][0]) ** 2 + (BUBBLE_POS[i][1] - BUBBLE_POS[j][1]) ** 2;
        b.add(this.tmpC.copy(glow[j]).multiplyScalar(0.1 / d2));
      }
    }
    if (total > 0.01) avg.multiplyScalar(1 / total);
    this.ledLight.intensity = total * (this.design?.mood === 'night' ? 1.6 : 0.5) * (1 + this.heat);

    dev.buttons.forEach((b, i) => {
      this.btnPress[i] *= Math.exp(-dt * 11);
      b.scale.z = 1 - this.btnPress[i] * 0.75;
    });
  }

  private burst(x: number, y: number, color: THREE.Color, n: number, power: number): void {
    const o = this.rig.localToWorld(new THREE.Vector3(x, y, 0.95));
    for (let k = 0; k < n; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % PARTICLES;
      const q = this.pool[i];
      const a = Math.random() * Math.PI * 2;
      const sp = (1.4 + Math.random() * 2.6) * power;
      q.p.copy(o);
      q.v.set(Math.cos(a) * sp, (3.4 + Math.random() * 3.6) * power, Math.sin(a) * sp);
      q.max = q.life = 0.5 + Math.random() * 0.55 * power;
      q.size = 0.035 + Math.random() * 0.06;
      this.parts.setColorAt(i, color);
    }
    this.parts.instanceColor!.needsUpdate = true;
  }

  private shock(x: number, y: number, color: THREE.Color): void {
    const s = this.shocks.reduce((a, b) => (b.t > a.t ? b : a));
    s.t = 0;
    s.mesh.visible = true;
    s.mesh.position.set(x, y, 0.66);
    s.mesh.material.color.copy(color);
  }

  private updateParticles(dt: number): void {
    this.pool.forEach((q, i) => {
      if (q.life <= 0) return;
      q.life -= dt;
      q.v.y -= 15 * dt;
      q.p.addScaledVector(q.v, dt);
      if (q.p.y < q.size) { q.p.y = q.size; q.v.y *= -0.42; q.v.x *= 0.7; q.v.z *= 0.7; }
      const s = q.size * Math.min(1, Math.max(0, q.life / q.max) * 2.2);
      this.tmpM.compose(q.p, this.tmpQ.identity(), this.tmpV.set(s, s, s));
      this.parts.setMatrixAt(i, this.tmpM);
    });
    this.parts.instanceMatrix.needsUpdate = true;
    for (const s of this.shocks) {
      if (s.t >= 1) continue;
      s.t = Math.min(1, s.t + dt * 3.4);
      s.mesh.scale.setScalar(BUBBLE_R * (1 + (1 - (1 - s.t) ** 3) * 1.25));
      s.mesh.material.opacity = (1 - s.t) * 0.9;
      s.mesh.visible = s.t < 1;
    }
  }
}
