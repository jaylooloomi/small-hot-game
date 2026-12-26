import * as THREE from 'three';
import { FIELD_W, FLIP_OPEN, FLIP_WARN } from '../config';
import { flipClock, platformX } from '../simulation';
import type { Platform, SimState } from '../types';
import { GeoBuilder, canvasTexture } from './geo';

const D = 1.7;
const LIP = 0xfff3c9;

/** 各主題「一般平台」的外觀 */
function normalGeo(w: number, theme: number): THREE.BufferGeometry {
  const b = new GeoBuilder();
  const lip = (c = LIP) => b.rbox(w, 0.13, D, 0.05, c, [0, -0.065, 0], [0, 0, 0], 0);
  switch (theme) {
    case 0: {
      // 磨石子樓板＋紅磚收邊
      lip();
      b.box(w - 0.1, 0.32, D - 0.12, 0xc9705a, [0, -0.29, 0]);
      for (let i = 0, n = Math.round(w / 0.42); i < n; i++) {
        b.box(0.03, 0.3, 0.02, 0x8f4638, [-w / 2 + ((i + 0.5) * w) / n, -0.29, D / 2 - 0.05], [0, 0, 0], 0);
      }
      b.box(w - 0.12, 0.03, 0.02, 0x8f4638, [0, -0.29, D / 2 - 0.05], [0, 0, 0], 0);
      break;
    }
    case 1: {
      // 攤車檯面＋紅白遮陽布
      lip();
      b.box(w - 0.14, 0.16, D - 0.14, 0x9a5f38, [0, -0.2, 0]);
      const n = Math.max(4, Math.round(w / 0.4));
      for (let i = 0; i < n; i++) {
        const c = i % 2 ? 0xfff1e0 : 0xe2574c;
        const sw = w / n;
        b.rbox(sw - 0.01, 0.34, 0.06, 0.03, c, [-w / 2 + (i + 0.5) * sw, -0.31, D / 2 - 0.02], [0.18, 0, 0], 0.15);
      }
      break;
    }
    case 2: {
      // 白大理石＋金邊
      lip(0xffffff);
      b.box(w - 0.06, 0.09, D - 0.06, 0xe9b949, [0, -0.17, 0]);
      b.rbox(w - 0.2, 0.26, D - 0.2, 0.06, 0xf3e6ea, [0, -0.33, 0]);
      break;
    }
    case 3: {
      // 水泥板＋車位白線
      lip(0xf2f6e8);
      b.box(w - 0.06, 0.34, D - 0.08, 0x8fa3a6, [0, -0.29, 0]);
      for (let i = 0, n = Math.max(2, Math.round(w / 0.9)); i < n; i++) {
        b.box(0.34, 0.1, 0.02, 0xf4f4ea, [-w / 2 + ((i + 0.5) * w) / n, -0.3, D / 2 - 0.03], [0, 0, 0], 0);
      }
      break;
    }
    default: {
      // 檜木棧板＋石塊
      lip(0xffe2ae);
      b.box(w - 0.06, 0.12, D - 0.08, 0xb9763f, [0, -0.18, 0]);
      for (let i = 0, n = Math.max(3, Math.round(w / 0.55)); i < n; i++) {
        b.ball(0.2, i % 2 ? 0x7b6a72 : 0x6a5a66, [-w / 2 + ((i + 0.5) * w) / n, -0.34, D / 2 - 0.35], [1.25, 0.8, 1], 0.3, 8);
      }
    }
  }
  return b.build();
}

