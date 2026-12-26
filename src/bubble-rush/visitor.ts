import * as THREE from 'three';
import { HouseDesign } from './houses';

type Ctx = CanvasRenderingContext2D;
type Kind = HouseDesign['id'];

/** 每間房子一位窗外的常客，圖一律朝右畫，往左走時由著色器翻面。 */
function draw(id: Kind, g: Ctx): void {
  const oval = (x: number, y: number, rx: number, ry: number, col: string, rot = 0): void => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, 0, 7);
    g.fill();
  };
  const poly = (col: string, ...p: number[]): void => {
    g.fillStyle = col;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.fill();
  };
  const line = (col: string, w: number, ...p: number[]): void => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  };
  const eye = (x: number, y: number, r = 6): void => { oval(x, y, r, r, '#17151c'); oval(x + r * 0.3, y - r * 0.35, r * 0.35, r * 0.35, '#fff'); };
  g.lineCap = g.lineJoin = 'round';
  switch (id) {
    case 'taiwan': // 橘貓
      line('#e08a35', 17, 52, 150, 28, 112, 40, 66);
      for (const x of [74, 98, 156, 178]) line('#d17b29', 19, x, 160, x + 4, 212);
      oval(124, 148, 76, 36, '#ec9a45');
      for (const x of [88, 112, 136]) line('#c96f22', 8, x, 117, x + 5, 142);
      poly('#ec9a45', 172, 94, 176, 48, 202, 74);
      poly('#ec9a45', 208, 74, 232, 50, 234, 96);
      oval(203, 104, 38, 33, '#f0a450');
      oval(214, 118, 19, 13, '#fff1dc');
      eye(196, 98, 7); eye(222, 98, 7);
      oval(213, 111, 5, 4, '#d8596a');
      break;
    case 'beach': // 海鷗
      poly('#c9d3dc', 96, 116, 40, 34, 150, 98);
      oval(126, 130, 66, 27, '#ffffff', -0.1);
      poly('#e4ebf0', 112, 122, 98, 26, 168, 116);
      poly('#3b4450', 98, 26, 104, 60, 118, 54);
      oval(192, 106, 25, 22, '#ffffff');
      poly('#f3a025', 212, 100, 246, 112, 212, 118);
      eye(198, 101, 5);
      break;
    case 'space': // 飛碟
      oval(128, 104, 46, 44, '#9fe8ff');
      oval(128, 104, 21, 25, '#7ed957');
      eye(119, 98, 6); eye(139, 98, 6);
      oval(128, 142, 106, 30, '#c3c9d8');
      oval(128, 134, 98, 20, '#e6eaf4');
      ['#ff5a6e', '#ffd23c', '#59e08a', '#ffd23c', '#ff5a6e'].forEach((c, i) => oval(52 + i * 38, 148, 9, 8, c));
      break;
    case 'japan': // 紅鶴：丹頂鶴
      line('#30343c', 7, 92, 150, 26, 176);
      poly('#f4f4f0', 110, 130, 60, 28, 160, 116);
      poly('#23262e', 60, 28, 72, 74, 98, 62);
      oval(124, 134, 54, 23, '#ffffff', -0.15);
      line('#30343c', 13, 166, 122, 200, 94, 218, 78);
      oval(222, 74, 15, 13, '#ffffff');
      oval(221, 63, 10, 6, '#e0322d');
      line('#c9a64e', 6, 235, 76, 253, 82);
      eye(226, 74, 3.5);
      break;
    case 'candy': // 熱氣球
      for (let i = 0; i < 5; i++) oval(128, 92, 72 - i * 17, 78, i % 2 ? '#ffffff' : '#ff6f9f');
      line('#8a5a3c', 4, 92, 158, 106, 204);
      line('#8a5a3c', 4, 164, 158, 150, 204);
      g.fillStyle = '#c98a55';
      g.fillRect(102, 200, 52, 34);
      break;
    case 'castle': // 小飛龍
      line('#4fb26a', 18, 84, 148, 42, 170, 16, 150);
      poly('#d9626c', 112, 120, 58, 26, 104, 52, 142, 32, 150, 116);
      oval(122, 142, 56, 32, '#5cc77a');
      oval(130, 154, 36, 18, '#f5e3a0');
      line('#5cc77a', 27, 164, 128, 190, 98);
      oval(202, 88, 30, 23, '#5cc77a');
      poly('#f5e3a0', 184, 70, 178, 42, 198, 66);
      eye(208, 80, 6);
      oval(226, 90, 3, 3, '#2d6b40');
      break;
    case 'haunted': // 幽靈
      g.fillStyle = '#f0edfb';
      g.beginPath();
      g.arc(136, 104, 58, Math.PI, 0);
      g.lineTo(194, 196);
      for (let i = 0; i < 4; i++) g.quadraticCurveTo(178 - i * 34, 164, 162 - i * 34, 206 - i * 6);
      g.closePath();
      g.fill();
      oval(126, 104, 9, 14, '#241a30'); oval(160, 104, 9, 14, '#241a30');
      oval(144, 136, 11, 15, '#241a30');
      break;
    default: // 木屋：貓頭鷹
      poly('#6d4a30', 110, 118, 44, 56, 84, 156);
      oval(136, 134, 46, 58, '#8a5f3e');
      oval(142, 150, 28, 36, '#e2c79c');
      poly('#6d4a30', 98, 92, 98, 56, 124, 80);
      poly('#6d4a30', 146, 80, 174, 56, 174, 92);
      oval(120, 102, 21, 21, '#fff4d6'); oval(156, 102, 21, 21, '#fff4d6');
      eye(123, 102, 11); eye(159, 102, 11);
      poly('#f0a030', 131, 110, 146, 110, 138, 128);
  }
}

