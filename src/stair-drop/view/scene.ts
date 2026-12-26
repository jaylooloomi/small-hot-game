import * as THREE from 'three';
import { CEILING_TEETH, FIELD_H, FIELD_W, PLAYER_H, themeOf } from '../config';
import { Simulation, platformX } from '../simulation';
import type { SimEvent, SimState } from '../types';
import { Backdrop } from './backdrop';
import { Character, OUTFITS } from './character';
import { GeoBuilder, canvasTexture } from './geo';
import { Particles } from './particles';
import { PlatformViews } from './platforms';
import { THEMES } from './themes';

const FOV = 24;
const TILT = 0.115;
const HALF = FIELD_W / 2;

export interface Layout {
  /** 樓梯井左右緣與玩法區上下緣（CSS px） */
  left: number;
  right: number;
  top: number;
  bottom: number;
  portrait: boolean;
}

export interface RenderFrame {
  prev: SimState;
  cur: SimState;
  alpha: number;
  dt: number;
  /** 本局已結束（畫面停格） */
  ended?: boolean;
  /** 雙人對戰的 2P */
  second?: { sim: Simulation; prev: SimState };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 只讀模擬狀態並畫出來；不影響任何玩法結果 */
export class StairDropScene {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 120);
  private hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 2);
  private sun = new THREE.DirectionalLight(0xffffff, 1.5);
  private rig = new THREE.Group();
  private shutter = new THREE.Group();
  private truck = new THREE.Group();
  private rollers: THREE.Mesh[] = [];
  private lamps: THREE.Mesh[] = [];
  private lampMat = [new THREE.MeshBasicMaterial({ color: 0xffa21f }), new THREE.MeshBasicMaterial({ color: 0x7a4a18 })];
  private shadows: THREE.Mesh[] = [];
  private backdrop = new Backdrop();
  private platforms = new PlatformViews();
  private heroes = [new Character(OUTFITS[0]), new Character(OUTFITS[1])];
  /** 兩位主角內插後的位置，供頭上的名牌使用 */
  readonly heroXY = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  private puffs: Particles;
  private chips: Particles;
  private items = new Map<number, THREE.Group>();
  private itemPool: Record<'boba' | 'bottle', THREE.Group[]> = { boba: [], bottle: [] };
  private itemGeo: Record<'boba' | 'bottle', THREE.BufferGeometry>;
  private itemMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x554a44 });
  private haloMat: THREE.MeshBasicMaterial;
  private floorTags: { mesh: THREE.Mesh; tex: THREE.CanvasTexture; floor: number }[] = [];
  private bestLine = new THREE.Group();
  private bestFloor = 0;
  private look = 0;
  private fogNow = new THREE.Color();
  private hemiSkyNow = new THREE.Color();
  private hemiGroundNow = new THREE.Color();
  private sunNow = new THREE.Color();
  private tmpC = new THREE.Color();
  private tmpV = new THREE.Vector3();
  private dist = 36;
  private viewH = 15;
  private offY = 0;
  private shake = 0;
  private overT = [0, 0];
  private trail = [0, 0];
  private portrait = false;
  private w = 1;
  private h = 1;
  layout: Layout = { left: 0, right: 0, top: 0, bottom: 0, portrait: false };
  quality: 'high' | 'low' = 'high';
  reducedMotion = false;

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0, 0);
    host.appendChild(this.renderer.domElement);
    this.scene.fog = new THREE.Fog(0x888888, 30, 60);

    this.sun.position.set(-6, 9, 12);
    this.rig.add(this.camera, this.shutter, this.truck);
    this.scene.add(this.hemi, this.sun, this.rig, this.backdrop.group, this.platforms.group, ...this.heroes.map((h) => h.root));
    this.heroes[1].root.visible = false;

    this.buildShutter();
    this.buildTruck();

    const blob = canvasTexture(64, 32, (g) => {
      const gr = g.createRadialGradient(32, 16, 1, 32, 16, 16);
      gr.addColorStop(0, 'rgba(30,14,40,.75)');
      gr.addColorStop(0.6, 'rgba(30,14,40,.45)');
      gr.addColorStop(1, 'rgba(30,14,40,0)');
      g.setTransform(2, 0, 0, 1, -32, 0);
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 32);
    });
    const sg = new THREE.PlaneGeometry(1.1, 1.2);
    const sm = new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, fog: false });
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(sg, sm);
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.shadows.push(m);
      this.scene.add(m);
    }

    this.puffs = new Particles(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.82, depthWrite: false, fog: false }),
      90
    );
    this.chips = new Particles(new THREE.BoxGeometry(1, 0.6, 0.8), new THREE.MeshLambertMaterial({ emissive: 0x332a2a }), 90);
    this.scene.add(this.puffs.mesh, this.chips.mesh);

    this.itemGeo = {
      boba: new GeoBuilder()
        .cyl(0.23, 0.17, 0.5, 0xd9a06a, [0, 0, 0], [0, 0, 0], 14, 0.1)
        .cyl(0.25, 0.25, 0.06, 0xfff6e6, [0, 0.27, 0], [0, 0, 0], 14)
        .cyl(0.035, 0.035, 0.46, 0xff5d8f, [0.06, 0.45, 0], [0, 0, -0.18], 8)
        .ball(0.05, 0x3a1d14, [-0.09, -0.17, 0.15])
        .ball(0.05, 0x3a1d14, [0.04, -0.19, 0.16])
        .ball(0.05, 0x3a1d14, [0.12, -0.13, 0.13])
        .ball(0.05, 0x3a1d14, [-0.02, -0.1, 0.18])
        .build(),
      bottle: new GeoBuilder()
        .cyl(0.12, 0.12, 0.34, 0x9fe8ff, [0, -0.04, 0], [0, 0, 0], 12, 0.1)
        .cyl(0.05, 0.12, 0.13, 0x9fe8ff, [0, 0.19, 0], [0, 0, 0], 12, 0)
        .cyl(0.06, 0.06, 0.07, 0x2f7fe0, [0, 0.29, 0], [0, 0, 0], 10)
        .cyl(0.126, 0.126, 0.13, 0x52c26a, [0, -0.03, 0], [0, 0, 0], 12, 0)
        .build(),
    };
    this.haloMat = new THREE.MeshBasicMaterial({
      map: canvasTexture(64, 64, (g) => {
        const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
        gr.addColorStop(0, 'rgba(255,248,210,.85)');
        gr.addColorStop(0.55, 'rgba(255,240,180,.25)');
        gr.addColorStop(1, 'rgba(255,240,180,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
      }),
      transparent: true,
      depthWrite: false,
      fog: false,
    });

    for (let i = 0; i < 5; i++) {
      const tex = canvasTexture(256, 128, () => undefined);
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(4.6, 2.3),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.3, fog: false })
      );
      mesh.visible = false;
      this.scene.add(mesh);
      this.floorTags.push({ mesh, tex, floor: -1 });
    }

    const dash = new THREE.MeshBasicMaterial({ color: 0xffe066, fog: false });
    const dg = new THREE.BoxGeometry(0.42, 0.06, 0.03);
    for (let i = 0; i < 11; i++) {
      const m = new THREE.Mesh(dg, dash);
      m.position.set(-HALF + 0.4 + i * 0.82, 0, -0.95);
      this.bestLine.add(m);
    }
    this.bestLine.visible = false;
    this.scene.add(this.bestLine);

    this.applyLook(0, 1);
    this.resize();
  }

  // ---------- 固定在鏡頭上的上下危險區 ----------
  private buildShutter(): void {
    const b = new GeoBuilder();
    const W = FIELD_W;
    b.box(W + 1.2, 5, 2.1, 0x5b6275, [0, 2.75, 0], [0, 0, 0], 0);
    for (let i = 0; i < 10; i++) b.box(W + 1.2, 0.2, 0.1, i % 2 ? 0x7b8499 : 0x6b7388, [0, 0.55 + i * 0.27, 1.08], [0, 0, 0], 0.3);
    // 紅白警示帶
    const n = 18;
    for (let i = 0; i < n; i++) b.box(W / n, 0.26, 0.08, i % 2 ? 0xfff6ec : 0xe0322e, [-HALF + ((i + 0.5) * W) / n, 0.3, 1.12], [0, 0, 0], 0);
    b.box(W, 0.12, 2, 0x2f3444, [0, 0.12, 0]);
    // 尖齒：兩排錯開
    const t = 16;
    for (let i = 0; i < t; i++) {
      const x = -HALF + ((i + 0.5) * W) / t;
      b.cone(0.23, CEILING_TEETH + 0.12, 0xf3f6fb, [x, -(CEILING_TEETH + 0.12) / 2 + 0.1, 0.55], [Math.PI, 0, 0], 6);
      b.cone(0.05, 0.18, 0xe0322e, [x, -CEILING_TEETH + 0.05, 0.56], [Math.PI, 0, 0], 6);
    }
    const m = new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0x3a3438 }));
    this.shutter.add(m);
  }

  private buildTruck(): void {
    const Y = 0xf6c21c;
    const b = new GeoBuilder();
    // 斗口：兩側護板、前緣警示帶
    b.box(FIELD_W + 1.2, 6, 0.5, 0x3a3f36, [0, -3.6, -1.1], [0, 0, 0], 0.5);
    b.rbox(FIELD_W + 1.3, 5.6, 0.5, 0.15, Y, [0, -3.6, 1.0], [0, 0, 0], 0.15);
    for (const s of [-1, 1]) b.rbox(0.55, 6.4, 2.6, 0.12, Y, [s * (HALF + 0.35), -3.1, 0], [0, 0, 0], 0.15);
    const n = 16;
    for (let i = 0; i < n; i++) b.box(FIELD_W / n + 0.01, 0.24, 0.06, i % 2 ? 0x2b2b2b : 0xffe14a, [-HALF + ((i + 0.5) * FIELD_W) / n, -0.97, 1.27], [0, 0, 0], 0);
    // 車尾：燈、保險桿、車牌、輪子（直式畫面看得到）
    for (const s of [-1, 1]) {
      b.rbox(0.9, 0.42, 0.1, 0.08, 0xd8352c, [s * 3.7, -2.1, 1.28]);
      b.rbox(0.9, 0.3, 0.1, 0.08, 0xffa21f, [s * 3.7, -2.6, 1.28]);
      b.rbox(1.5, 1.5, 0.9, 0.3, 0x24262c, [s * 3.3, -5.9, 0.7]);
    }
    b.rbox(8.6, 0.34, 0.5, 0.1, 0x555c66, [0, -4.4, 1.25]);
    b.rbox(1.7, 0.62, 0.08, 0.06, 0xf5f7f2, [0, -3.55, 1.28]);
    b.box(1.3, 0.14, 0.02, 0x2f6a4a, [0, -3.55, 1.33], [0, 0, 0], 0);
    // 回收三角（自繪造型）
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + Math.PI / 2;
      b.box(0.62, 0.15, 0.04, 0x2f8a55, [Math.cos(a) * 0.3, -2.35 + Math.sin(a) * 0.3, 1.28], [0, 0, a + Math.PI / 2], 0);
    }
    this.truck.add(new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0x35302a })));

    // 斗內的壓縮滾輪：滿是尖齒，轉動時一看就不能掉進去
    const rb = new GeoBuilder();
    rb.cyl(0.36, 0.36, FIELD_W - 0.1, 0x59606c, [0, 0, 0], [0, 0, Math.PI / 2], 12);
    for (let i = 0; i < 15; i++) {
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + (i % 2) * 0.78;
        rb.cone(0.17, 0.42, k % 2 ? 0xe0322e : 0xf3f6fb, [-HALF + 0.35 + i * 0.59, Math.cos(a) * 0.48, Math.sin(a) * 0.48], [a, 0, 0], 5);
      }
    }
    const rg = rb.build();
    const rm = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0x3a2a2a });
    for (let i = 0; i < 2; i++) {
      const r = new THREE.Mesh(rg, rm);
      r.position.set(0, -0.72, i ? -0.55 : 0.4);
      this.rollers.push(r);
      this.truck.add(r);
    }
    const lg = new THREE.SphereGeometry(0.2, 12, 8);
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(lg, this.lampMat[0]);
      l.position.set(s * (HALF + 0.35), 0.28, 0.9);
      this.lamps.push(l);
      this.truck.add(l);
    }
  }

  // ---------- 版面 ----------
  resize(): void {
    this.w = Math.max(1, this.host.clientWidth);
    this.h = Math.max(1, this.host.clientHeight);
    const cap = this.quality === 'high' ? 2 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.renderer.setSize(this.w, this.h, false);
    const aspect = this.w / this.h;
    this.portrait = aspect < 0.85;
    // 上方留給 HUD／鐵捲門，下方留給垃圾車與按鈕
    const top = this.portrait ? 2.5 : 1.0;
    const bottom = this.portrait ? 3.6 : 1.7;
    this.viewH = Math.max(FIELD_H + top + bottom, (FIELD_W + 0.9) / aspect);
    const spare = this.viewH - FIELD_H;
    const topPad = this.portrait ? Math.max(top, spare * 0.43) : (spare * top) / (top + bottom);
    this.offY = topPad;
    this.dist = this.viewH / 2 / Math.tan((FOV * Math.PI) / 360);
    this.camera.aspect = aspect;
    this.camera.near = this.dist - 14;
    this.camera.far = this.dist + 22;
    this.camera.updateProjectionMatrix();
    const fog = this.scene.fog as THREE.Fog;
    fog.near = this.dist + 1.2;
    fog.far = this.dist + 13;
    const px = this.h / this.viewH;
    this.layout = {
      left: this.w / 2 - (HALF + 0.5) * px,
      right: this.w / 2 + (HALF + 0.5) * px,
      top: topPad * px,
      bottom: (topPad + FIELD_H) * px,
      portrait: this.portrait,
    };
    this.placeCamera(0, 0, 0);
  }

  setQuality(q: 'high' | 'low'): void {
    if (this.quality === q) return;
    this.quality = q;
    this.resize();
  }

  private placeCamera(camY: number, sx: number, sy: number): void {
    const cy = -camY + this.offY - this.viewH / 2;
    this.camera.position.set(sx, cy + Math.sin(TILT) * this.dist + sy, Math.cos(TILT) * this.dist);
    this.camera.lookAt(sx * 0.4, cy + sy * 0.6, 0);
    this.camera.updateMatrixWorld();
  }

  /** 世界座標（y 向下為正）→ 畫面 px */
  project(x: number, y: number, out: { x: number; y: number }): void {
    this.tmpV.set(x, -y, 0.4).project(this.camera);
    out.x = ((this.tmpV.x + 1) / 2) * this.w;
    out.y = ((1 - this.tmpV.y) / 2) * this.h;
  }

  private applyLook(theme: number, k: number): void {
    const t = THEMES[theme];
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(this.fogNow.lerp(this.tmpC.set(t.fog), k));
    this.hemi.color.copy(this.hemiSkyNow.lerp(this.tmpC.set(t.hemiSky), k));
    this.hemi.groundColor.copy(this.hemiGroundNow.lerp(this.tmpC.set(t.hemiGround), k));
    this.sun.color.copy(this.sunNow.lerp(this.tmpC.set(t.sun), k));
    this.hemi.intensity = lerp(this.hemi.intensity, t.hemi, k);
    this.sun.intensity = lerp(this.sun.intensity, t.sunI, k);
  }

  setBest(floor: number): void {
    this.bestFloor = floor;
  }

  reset(): void {
    this.platforms.clear();
    for (const [id, g] of this.items) this.releaseItem(id, g);
    this.backdrop.reset();
    for (const h of this.heroes) h.reset();
    this.heroes[1].root.visible = false;
    this.shadows[1].visible = false;
    this.overT = [0, 0];
    this.puffs.clear();
    this.chips.clear();
    this.shake = 0;
    for (const t of this.floorTags) {
      t.floor = -1;
      t.mesh.visible = false;
    }
    this.look = 0;
    this.applyLook(0, 1);
  }

  // ---------- 事件 → 特效 ----------
  handle(e: SimEvent, who = 0): void {
    const hero = this.heroes[who];
    const n = this.quality === 'high' && !this.reducedMotion ? 1 : 0.5;
    const puff = (x: number, y: number, count: number, color: number, speed: number, size = 0.13) => {
      for (let i = 0; i < count * n; i++) {
        const s = i % 2 ? 1 : -1;
        this.puffs.emit({
          color, x: x + s * Math.random() * 0.25, y: -y + 0.06, z: 0.3 + Math.random() * 0.7,
          vx: s * (0.5 + Math.random()) * speed, vy: Math.random() * 1.1, max: 0.28 + Math.random() * 0.25, size, grow: 0.12,
        });
      }
    };
    switch (e.type) {
      case 'land':
        hero.land(e.impact);
        this.platforms.kick(e.id, Math.min(1.2, e.impact / 8));
        puff(e.x, e.y, 3 + e.impact * 0.6, 0xfff4dc, 1.4 + e.impact * 0.12);
        if (e.impact > 9) this.addShake(0.1);
        break;
      case 'bounce':
        hero.bounce();
        this.platforms.kick(e.id, 1);
        puff(e.x, e.y, 8, 0xffb3d4, 2.6, 0.12);
        break;
      case 'break':
        for (let i = 0; i < 12 * n; i++) {
          this.chips.emit({
            color: i % 2 ? 0xe0a35c : 0xc07d3c, x: e.x + (Math.random() - 0.5) * e.w, y: -e.y - 0.1, z: Math.random() * 1.2 - 0.3,
            vx: (Math.random() - 0.5) * 2.5, vy: Math.random() * 2, g: 20, max: 0.9, size: 0.2 + Math.random() * 0.16, spin: (Math.random() - 0.5) * 14,
          });
        }
        puff(e.x, e.y, 6, 0xf0d2a0, 1.6, 0.18);
        break;
      case 'hurt':
        hero.hurt();
        this.addShake(0.34);
        for (let i = 0; i < 9 * n; i++) {
          const a = (i / 9) * Math.PI * 2;
          this.chips.emit({
            color: i % 2 ? 0xffe14a : 0xff5a4a, x: e.x, y: -e.y + 0.6, z: 0.9,
            vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, g: 6, max: 0.42, size: 0.15, spin: 10,
          });
        }
        break;
      case 'heal':
      case 'bottle': {
        hero.cheer();
        const g = this.items.get(e.itemId);
        if (g) this.releaseItem(e.itemId, g);
        const c = e.type === 'heal' ? 0xff9ec2 : 0x9ff0ff;
        for (let i = 0; i < 8 * n; i++) {
          const a = (i / 8) * Math.PI * 2;
          this.puffs.emit({ color: c, x: e.x, y: -e.y, z: 0.8, vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6, max: 0.4, size: 0.1 });
        }
        break;
      }
      case 'graze':
        hero.cheer();
        for (let i = 0; i < 5 * n; i++) {
          this.chips.emit({ color: 0xfff27a, x: e.x, y: -e.y + 0.5, z: 0.9, vx: (Math.random() - 0.5) * 6, vy: 2 + Math.random() * 3, g: 9, max: 0.4, size: 0.1, spin: 12 });
        }
        break;
      case 'dive':
        this.addShake(0.16);
        puff(e.x, e.y, 14, 0xffffff, 3.6, 0.17);
        break;
      case 'over':
        this.addShake(0.4);
        if (e.cause === 'pit') {
          for (let i = 0; i < 16 * n; i++) {
            this.chips.emit({
              color: [0x58b8f0, 0xffe14a, 0xff7a6a, 0x9fe8a0][i % 4], x: e.x + (Math.random() - 0.5), y: -e.y, z: 0.6,
              vx: (Math.random() - 0.5) * 7, vy: 5 + Math.random() * 6, g: 17, max: 1, size: 0.17, spin: 14,
            });
          }
        }
        break;
      default:
    }
  }

  /** 雙人互動：踩頭與互撞 */
  contact(type: 'stomp' | 'bump', by: 0 | 1, x: number, y: number): void {
    const stomp = type === 'stomp';
    if (stomp) {
      this.heroes[by].bounce();
      this.heroes[1 - by].land(9);
      this.addShake(0.18);
    }
    for (let i = 0; i < (stomp ? 10 : 5); i++) {
      const a = (i / (stomp ? 10 : 5)) * Math.PI * 2;
      this.chips.emit({ color: i % 2 ? 0xffffff : 0xffe14a, x, y: -y, z: 1, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, g: 4, max: 0.32, size: 0.12, spin: 10 });
    }
  }

  private addShake(v: number): void {
    if (!this.reducedMotion) this.shake = Math.min(0.5, this.shake + v);
  }

  private takeItem(kind: 'boba' | 'bottle'): THREE.Group {
    const g = this.itemPool[kind].pop();
    if (g) return g;
    const out = new THREE.Group();
    out.userData.kind = kind;
    out.add(new THREE.Mesh(this.itemGeo[kind], this.itemMat));
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), this.haloMat);
    halo.position.z = -0.35;
    out.add(halo);
    return out;
  }

  private releaseItem(id: number, g: THREE.Group): void {
    this.items.delete(id);
    this.scene.remove(g);
    this.itemPool[g.userData.kind as 'boba' | 'bottle'].push(g);
  }

  private syncWorld(sim: Simulation, camY: number): void {
    const rows = sim.tower.rows;
    const top = camY - 1.5;
    const bottom = camY + this.viewH - this.offY + 1.5;
    const s = sim.s;
    this.platforms.hideAbove(top);
    for (const [id, g] of this.items) if (-g.position.y < top) this.releaseItem(id, g);
    for (let i = sim.rowIndexAt(top); i < rows.length && rows[i].y < bottom; i++) {
      const row = rows[i];
      if (row.y < top) continue;
      const theme = themeOf(row.floor);
      for (const p of row.platforms) this.platforms.show(p, theme);
      for (const it of row.items) {
        if (this.items.has(it.id) || s.taken.has(it.id)) continue;
        const g = this.takeItem(it.kind);
        g.position.set(it.x, -it.y, 0.35);
        this.items.set(it.id, g);
        this.scene.add(g);
      }
      if (row.floor % 5 === 0 && row.floor > 0) this.tagFloor(row.floor, row.y);
    }
    this.backdrop.update(top - 4, bottom + 4, rows, (y) => sim.rowIndexAt(y));

    this.bestLine.visible = this.bestFloor > 0 && this.bestFloor < rows.length;
    if (this.bestLine.visible) this.bestLine.position.y = -rows[this.bestFloor].y - 0.55;
  }

  /** 背景大字樓層：每五層一個，用 5 個面板輪流 */
  private tagFloor(floor: number, y: number): void {
    if (this.floorTags.some((t) => t.floor === floor)) return;
    const t = this.floorTags.reduce((a, b) => (a.floor <= b.floor ? a : b));
    t.floor = floor;
    const c = t.tex.image as HTMLCanvasElement;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 104px "Arial Black", "Noto Sans TC", sans-serif';
    g.fillText(`B${floor}`, 128, 70, 246);
    t.tex.needsUpdate = true;
    t.mesh.position.set(0, -y + 1.35, -5.3);
    t.mesh.visible = true;
  }

  // ---------- 每幀 ----------
  render(sim: Simulation, f: RenderFrame): void {
    const { prev, cur, alpha, dt } = f;
    const time = lerp(prev.time, cur.time, alpha);
    const camY = lerp(prev.camY, cur.camY, alpha);

    this.syncWorld(sim, camY);
    this.platforms.update(dt, time, cur);

    const theme = themeOf(Math.max(cur.floor, f.second?.sim.s.floor ?? 0));
    if (theme !== this.look) this.look = theme;
    this.applyLook(this.look, Math.min(1, dt * 1.6));
    this.backdrop.warm((theme + 1) % THEMES.length);

    this.drawHero(0, sim, prev, alpha, dt, time, f.ended);
    if (f.second) this.drawHero(1, f.second.sim, f.second.prev, alpha, dt, time, f.ended);

    for (const g of this.items.values()) {
      g.children[0].rotation.y = time * 1.8 + g.position.x;
      g.children[0].position.y = Math.sin(time * 3.4 + g.position.x * 2) * 0.07;
    }

    // 上下危險區
    this.shutter.position.y = -camY + (this.reducedMotion ? 0 : Math.sin(time * 31) * 0.012);
    this.truck.position.y = -(camY + FIELD_H + 0.25);
    this.rollers[0].rotation.x = time * 3.4;
    this.rollers[1].rotation.x = -time * 3.4;
    const blink = Math.floor(time * 1.6) % 2;
    this.lamps[0].material = this.lampMat[blink];
    this.lamps[1].material = this.lampMat[1 - blink];

    this.puffs.update(dt);
    this.chips.update(dt);

    this.shake *= Math.exp(-dt * 8);
    const sh = this.shake;
    this.placeCamera(camY, Math.sin(time * 71) * sh * 0.55, Math.sin(time * 57 + 1) * sh * 0.55);
    this.renderer.render(this.scene, this.camera);
  }

  private drawHero(i: number, sim: Simulation, prev: SimState, alpha: number, dt: number, time: number, ended = false): void {
    const cur = sim.s;
    const hero = this.heroes[i];
    const over = cur.status === 'over';
    if (over) this.overT[i] += dt;
    const t = this.overT[i];
    const x = lerp(prev.x, cur.x, alpha);
    let y = lerp(prev.y, cur.y, alpha);
    if (over && cur.cause !== 'pit') y -= Math.sin(Math.min(1, t / 0.5) * Math.PI) * 1.1 - Math.max(0, t - 0.25) ** 2 * 26;
    else if (over) y = cur.camY + FIELD_H + 0.75 + Math.sin(t * 34) * 0.07 * Math.max(0, 1 - t) + Math.min(0.8, t * 0.9);
    const hx = THREE.MathUtils.clamp(x, -HALF + 0.3, HALF - 0.3);
    hero.root.visible = true;
    hero.root.position.set(hx, -y, 0.2 - i * 0.12);
    this.heroXY[i].x = hx;
    this.heroXY[i].y = y;
    if (over) hero.root.rotation.z += dt * (cur.cause === 'pit' ? 2 : 7);
    const clear = cur.y - PLAYER_H - (cur.camY + CEILING_TEETH);
    hero.update(dt, {
      grounded: cur.ground >= 0,
      vx: cur.vx,
      vy: cur.vy,
      facing: cur.facing,
      time,
      invuln: cur.invuln,
      panic: THREE.MathUtils.clamp(1 - clear / 2.4, 0, 1),
      over,
    });

    // 落點影子：在正下方最近的平台上，幫助判斷會不會踩到
    this.placeShadow(this.shadows[i], sim, x, y, time, over);

    // 高速下落的白色尾巴
    if (cur.ground < 0 && cur.vy > 8.5 && !ended) {
      this.trail[i] -= dt;
      if (this.trail[i] <= 0) {
        this.trail[i] = this.quality === 'high' ? 0.035 : 0.08;
        this.puffs.emit({ color: 0xffffff, x: x + (Math.random() - 0.5) * 0.5, y: -y + 1.1, z: -0.2, max: 0.3, size: 0.1 });
      }
    }
  }

  private placeShadow(shadow: THREE.Mesh, sim: Simulation, x: number, y: number, time: number, over: boolean): void {
    const rows = sim.tower.rows;
    const s = sim.s;
    shadow.visible = false;
    if (over) return;
    for (let i = Math.max(0, sim.rowIndexAt(y - 0.05)); i < rows.length && rows[i].y < y + 7; i++) {
      if (rows[i].y < y - 0.06) continue;
      for (const p of rows[i].platforms) {
        if (!sim.isSolid(p) || p.id === s.ghost) continue;
        const px = platformX(p, time);
        if (Math.abs(x - px) > p.w / 2 + 0.2) continue;
        const h = rows[i].y - y;
        shadow.position.set(THREE.MathUtils.clamp(x, px - p.w / 2 + 0.2, px + p.w / 2 - 0.2), -rows[i].y + 0.02, 0.2);
        shadow.scale.setScalar(Math.max(0.55, 1 - h * 0.08));
        shadow.visible = true;
        return;
      }
    }
  }

  get stats(): { calls: number; tris: number; geometries: number; textures: number } {
    const i = this.renderer.info;
    return { calls: i.render.calls, tris: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures };
  }
}