/** 尖刺：每個主題換一種「不能踩的東西」，但都是朝上的尖角＋紅白警示底座 */
function spikeGeo(w: number, theme: number): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.box(w, 0.2, D - 0.1, 0x3a2430, [0, -0.32, 0]);
  const m = Math.max(4, Math.round(w / 0.26));
  for (let i = 0; i < m; i++) {
    const sw = w / m;
    b.box(sw * 0.98, 0.19, 0.03, i % 2 ? 0xffffff : 0xe3322f, [-w / 2 + (i + 0.5) * sw, -0.32, D / 2 - 0.04], [0, 0, 0], 0);
  }
  const n = Math.max(3, Math.round(w / 0.42));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n;
    const z = i % 2 ? 0.25 : 0.5;
    switch (theme) {
      case 0: // 仙人掌盆栽
        b.cyl(0.17, 0.12, 0.16, 0xb5562f, [x, -0.15, z]);
        b.cone(0.16, 0.5, 0x3f9b55, [x, 0.16, z], [0, 0, 0], 7);
        for (const s of [-1, 1]) b.cone(0.03, 0.17, 0xfff6d8, [x + s * 0.14, 0.12, z + 0.05], [0, 0, -s * 1.2], 5);
        b.cone(0.04, 0.2, 0xfff6d8, [x, 0.44, z], [0, 0, 0], 5);
        break;
      case 1: // 烤肉竹籤
        b.cyl(0.02, 0.025, 0.62, 0xf3dfae, [x, 0.06, z], [0, 0, 0], 5);
        b.cone(0.05, 0.2, 0xfffbe6, [x, 0.42, z], [0, 0, 0], 6);
        b.rbox(0.2, 0.13, 0.16, 0.04, 0x8a3b1e, [x, -0.08, z]);
        b.rbox(0.18, 0.12, 0.15, 0.04, 0xc65a2a, [x, 0.07, z]);
        break;
      case 2: // 朝天高跟鞋
        b.cone(0.055, 0.56, 0xf6eef2, [x + 0.08, 0.14, z], [0, 0, 0], 7);
        b.rbox(0.3, 0.1, 0.18, 0.05, 0xc2185b, [x - 0.02, -0.17, z], [0, 0, 0.12]);
        b.cone(0.07, 0.3, 0xc2185b, [x - 0.1, 0.02, z], [0, 0, 0.12], 7);
        break;
      case 3: // 破胎釘
        b.cone(0.15, 0.6, 0xdfe7ea, [x, 0.08, z], [0, 0, 0.28], 4);
        break;
      default: // 石筍
        b.cone(0.18, 0.66, 0xa08ba0, [x, 0.1, z], [0, i, 0], 6);
        b.cone(0.09, 0.3, 0xd9c9d6, [x + 0.16, -0.08, z + 0.12], [0, i, 0.1], 5);
        b.cone(0.07, 0.22, 0xf4e9f0, [x, 0.33, z], [0, i, 0], 6);
    }
  }
  return b.build();
}

function conveyorGeo(w: number): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.rbox(w, 0.46, D, 0.22, 0x3b4152, [0, -0.23, 0], [0, 0, 0], 0);
  for (const s of [-1, 1]) {
    b.cyl(0.17, 0.17, D + 0.06, 0xc9d2de, [s * (w / 2 - 0.24), -0.23, 0], [Math.PI / 2, 0, 0], 14);
    b.cyl(0.06, 0.06, D + 0.12, 0xe3a92c, [s * (w / 2 - 0.24), -0.23, 0], [Math.PI / 2, 0, 0], 6);
  }
  return b.build();
}

function crumbleGeo(w: number): THREE.BufferGeometry {
  const b = new GeoBuilder();
  const n = Math.max(3, Math.round(w / 0.6));
  const sw = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * sw;
    const tilt = ((i * 37) % 5) * 0.018 - 0.036;
    const h = 0.24 + ((i * 53) % 3) * 0.05;
    b.rbox(sw - 0.09, h, D - 0.2, 0.03, i % 2 ? 0xe0a35c : 0xd1904a, [x, -h / 2, 0], [0, 0, tilt], 0.35);
    b.box(sw - 0.12, 0.05, D - 0.2, 0xffe0a3, [x, -0.02, 0], [0, 0, tilt], 0);
    // 裂縫
    b.box(0.035, h * 0.62, 0.02, 0x5c3517, [x - 0.05, -h * 0.35, D / 2 - 0.09], [0, 0, 0.5], 0);
    b.box(0.035, h * 0.5, 0.02, 0x5c3517, [x + 0.05, -h * 0.55, D / 2 - 0.09], [0, 0, -0.6], 0);
  }
  return b.build();
}