/** 會走路的貼著窗台，會飛的在半空；數值是窗戶貼圖座標。 */
const PATH: Partial<Record<Kind, { y: number; size: number; bob: number }>> = {
  taiwan: { y: 0.27, size: 0.36, bob: 0.008 },
  haunted: { y: 0.5, size: 0.36, bob: 0.045 },
  candy: { y: 0.6, size: 0.34, bob: 0.02 },
};

/**
 * 直接在窗戶玻璃的著色器裡合成，天生就被窗框裁切，也不增加 draw call。
 * 走到中間會停下來看一下玩家。
 */
export class Visitor {
  private readonly tex: THREE.CanvasTexture;
  private readonly u;
  private readonly path;
  private wait: number;
  private t = -1;
  private dir = 1;

  constructor(id: Kind, pane: THREE.MeshBasicMaterial, first: number) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    draw(id, c.getContext('2d')!);
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.path = PATH[id] ?? { y: 0.6, size: 0.32, bob: 0.03 };
    this.wait = first;
    this.u = { uGuest: { value: this.tex }, uAt: { value: new THREE.Vector4(-9, 0, this.path.size, 1) } };
    pane.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uGuest; uniform vec4 uAt;')
        .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec2 q = (vMapUv - uAt.xy) / uAt.z;
  q.x *= uAt.w;
  q += 0.5;
  vec4 guest = texture2D(uGuest, clamp(q, 0.0, 1.0));
  float inside = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, guest.rgb, guest.a * inside);
}`);
    };
    pane.customProgramCacheKey = () => 'bubble-pane';
  }

  /** 立刻叫訪客出來，例如連擊加成時。 */
  summon(): void {
    if (this.t < 0) this.wait = 0;
  }

  update(dt: number): void {
    if (this.t < 0) {
      this.wait -= dt;
      if (this.wait > 0) return;
      this.t = 0;
      this.dir = -this.dir;
    }
    this.t += dt / 6;
    if (this.t >= 1) {
      this.t = -1;
      this.wait = 7 + Math.random() * 8;
      this.u.uAt.value.x = -9;
      return;
    }
    // 三次曲線：兩端快、中間慢，看起來像停下來張望
    const s = this.t * 2 - 1;
    const x = 0.5 + this.dir * (s * s * s * 0.62 + s * 0.12);
    this.u.uAt.value.set(x, this.path.y + Math.sin(this.t * 34) * this.path.bob, this.path.size, this.dir);
  }

  dispose(): void {
    this.tex.dispose();
  }
}
