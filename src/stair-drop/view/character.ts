import * as THREE from 'three';
import { GeoBuilder, outlineMaterial } from './geo';

const SKIN = 0xffd9b0;
const SLIPPER_W = 0xf4f8ff;

/** 兩位主角：髮型、衣服、袋子與描邊都不同，不只靠顏色分辨 */
export interface Outfit {
  hair: number;
  shirt: number;
  shorts: number;
  slipper: number;
  bag: number;
  bagDark: number;
  tie: number;
  outline: number;
  /** 沖天炮一束，或左右兩顆包子頭 */
  buns: boolean;
}

export const OUTFITS: readonly [Outfit, Outfit] = [
  { hair: 0x2b2230, shirt: 0xfffaf0, shorts: 0xe8483f, slipper: 0x2f7fe0, bag: 0x58b8f0, bagDark: 0x2f86c8, tie: 0xff5d8f, outline: 0xfffdf4, buns: false },
  { hair: 0x7a3f1e, shirt: 0xffd23f, shorts: 0x2f8f6b, slipper: 0xe8483f, bag: 0xff8fb8, bagDark: 0xd65a8c, tie: 0x43d6a0, outline: 0xffe36b, buns: true },
];

export interface CharacterPose {
  grounded: boolean;
  vx: number;
  vy: number;
  facing: -1 | 1;
  time: number;
  invuln: number;
  /** 0–1，離頂端尖齒多近 */
  panic: number;
  over: boolean;
}

/**
 * 主角「阿急」：大頭、沖天炮、白背心、藍白拖，拎著比身體還大的一包垃圾。
 * 全部由基本形狀組成，動作用彈簧與相位計算，不需要動畫檔。
 */
export class Character {
  readonly root = new THREE.Group();
  private squash = new THREE.Group();
  private turn = new THREE.Group();
  private head = new THREE.Group();
  private sprout: THREE.Mesh;
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private bag = new THREE.Group();
  private eyesOpen: THREE.Group;
  private eyesHurt: THREE.Mesh;
  private mouth: THREE.Mesh;
  private outline: THREE.ShaderMaterial;
  private mat: THREE.MeshLambertMaterial;

  // 彈簧：壓扁量、垃圾袋擺角與膨脹
  private sq = 0;
  private sqV = 0;
  private bagA = 0;
  private bagV = 0;
  private bagS = 1;
  private bagSV = 0;
  private yaw = 0.5;
  private hurtT = 0;
  private cheerT = 0;
  private runPhase = 0;
  private spin = 0;