/** 彈簧床：厚軟墊＋正面看得到的鋸齒彈簧，剪影比其他平台高一截 */
function bounceTopGeo(w: number): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.rbox(w, 0.24, D, 0.11, 0xff4f98, [0, -0.12, 0], [0, 0, 0], 0.15);
  b.rbox(w - 0.3, 0.05, D - 0.35, 0.02, 0xffd3e4, [0, 0.005, 0], [0, 0, 0], 0);
  const n = Math.max(3, Math.round(w / 0.6));
  for (let i = 0; i < n; i++) b.box(0.16, 0.1, 0.02, 0xffffff, [-w / 2 + ((i + 0.5) * w) / n, -0.12, D / 2 + 0.005], [0, 0, 0], 0);
  return b.build();
}

function bounceBaseGeo(w: number): THREE.BufferGeometry {
  const b = new GeoBuilder();
  const n = Math.max(3, Math.round(w / 0.62));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n;
    for (let k = 0; k < 4; k++) {
      b.box(0.36, 0.055, 0.06, 0xf2f6fb, [x, -0.29 - k * 0.1, D / 2 - 0.16], [0, 0, k % 2 ? 0.3 : -0.3], 0);
    }
  }
  b.box(w - 0.2, 0.4, 0.1, 0x4a2a63, [0, -0.44, -0.2], [0, 0, 0], 0);
  b.rbox(w - 0.05, 0.13, D - 0.1, 0.05, 0x7b3fa0, [0, -0.7, 0]);
  return b.build();
}

function movingGeo(w: number): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.rbox(w, 0.13, D, 0.05, 0xeaf6ff, [0, -0.065, 0], [0, 0, 0], 0);
  b.rbox(w - 0.08, 0.34, D - 0.1, 0.08, 0x2f7de1, [0, -0.28, 0]);
  // 左右箭頭
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 3), 0xffffff, [s * (w / 2 - 0.36), -0.28, D / 2 - 0.04], [Math.PI / 2, s * Math.PI / 2, 0], [1, 1, 1], 0);
  }
  b.box(w - 1.1, 0.06, 0.03, 0xffffff, [0, -0.28, D / 2 - 0.04], [0, 0, 0], 0);
  // 吊臂與滑輪
  for (const s of [-1, 1]) {
    b.box(0.07, 0.62, 0.07, 0xb9c6d6, [s * (w / 2 - 0.2), 0.22, -D / 2 + 0.08]);
    b.cyl(0.13, 0.13, 0.1, 0xf5b83d, [s * (w / 2 - 0.2), 0.56, -D / 2 + 0.02], [Math.PI / 2, 0, 0]);
  }
  return b.build();
}

/** 活板門的一半：樞軸在外側端點 */
function flipHalfGeo(w: number, side: number): THREE.BufferGeometry {
  const b = new GeoBuilder();
  const h = w / 2 - 0.06;
  b.rbox(h, 0.12, D - 0.1, 0.04, 0xeafff6, [-side * (h / 2), -0.06, 0], [0, 0, 0], 0);
  b.box(h - 0.06, 0.14, D - 0.2, 0x21a58c, [-side * (h / 2), -0.17, 0]);
  const n = 3;
  for (let i = 0; i < n; i++) {
    b.box(0.1, 0.15, 0.02, 0xfff27a, [-side * (0.2 + (i * (h - 0.3)) / (n - 1)), -0.17, D / 2 - 0.09], [0, 0, side * 0.6], 0);
  }
  return b.build();
}

function flipHingeGeo(w: number): THREE.BufferGeometry {
  const b = new GeoBuilder();
  for (const s of [-1, 1]) {
    b.rbox(0.2, 0.5, D - 0.2, 0.05, 0x44506a, [s * (w / 2 + 0.02), -0.2, -0.1]);
    b.cyl(0.13, 0.13, D, 0xffc53d, [s * (w / 2), -0.1, 0], [Math.PI / 2, 0, 0], 12);
  }
  return b.build();
}

interface View {
  key: string;
  root: THREE.Group;
  body: THREE.Object3D;
  /** 翻板兩半、彈跳墊面等可動部位 */
  parts: THREE.Object3D[];
  platform: Platform | null;
  kick: number;
}

