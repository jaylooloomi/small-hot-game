import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RealisticAssetLoader } from '../skins/cat/assetLoader';
import { CatActor, HandActor } from './actors';
import type { CoinKind } from './choreography';
import { HOUSE_THEMES, HouseDesign } from './designs';
import { buildHouse, HouseParts } from './house';
import { COIN_H, COIN_R, DECK_Y, PILE_CAPACITY } from './layout';
import type { CatBankSimulation } from './simulation';

const COIN_TINT: Record<CoinKind, number> = { silver: 0xc9ccd2, gold: 0xe2b04a, copper: 0xc27a4c };

function coinRelief(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#777';
  c.fillRect(0, 0, 256, 256);
  c.strokeStyle = '#fff';
  c.lineWidth = 14;
  c.beginPath();
  c.arc(128, 128, 118, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#eee';
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    c.beginPath();
    c.arc(128 + Math.cos(a) * 101, 128 + Math.sin(a) * 101, 3, 0, Math.PI * 2);
    c.fill();
  }
  // 貓掌浮雕
  c.beginPath();
  c.ellipse(128, 152, 38, 30, 0, 0, Math.PI * 2);
  c.fill();
  for (const [x, y] of [[80, 118], [108, 88], [148, 88], [176, 118]]) {
    c.beginPath();
    c.ellipse(x, y, 14, 19, 0, 0, Math.PI * 2);
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 8;
  return t;
}

export class CatBankScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  private loader = new RealisticAssetLoader();
  private house: HouseParts;
  private cat: CatActor | null = null;
  private hand: HandActor | null = null;
  private pile: THREE.InstancedMesh;
  private held: THREE.Mesh[] = [];
  private coinMats: Record<CoinKind, THREE.Material[]>;
  private time = 0;
  private lastSign = 0;
  private pawSide: -1 | 1 = 1;
  private camBase = new THREE.Vector3();
  private camTarget = new THREE.Vector3();
  private readonly dummy = new THREE.Object3D();

  private readonly backdrop = new THREE.MeshStandardMaterial({ color: 0xe9c988, roughness: 1 });

  constructor(private stage: HTMLElement, design: HouseDesign) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    stage.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();
    this.scene.background = new THREE.Color(0xe6c98f);

    this.buildRoom();
    this.house = buildHouse(design);
    this.tintRoom(design);
    this.scene.add(this.house.root);

    const geo = new THREE.CylinderGeometry(COIN_R, COIN_R, COIN_H, 44);
    const relief = coinRelief();
    const mats = (color: number): THREE.Material[] => {
      const edge = new THREE.MeshStandardMaterial({ color, metalness: 0.92, roughness: 0.38 });
      const face = new THREE.MeshStandardMaterial({ color, metalness: 0.92, roughness: 0.34, bumpMap: relief, bumpScale: 2.2 });
      return [edge, face, face];
    };
    this.coinMats = { silver: mats(COIN_TINT.silver), gold: mats(COIN_TINT.gold), copper: mats(COIN_TINT.copper) };
    this.pile = new THREE.InstancedMesh(geo, mats(0xffffff), PILE_CAPACITY);
    this.pile.castShadow = this.pile.receiveShadow = true;
    this.pile.frustumCulled = false;
    this.scene.add(this.pile);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(geo, this.coinMats.silver);
      m.castShadow = m.receiveShadow = true;
      m.visible = false;
      this.scene.add(m);
      this.held.push(m);
    }
    this.resize();
  }

  private buildRoom(): void {
    const table = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 24),
      new THREE.MeshStandardMaterial({ color: 0xd9d7de, roughness: 0.95 })
    );
    table.rotation.x = -Math.PI / 2;
    table.position.z = 4;
    table.receiveShadow = true;
    this.scene.add(table);
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(50, 24),
      this.backdrop
    );
    wall.position.set(0, 11, -6);
    this.scene.add(wall);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cdb8, 0.2));
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
    sun.position.set(-4.2, 9, 7);
    sun.target.position.set(0, 1, 0.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow.camera;
    s.left = -7;
    s.right = 7;
    s.top = 6;
    s.bottom = -6;
    s.near = 2;
    s.far = 22;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 5;
    this.scene.add(sun, sun.target);
  }

  private tintRoom(design: HouseDesign): void {
    const color = HOUSE_THEMES[design.theme].backdrop;
    this.backdrop.color.setHex(color);
    (this.scene.background as THREE.Color).setHex(color);
  }

  /** 換一棟房子；演出不中斷，貓、手、硬幣都留在原位。 */
  setHouse(design: HouseDesign): void {
    const old = this.house;
    this.house = buildHouse(design);
    this.house.drawSign(this.lastSign);
    if (this.cat) this.house.root.add(this.cat.root);
    this.scene.add(this.house.root);
    this.scene.remove(old.root);
    old.dispose();
    this.tintRoom(design);
  }

  async load(): Promise<void> {
    await this.loader.init();
    const [cat, woman] = await Promise.all([
      this.loader.loadGLB('/assets/models/cat_shorthair_opt.glb'),
      this.loader.loadGLB('/assets/models/owner_woman.glb'),
    ]);
    this.cat = new CatActor(cat.scene);
    this.hand = new HandActor(woman.scene);
    this.house.root.add(this.cat.root);
    this.scene.add(this.hand.root);
    await document.fonts?.load('900 122px "Zen Maru Gothic"', '餵貓 ×0').catch(() => undefined);
    this.house.drawSign(this.lastSign);
  }

  resize(): void {
    const w = this.stage.clientWidth || window.innerWidth;
    const h = this.stage.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // 直式聚焦投幣台與錢堆，橫式看得到整棟屋子
    const portrait = THREE.MathUtils.clamp((1.35 - w / h) / 0.8, 0, 1);
    this.camTarget.set(THREE.MathUtils.lerp(0.15, 0, portrait), THREE.MathUtils.lerp(1.55, 1.3, portrait), 0.6);
    const needW = THREE.MathUtils.lerp(7.0, 5.8, portrait);
    const needH = THREE.MathUtils.lerp(6.1, 6.3, portrait);
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const dist = Math.max(needH / 2 / tan, needW / 2 / tan / this.camera.aspect);
    this.camBase.set(0.09, 0.5, 0.86).normalize().multiplyScalar(dist).add(this.camTarget);
    this.camera.updateProjectionMatrix();
  }

  update(sim: CatBankSimulation, dt: number): void {
    this.time += dt;
    const t = this.time;
    const p = sim.pose();
    if (sim.currentCycle) this.pawSide = sim.currentCycle.plan.pawSide;

    // 機芯運轉的微抖；卡幣時抖得更兇
    const amp = p.gear * 0.0035 + p.rattle * 0.014;
    const h = this.house;
    h.root.position.set(Math.sin(t * 71) * amp, Math.abs(Math.sin(t * 53)) * amp * 0.5, Math.cos(t * 63) * amp * 0.6);
    h.root.rotation.z = Math.sin(t * 47) * amp * 0.25;
    h.button.position.y = DECK_Y + 0.03 - p.button * 0.055;
    h.key.rotation.x += dt * p.gear * (p.rattle > 0.5 ? Math.sin(t * 24) * 5 : 3.2);

    // 卡住時門一直想關、一直夾到硬幣
    const clap = p.jam * p.rattle * Math.max(0, Math.sin(t * 11)) * 0.13;
    const open = Math.max(0, p.door - clap) * 1.92;
    h.doorL.rotation.y = -open;
    h.doorR.rotation.y = open;
    h.inner.intensity = 0.5 + p.door * 2;
    const blink = p.jam > 0.5 ? (Math.sin(t * 13) > 0 ? 3.2 : 0.25) : 1.1;
    h.lamp.emissive.setHex(p.jam > 0.5 ? 0xff2a1a : 0x46ff5a);
    h.lamp.emissiveIntensity = blink;

    this.cat?.update(p, this.pawSide, t);
    this.hand?.update(p, t);

    const coins = sim.coins();
    this.held.forEach((m, i) => {
      const c = coins[i];
      m.visible = !!c;
      if (!c) return;
      m.material = this.coinMats[c.kind];
      m.position.set(c.pose.x, c.pose.y, c.pose.z);
      if (p.jam > 0.5 && c.pose.z < 1) m.position.x += Math.sin(t * 60 + i * 2) * 0.004 * p.rattle;
      m.rotation.set(c.pose.rx, c.pose.ry, c.pose.rz, 'XZY');
    });

    this.pile.count = sim.pile.length;
    const color = new THREE.Color();
    sim.pile.forEach((c, i) => {
      const lift = sim.pileLift(i);
      this.dummy.position.set(c.x, c.y + lift, c.z);
      this.dummy.rotation.set(Math.min(1.4, lift) * Math.sin(i * 3 + lift), c.ry, Math.min(1.2, lift) * Math.cos(i * 5));
      this.dummy.updateMatrix();
      this.pile.setMatrixAt(i, this.dummy.matrix);
      this.pile.setColorAt(i, color.setHex(COIN_TINT[c.kind]));
    });
    this.pile.instanceMatrix.needsUpdate = true;
    if (this.pile.instanceColor) this.pile.instanceColor.needsUpdate = true;

    if (sim.stats.eaten !== this.lastSign) {
      this.lastSign = sim.stats.eaten;
      h.drawSign(this.lastSign);
    }

    // 手持拍攝感：極輕微的鏡頭漂移
    this.camera.position.copy(this.camBase);
    this.camera.position.x += Math.sin(t * 0.31) * 0.09;
    this.camera.position.y += Math.sin(t * 0.23) * 0.06;
    this.camera.lookAt(this.camTarget);
    this.renderer.render(this.scene, this.camera);
  }
}