  constructor(private readonly fit: Outfit = OUTFITS[0]) {
    const { hair: HAIR, shirt: SHIRT, shorts: SHORTS, slipper: SLIPPER_B, bag: BAG, bagDark: BAG_DARK } = fit;
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x4a4040 });
    this.outline = outlineMaterial(fit.outline, 0.045);

    this.root.add(this.squash);
    this.squash.add(this.turn);
    this.root.scale.setScalar(1.22);

    // 身體
    this.part(
      this.turn,
      new GeoBuilder()
        .rbox(0.42, 0.36, 0.32, 0.13, SHIRT, [0, 0.42, 0])
        .rbox(0.44, 0.18, 0.34, 0.08, SHORTS, [0, 0.26, 0])
        .box(0.06, 0.03, 0.01, 0xf0c84a, [0, 0.35, 0.171])
    );

    // 頭
    this.head.position.set(0, 0.56, 0);
    this.turn.add(this.head);
    const hb = new GeoBuilder()
      .ball(0.34, SKIN, [0, 0.26, 0], [1.08, 0.94, 0.98], 0.08, 20)
      .ball(0.07, SKIN, [-0.37, 0.22, 0], [0.7, 1, 0.8])
      .ball(0.07, SKIN, [0.37, 0.22, 0], [0.7, 1, 0.8])
      .ball(0.055, 0xff8f86, [-0.2, 0.15, 0.275], [1.2, 0.7, 0.4])
      .ball(0.055, 0xff8f86, [0.2, 0.15, 0.275], [1.2, 0.7, 0.4]);
    // 西瓜皮頭髮：上半球加一排瀏海
    hb.add(new THREE.SphereGeometry(0.365, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.44), HAIR, [0, 0.27, -0.015], [-0.22, 0, 0], [1.09, 1, 1.02], 0.1);
    for (let i = 0; i < 5; i++) hb.ball(0.085, HAIR, [-0.2 + i * 0.1, 0.4 - Math.abs(i - 2) * 0.012, 0.265], [0.75, 1, 0.5], 0, 8);
    this.part(this.head, hb);

    // 沖天炮髮束（會晃）
    const tuft = new GeoBuilder();
    if (fit.buns) {
      for (const d of [-1, 1]) {
        tuft.ball(0.15, HAIR, [d * 0.3, 0.0, 0], [1, 1, 1], 0.1, 12);
        tuft.torus(0.11, 0.035, fit.tie, [d * 0.24, -0.07, 0], [Math.PI / 2, d * 0.6, 0]);
      }
    } else {
      tuft
        .ball(0.05, fit.tie, [0, 0.02, 0])
        .ball(0.075, HAIR, [-0.05, 0.13, 0], [0.7, 1.5, 0.7])
        .ball(0.075, HAIR, [0.05, 0.13, 0], [0.7, 1.5, 0.7]);
    }
    this.sprout = this.part(this.head, tuft);
    this.sprout.position.set(0, 0.62, -0.02);

    // 眼睛與嘴（不描邊）
    this.eyesOpen = new THREE.Group();
    const eye = new GeoBuilder()
      .ball(0.06, 0x241c28, [-0.13, 0, 0], [0.85, 1.25, 0.5], 0)
      .ball(0.06, 0x241c28, [0.13, 0, 0], [0.85, 1.25, 0.5], 0)
      .ball(0.02, 0xffffff, [-0.115, 0.03, 0.03], [1, 1, 0.5], 0)
      .ball(0.02, 0xffffff, [0.145, 0.03, 0.03], [1, 1, 0.5], 0)
      .build();
    this.eyesOpen.add(new THREE.Mesh(eye, new THREE.MeshBasicMaterial({ vertexColors: true })));
    this.eyesOpen.children[0].renderOrder = 7;
    this.eyesOpen.position.set(0, 0.25, 0.315);
    this.head.add(this.eyesOpen);

    const hurt = new GeoBuilder();
    for (const s of [-1, 1]) {
      hurt.box(0.13, 0.034, 0.02, 0x241c28, [s * 0.13, 0.028, 0], [0, 0, s * 0.5], 0);
      hurt.box(0.13, 0.034, 0.02, 0x241c28, [s * 0.13, -0.028, 0], [0, 0, -s * 0.5], 0);
    }
    this.eyesHurt = new THREE.Mesh(hurt.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.eyesHurt.position.set(0, 0.25, 0.345);
    this.eyesHurt.visible = false;
    this.eyesHurt.renderOrder = 7;
    this.head.add(this.eyesHurt);

    this.mouth = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x8c2a35 })
    );
    this.mouth.renderOrder = 7;
    this.mouth.position.set(0, 0.115, 0.32);
    this.mouth.scale.set(1, 0.4, 0.4);
    this.head.add(this.mouth);

    // 四肢
    const arm = () => new GeoBuilder().rbox(0.11, 0.28, 0.11, 0.05, SKIN, [0, -0.12, 0]).ball(0.07, SKIN, [0, -0.27, 0]);
    this.part(this.armL, arm());
    this.part(this.armR, arm());
    this.armL.position.set(-0.22, 0.55, -0.04);
    this.armR.position.set(0.24, 0.55, 0);
    const leg = () =>
      new GeoBuilder()
        .rbox(0.13, 0.2, 0.13, 0.05, SKIN, [0, -0.09, 0])
        .rbox(0.17, 0.055, 0.29, 0.025, SLIPPER_W, [0, -0.2, 0.04])
        .rbox(0.18, 0.05, 0.1, 0.025, SLIPPER_B, [0, -0.155, 0.08]);
    this.part(this.legL, leg());
    this.part(this.legR, leg());
    this.legL.position.set(-0.11, 0.23, 0);
    this.legR.position.set(0.11, 0.23, 0);
    this.turn.add(this.armL, this.armR, this.legL, this.legR);

    // 垃圾袋：原點在打結處
    this.part(
      this.bag,
      new GeoBuilder()
        .ball(0.33, BAG, [0, -0.36, 0], [1.04, 1, 0.9], 0.3, 14)
        .ball(0.2, BAG, [-0.18, -0.48, 0.05], [1, 0.9, 1], 0.3, 10)
        .ball(0.2, BAG, [0.19, -0.42, -0.02], [1, 1, 1], 0.3, 10)
        .cone(0.13, 0.22, BAG_DARK, [0, -0.06, 0])
        .ball(0.08, BAG, [-0.09, 0.05, 0], [1.2, 0.7, 0.5])
        .ball(0.08, BAG, [0.09, 0.05, 0], [1.2, 0.7, 0.5])
    );
    this.bag.position.set(-0.36, 0.62, -0.2);
    this.turn.add(this.bag);
  }

  private part(parent: THREE.Object3D, b: GeoBuilder): THREE.Mesh {
    const g = b.build();
    const m = new THREE.Mesh(g, this.mat);
    // 描邊先畫且不寫深度，之後整個身體蓋上去，只留下最外圈輪廓
    const o = new THREE.Mesh(g, this.outline);
    o.renderOrder = 5;
    m.renderOrder = 6;
    m.add(o);
    parent.add(m);
    return m;
  }

  land(impact: number): void {
    this.sqV -= 3 + impact * 0.95;
    this.bagSV -= 2 + impact * 0.7;
  }

  bounce(): void {
    this.sq = -0.35;
    this.sqV = 9;
    this.spin = 1;
  }

  hurt(): void {
    this.hurtT = 0.75;
    this.sqV += 5;
  }

  cheer(): void {
    this.cheerT = 0.5;
  }

  reset(): void {
    this.sq = this.sqV = this.bagA = this.bagV = this.bagSV = this.hurtT = this.cheerT = this.spin = 0;
    this.bagS = 1;
    this.root.visible = true;
    this.root.rotation.set(0, 0, 0);
  }

  update(dt: number, p: CharacterPose): void {
    const t = p.time;
    const speed = Math.abs(p.vx);
    const running = p.grounded && speed > 0.8;
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.cheerT = Math.max(0, this.cheerT - dt);

    // 壓扁彈簧
    const stretch = p.grounded ? 0 : THREE.MathUtils.clamp(Math.abs(p.vy) * 0.018, 0, 0.17);
    this.sqV += ((stretch - this.sq) * 330 - this.sqV * 21) * dt;
    this.sq = THREE.MathUtils.clamp(this.sq + this.sqV * dt, -0.46, 0.4);
    this.squash.scale.set(1 - this.sq * 0.62, 1 + this.sq, 1 - this.sq * 0.4);

    // 面向：保持 3/4 側臉，看得到表情
    const targetYaw = running || !p.grounded ? p.facing * 0.82 : p.facing * 0.42;
    this.yaw += (targetYaw - this.yaw) * Math.min(1, dt * 16);
    this.turn.rotation.y = this.yaw;
    this.turn.rotation.z = -THREE.MathUtils.clamp(p.vx * 0.028, -0.2, 0.2);
    this.spin = Math.max(0, this.spin - dt * 1.9);
    this.turn.rotation.x = 0;
    this.turn.position.y = 0;
    if (this.spin > 0) this.turn.rotation.y += this.spin * Math.PI * 2 * p.facing;

    // 腿與手
    if (running) {
      this.runPhase += dt * (7 + speed * 2.6);
      const s = Math.sin(this.runPhase);
      this.legL.rotation.x = s * 1.05;
      this.legR.rotation.x = -s * 1.05;
      this.armR.rotation.set(-s * 0.9, 0, 0.35);
      this.turn.position.y = Math.abs(Math.cos(this.runPhase)) * 0.055;
    } else if (p.grounded) {
      // 原地踏步：他一直很急
      this.runPhase += dt * 9;
      const s = Math.sin(this.runPhase);
      this.legL.rotation.x = Math.max(0, s) * 0.35;
      this.legR.rotation.x = Math.max(0, -s) * 0.35;
      this.armR.rotation.set(0, 0, 0.3 + Math.abs(s) * 0.12);
    } else {
      const k = Math.sin(t * 19) * 0.28;
      this.legL.rotation.x = 0.5 + k;
      this.legR.rotation.x = -0.45 - k;
      this.armR.rotation.set(0, 0, p.vy > 0 ? 2.2 + k : 0.6);
    }
    this.armL.rotation.set(p.grounded ? 0.5 : 0, 0, p.grounded ? -0.9 : -2.5);

    // 垃圾袋：落下時往上飄並鼓起，落地時甩回來壓扁
    const targetA = p.grounded ? -p.vx * 0.07 : THREE.MathUtils.clamp(p.vy * 0.31, -0.5, 2.75);
    this.bagV += ((targetA - this.bagA) * 90 - this.bagV * 11) * dt;
    this.bagA += this.bagV * dt;
    const puff = !p.grounded && p.vy > 3 ? 1.22 : 1;
    this.bagSV += ((puff - this.bagS) * 240 - this.bagSV * 15) * dt;
    this.bagS = THREE.MathUtils.clamp(this.bagS + this.bagSV * dt, 0.62, 1.4);
    this.bag.rotation.set(0, 0, -this.bagA);
    this.bag.scale.set(1 / Math.sqrt(this.bagS), this.bagS, 1 / Math.sqrt(this.bagS));
    this.bag.position.y = p.grounded ? 0.66 : 0.72 + THREE.MathUtils.clamp(p.vy, 0, 9) * 0.03;

    // 臉
    const hurting = this.hurtT > 0 || p.over;
    this.eyesHurt.visible = hurting;
    this.eyesOpen.visible = !hurting;
    const blink = t % 3.1 > 3.0 ? 0.12 : 1;
    this.eyesOpen.scale.y = blink * (p.panic > 0.5 ? 1.25 : 1);
    this.eyesOpen.position.y = 0.25 + (p.panic > 0.4 ? 0.05 : !p.grounded && p.vy > 0 ? -0.035 : 0);
    const open = hurting ? 1.5 : this.cheerT > 0 ? 1.3 : !p.grounded ? 1 : 0.45 + p.panic * 0.7;
    this.mouth.scale.set(hurting ? 1.3 : 1, open, 0.4);
    this.head.rotation.x = p.panic > 0.4 ? -0.35 : !p.grounded && p.vy > 0 ? 0.22 : 0;
    this.head.rotation.z = Math.sin(this.runPhase) * (running ? 0.05 : 0.02);
    const sway = this.fit.buns ? 0.25 : 1;
    this.sprout.rotation.z = (THREE.MathUtils.clamp(p.vx * 0.07, -0.5, 0.5) + Math.sin(t * 11) * 0.06) * sway;
    this.sprout.scale.y = 1 + THREE.MathUtils.clamp(p.vy * 0.05, -0.2, 0.5);

    // 無敵時以縮放節奏呈現，不用高頻閃爍
    const inv = p.invuln > 0 && !p.over;
    this.outline.uniforms.uT.value = inv ? 0.06 + Math.sin(t * 16) * 0.025 : 0.045;
    (this.outline.uniforms.uColor.value as THREE.Color).set(inv ? 0xff9a3d : this.fit.outline);
  }
}