/** 依種類、寬度、主題快取幾何並重複使用物件，長時間執行不會增加記憶體 */
export class PlatformViews {
  readonly group = new THREE.Group();
  private geos = new Map<string, THREE.BufferGeometry>();
  private pool = new Map<string, View[]>();
  private active = new Map<number, View>();
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2630 });
  private chevron: THREE.CanvasTexture[] = [];
  private chevronMat: THREE.MeshBasicMaterial[] = [];
  private lamp = [
    new THREE.MeshBasicMaterial({ color: 0x6dffb0 }),
    new THREE.MeshBasicMaterial({ color: 0xffb020 }),
    new THREE.MeshBasicMaterial({ color: 0xff4438 }),
  ];
  private lampGeo = new THREE.SphereGeometry(0.1, 10, 8);

  constructor() {
    for (const dir of [1, -1]) {
      const tex = canvasTexture(64, 32, (g) => {
        g.fillStyle = '#2a2f3d';
        g.fillRect(0, 0, 64, 32);
        g.strokeStyle = '#ffd23f';
        g.lineWidth = 9;
        g.beginPath();
        const a = dir > 0 ? 20 : 44;
        const b = dir > 0 ? 44 : 20;
        g.moveTo(a, -3);
        g.lineTo(b, 16);
        g.lineTo(a, 35);
        g.stroke();
      });
      tex.wrapS = THREE.RepeatWrapping;
      this.chevron.push(tex);
      this.chevronMat.push(new THREE.MeshBasicMaterial({ map: tex }));
    }
  }

  get geometryCount(): number {
    return this.geos.size;
  }

  private geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.geos.get(key);
    if (!g) {
      g = make();
      this.geos.set(key, g);
    }
    return g;
  }

  private create(p: Platform, theme: number, key: string): View {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const parts: THREE.Object3D[] = [];
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material = this.mat) => new THREE.Mesh(g, m);
    const w = p.w;
    switch (p.kind) {
      case 'normal':
        body.add(mesh(this.geo(key, () => normalGeo(w, theme))));
        break;
      case 'spike':
        body.add(mesh(this.geo(key, () => spikeGeo(w, theme))));
        break;
      case 'crumble':
        body.add(mesh(this.geo(key, () => crumbleGeo(w))));
        break;
      case 'moving': {
        body.add(mesh(this.geo(key, () => movingGeo(w))));
        break;
      }
      case 'conveyor': {
        body.add(mesh(this.geo(key, () => conveyorGeo(w))));
        const cm = this.chevronMat[p.dir > 0 ? 0 : 1];
        const len = w - 0.8;
        const panel = this.geo(`belt-${w}`, () => {
          const a = new THREE.PlaneGeometry(len, 0.27);
          const uv = a.attributes.uv;
          for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.max(2, Math.round(len / 0.42)));
          return a;
        });
        const front = mesh(panel, cm);
        front.position.set(0, -0.23, D / 2 + 0.01);
        const top = mesh(panel, cm);
        top.rotation.x = -Math.PI / 2;
        top.scale.set((w - 0.3) / len, (D - 0.1) / 0.27, 1);
        top.position.set(0, 0.006, 0);
        body.add(front, top);
        break;
      }
      case 'bounce': {
        const base = mesh(this.geo(`bounceBase-${w}`, () => bounceBaseGeo(w)));
        const top = mesh(this.geo(key, () => bounceTopGeo(w)));
        body.add(base, top);
        parts.push(top, base);
        break;
      }
      case 'flip': {
        body.add(mesh(this.geo(`hinge-${w}`, () => flipHingeGeo(w))));
        for (const s of [-1, 1]) {
          const half = new THREE.Group();
          half.position.set((s * w) / 2, 0, 0);
          half.add(mesh(this.geo(`${key}-${s}`, () => flipHalfGeo(w, s))));
          body.add(half);
          parts.push(half);
        }
        for (const s of [-1, 1]) {
          const l = mesh(this.lampGeo, this.lamp[0]);
          l.position.set((s * w) / 2, 0.16, 0.5);
          body.add(l);
          parts.push(l);
        }
        break;
      }
    }
    return { key, root, body, parts, platform: null, kick: 0 };
  }

  /** 移動平台的軌道長度依行程而定，獨立於快取 */
  private railGeo = new THREE.BoxGeometry(1, 0.07, 0.07);
  private railMat = new THREE.MeshLambertMaterial({ color: 0x9fb0c4, emissive: 0x2a2630 });

  show(p: Platform, theme: number): void {
    if (this.active.has(p.id)) return;
    const themed = p.kind === 'normal' || p.kind === 'spike';
    const key = `${p.kind}-${p.w}${themed ? `-${theme}` : ''}`;
    const poolKey = p.kind === 'conveyor' ? `${key}-${p.dir}` : key;
    const v = this.pool.get(poolKey)?.pop() ?? this.create(p, theme, key);
    v.key = poolKey;
    v.platform = p;
    v.kick = 0;
    v.root.position.set(p.x, -p.y, 0);
    v.body.position.set(0, 0, 0);
    v.body.rotation.set(0, 0, 0);
    v.body.visible = true;
    if (p.kind === 'moving') {
      let rail = v.root.getObjectByName('rail') as THREE.Mesh | undefined;
      if (!rail) {
        rail = new THREE.Mesh(this.railGeo, this.railMat);
        rail.name = 'rail';
        v.root.add(rail);
      }
      rail.scale.x = Math.min(FIELD_W, p.w + p.amp * 2);
      rail.position.set(0, 0.56, -D / 2 - 0.05);
    }
    this.active.set(p.id, v);
    this.group.add(v.root);
  }

  hideAbove(y: number): void {
    for (const [id, v] of this.active) if ((v.platform as Platform).y < y) this.release(id, v);
  }

  private release(id: number, v: View): void {
    this.active.delete(id);
    this.group.remove(v.root);
    v.platform = null;
    const list = this.pool.get(v.key);
    if (list) list.push(v);
    else this.pool.set(v.key, [v]);
  }

  clear(): void {
    for (const [id, v] of this.active) this.release(id, v);
  }

  kick(id: number, amount: number): void {
    const v = this.active.get(id);
    if (v) v.kick = amount;
  }

  update(dt: number, time: number, s: SimState): void {
    this.chevron[0].offset.x = -((time * 2.6) % 1);
    this.chevron[1].offset.x = (time * 2.6) % 1;
    for (const v of this.active.values()) {
      const p = v.platform as Platform;
      v.kick *= Math.exp(-dt * 11);
      const dip = -v.kick * 0.1;
      switch (p.kind) {
        case 'moving':
          v.body.position.set(platformX(p, time) - p.x, dip, 0);
          break;
        case 'crumble': {
          const t = s.crumble.get(p.id);
          v.body.visible = t === undefined || t > 0;
          const shaking = t !== undefined && t > 0;
          v.body.position.set(shaking ? Math.sin(time * 70) * 0.045 : 0, dip - (shaking ? (0.6 - t) * 0.16 : 0), 0);
          v.body.rotation.z = shaking ? Math.sin(time * 55) * 0.018 : 0;
          break;
        }
        case 'bounce': {
          const k = v.kick * Math.cos((1 - v.kick) * 9);
          v.parts[0].position.y = -k * 0.24;
          v.parts[0].scale.y = 1;
          v.parts[1].scale.y = 1 - k * 0.3;
          v.parts[1].position.y = -k * 0.21;
          break;
        }
        case 'flip': {
          const c = flipClock(p, time);
          let a = 0;
          if (c > 0) {
            a = c < FLIP_WARN ? 0.05 + Math.sin(time * 48) * 0.05 : 0;
          } else {
            // 快速打開、結束前合上；合上的動畫在判定變硬之前完成
            const open = FLIP_OPEN + c;
            a = Math.min(1, open / 0.1) * Math.min(1, -c / 0.13) * 1.45;
          }
          v.parts[0].rotation.z = -a;
          v.parts[1].rotation.z = a;
          const lamp = this.lamp[c <= 0 ? 2 : c < FLIP_WARN ? 1 : 0];
          for (const i of [2, 3]) {
            (v.parts[i] as THREE.Mesh).material = lamp;
            v.parts[i].scale.setScalar(c <= 0 ? 1.5 : c < FLIP_WARN ? 1.25 : 1);
          }
          v.body.position.y = dip;
          break;
        }
        default:
          v.body.position.y = dip;
      }
    }
  }
}
