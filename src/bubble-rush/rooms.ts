import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SeededRng } from '../engine/prng';
import { HouseDesign } from './houses';
import { Mood } from './shells';
import { Visitor } from './visitor';

export const WALL_Z = -8;
const PX = 64; // 牆面貼圖：每單位長度的像素
const WALL_W = 32;
const WALL_H = 16;

type Ctx = CanvasRenderingContext2D;

export interface Room {
  group: THREE.Group;
  visitor: Visitor;
  dispose(): void;
}

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function shade(hex: string, k: number): string {
  const c = new THREE.Color(hex);
  return `#${(k >= 0 ? c.lerp(new THREE.Color('#fff'), k) : c.lerp(new THREE.Color('#000'), -k)).getHexString()}`;
}

/** 木紋／金屬／磨石子桌面，直接把顏色畫進貼圖。 */
function deskTexture(h: HouseDesign, rng: SeededRng): HTMLCanvasElement {
  const [c, g] = canvas(1024, 1024);
  const base = h.colors[3];
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 1024);
  if (h.id === 'taiwan' || h.id === 'candy') {
    // 磨石子／彩糖粒
    const chips = h.id === 'candy' ? ['#ff7fa9', '#66c7f0', '#ffd23c', '#8ad8a0'] : ['#f1ece0', '#4c5a52', '#c08a5c', '#d8d3c5'];
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = chips[i % 4];
      g.save();
      g.translate(rng.range(0, 1024), rng.range(0, 1024));
      g.rotate(rng.range(0, 6.3));
      if (h.id === 'candy') g.fillRect(-9, -2.5, i % 4 ? 0 : 18, 5);
      else g.fillRect(-4, -3, rng.range(4, 13), rng.range(3, 9));
      g.restore();
    }
    return c;
  }
  if (h.id === 'space') {
    g.strokeStyle = shade(base, -0.35);
    g.lineWidth = 6;
    for (let i = 0; i < 4; i++) g.strokeRect((i % 2) * 512 + 3, Math.floor(i / 2) * 512 + 3, 506, 506);
    g.fillStyle = shade(base, 0.35);
    for (let i = 0; i < 16; i++) {
      g.beginPath();
      g.arc(Math.floor(i / 4) % 2 * 512 + (i % 2 ? 480 : 32), Math.floor(i / 8) * 512 + (i % 4 > 1 ? 480 : 32), 8, 0, 7);
      g.fill();
    }
    return c;
  }
  for (let p = 0; p < 4; p++) {
    g.fillStyle = shade(base, rng.range(-0.1, 0.08));
    g.fillRect(0, p * 256, 1024, 256);
    for (let i = 0; i < 46; i++) {
      g.strokeStyle = shade(base, rng.range(-0.28, 0.06));
      g.globalAlpha = 0.35;
      g.lineWidth = rng.range(1, 3.5);
      const y = p * 256 + rng.range(6, 250);
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(340, y + rng.range(-9, 9), 680, y + rng.range(-9, 9), 1024, y);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = shade(base, -0.5);
    g.fillRect(0, p * 256, 1024, 4);
  }
  return c;
}

function wallTexture(h: HouseDesign, rng: SeededRng): HTMLCanvasElement {
  const W = WALL_W * PX, H = WALL_H * PX;
  const [c, g] = canvas(W, H);
  const [a, b] = h.colors;
  const blocks = (bw: number, bh: number, gap: number, mortar: string, vary: number): void => {
    g.fillStyle = mortar;
    g.fillRect(0, 0, W, H);
    for (let r = 0; r * bh < H; r++) {
      for (let x = (r % 2) * -bw / 2; x < W; x += bw) {
        g.fillStyle = shade(a, rng.range(-vary, vary));
        g.beginPath();
        g.roundRect(x + gap, r * bh + gap, bw - gap * 2, bh - gap * 2, gap * 1.5);
        g.fill();
      }
    }
  };
  switch (h.id) {
    case 'taiwan':
      blocks(72, 30, 2, b, 0.16);
      break;
    case 'castle':
      blocks(150, 82, 3, shade(b, -0.3), 0.12);
      break;
    case 'beach':
      for (let x = 0, i = 0; x < W; x += 80, i++) {
        g.fillStyle = i % 2 ? a : b;
        g.fillRect(x, 0, 80, H);
        g.fillStyle = '#0003';
        g.fillRect(x, 0, 4, H);
      }
      break;
    case 'haunted':
      for (let x = 0, i = 0; x < W; x += 58, i++) {
        g.fillStyle = i % 2 ? a : b;
        g.fillRect(x, 0, 58, H);
        g.fillStyle = shade(a, 0.18);
        if (i % 2) for (let y = 30; y < H; y += 96) { g.beginPath(); g.ellipse(x + 29, y, 8, 17, 0, 0, 7); g.fill(); }
      }
      break;
    case 'candy':
      g.fillStyle = a;
      g.fillRect(0, 0, W, H);
      g.fillStyle = b;
      for (let y = 0, r = 0; y < H + 40; y += 62, r++) for (let x = (r % 2) * 62; x < W; x += 124) { g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); }
      break;
    case 'space':
      g.fillStyle = b;
      g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 170) for (let x = 0; x < W; x += 256) {
        g.fillStyle = shade(a, rng.range(-0.08, 0.08));
        g.beginPath();
        g.roundRect(x + 5, y + 5, 246, 160, 20);
        g.fill();
        g.fillStyle = b;
        for (const [dx, dy] of [[24, 24], [232, 24], [24, 146], [232, 146]]) { g.beginPath(); g.arc(x + dx, y + dy, 6, 0, 7); g.fill(); }
      }
      break;
    default: // 京都土牆、木屋（木頭另外用圓木做）
      g.fillStyle = a;
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = i % 2 ? '#ffffff16' : '#00000012';
        g.fillRect(rng.range(0, W), rng.range(0, H), rng.range(1, 7), rng.range(1, 3));
      }
  }
  return c;
}

const SKY: Record<Mood, readonly [string, string]> = { day: ['#5db4ee', '#dff3ff'], sunset: ['#6b4a9a', '#ffb06a'], night: ['#0b1238', '#33407d'] };

/** 窗外風景：每間房子一種景，天色跟著時段走。 */
function viewTexture(h: HouseDesign, mood: Mood, rng: SeededRng): HTMLCanvasElement {
  const S = 512;
  const [c, g] = canvas(S, S);
  const dot = (x: number, y: number, r: number, col: string): void => {
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  const hills = (y: number, amp: number, col: string, spiky = false): void => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, S);
    const o = rng.range(0, 6);
    for (let x = 0; x <= S; x += spiky ? 42 : 8) g.lineTo(x, y + (spiky ? rng.range(-amp, amp) : Math.sin(x / 70 + o) * amp));
    g.lineTo(S, S);
    g.fill();
  };
  const dim = { day: 0, sunset: -0.3, night: -0.65 }[mood];
  const [top, bottom] = h.id === 'space' ? ['#05060f', '#141a40'] : SKY[mood];
  const grad = g.createLinearGradient(0, 0, 0, S * 0.8);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  if (mood === 'night' || h.id === 'space') for (let i = 0; i < 130; i++) dot(rng.range(0, S), rng.range(0, S * (h.id === 'space' ? 1 : 0.65)), rng.range(0.7, 2.4), '#fff');
  if (h.id !== 'space') {
    if (mood === 'day') for (let i = 0; i < 4; i++) { const x = rng.range(20, 480), y = rng.range(50, 200); for (let k = 0; k < 5; k++) dot(x + k * 20 - 40, y - (k % 2) * 13, 24, '#ffffffd8'); }
    else dot(rng.range(130, 380), mood === 'night' ? 130 : 265, 44, mood === 'night' ? '#fff3c4' : '#fff0b0');
  }
  switch (h.id) {
    case 'space': {
      const p = ['#e88a4a', '#5fb3e6', '#c26fd0'][rng.int(0, 2)];
      dot(290, 300, 122, p);
      g.save();
      g.beginPath();
      g.arc(290, 300, 122, 0, 7);
      g.clip();
      for (let i = 0; i < 6; i++) { g.fillStyle = shade(p, i % 2 ? 0.25 : -0.2); g.fillRect(150, 200 + i * 38, 290, 15); }
      g.restore();
      g.strokeStyle = '#ffe3b8';
      g.lineWidth = 11;
      g.beginPath();
      g.ellipse(290, 300, 205, 42, -0.3, -0.35, Math.PI + 0.35);
      g.stroke();
      dot(95, 110, 26, '#d8dbe6');
      break;
    }
    case 'beach':
      g.fillStyle = shade('#1f9dc4', dim);
      g.fillRect(0, 300, S, 212);
      g.strokeStyle = '#ffffff90';
      g.lineWidth = 4;
      for (let i = 0; i < 16; i++) { const x = rng.range(0, 460), y = rng.range(315, 430); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 46, y); g.stroke(); }
      hills(452, 9, shade('#f2dba4', dim));
      g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(330, 300); g.lineTo(330, 205); g.lineTo(385, 292); g.fill();
      g.fillStyle = '#d9483b';
      g.fillRect(298, 300, 92, 17);
      break;
    case 'taiwan':
      hills(300, 34, shade('#5f9a86', dim));
      for (let i = 0; i < 8; i++) {
        const y = rng.range(300, 390);
        g.fillStyle = shade(['#c9b79c', '#b46a4e', '#9aa7a5'][i % 3], dim);
        g.fillRect(i * 66 - 8, y, 62, S);
        for (let k = 0; k < 6; k++) { g.fillStyle = mood === 'day' ? '#4d6270' : '#ffd878'; g.fillRect(i * 66 + (k % 2) * 25, y + 14 + Math.floor(k / 2) * 38, 15, 20); }
      }
      break;
    case 'japan':
      g.fillStyle = shade('#6f86ad', dim);
      g.beginPath(); g.moveTo(40, 410); g.lineTo(215, 185); g.lineTo(297, 185); g.lineTo(472, 410); g.fill();
      g.fillStyle = shade('#ffffff', dim * 0.4);
      g.beginPath(); g.moveTo(215, 185); g.lineTo(297, 185); g.lineTo(342, 243); g.lineTo(300, 229); g.lineTo(256, 252); g.lineTo(210, 229); g.lineTo(170, 243); g.fill();
      hills(410, 14, shade('#6b8f5e', dim));
      for (let i = 0; i < 80; i++) dot(rng.range(0, 1) ** 2 * 250, rng.range(0, 1) ** 2 * 250, rng.range(6, 16), shade(i % 2 ? '#ffc2d8' : '#ff9fc0', dim * 0.6));
      break;
    case 'candy':
      hills(330, 30, shade('#ffc2dc', dim));
      hills(400, 24, shade('#b6ecd2', dim));
      ['#ff6f9f', '#69c3f0', '#ffc93c'].forEach((col, i) => { g.fillStyle = '#fff'; g.fillRect(105 + i * 140, 300, 10, 160); dot(110 + i * 140, 290, 40, shade(col, dim)); dot(110 + i * 140, 290, 20, '#ffffffb0'); });
      break;
    case 'castle':
      hills(340, 40, shade('#7fa86e', dim));
      g.fillStyle = shade('#efe3f2', dim);
      for (const [x, y, w] of [[170, 270, 44], [230, 220, 56], [300, 280, 44]]) {
        g.fillRect(x, y, w, 170);
        g.save();
        g.fillStyle = shade('#d85f86', dim);
        g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + w / 2, y - 72); g.lineTo(x + w + 9, y); g.fill();
        g.restore();
      }
      hills(430, 18, shade('#5c8a55', dim));
      break;
    default: // 森林、鬼屋
      hills(330, 40, shade(h.id === 'haunted' ? '#594a80' : '#8fb0c0', dim), true);
      for (let i = 0; i < 15; i++) {
        const x = rng.range(0, S), y = rng.range(330, 400), k = rng.range(0.7, 1.3);
        g.fillStyle = shade(h.id === 'haunted' ? '#2c2440' : '#2f6b4a', dim + rng.range(-0.1, 0.1));
        for (let t = 0; t < 3; t++) { g.beginPath(); g.moveTo(x, y - 105 * k + t * 34); g.lineTo(x - (24 + t * 13) * k, y + t * 40); g.lineTo(x + (24 + t * 13) * k, y + t * 40); g.fill(); }
      }
      hills(450, 12, shade(h.id === 'haunted' ? '#3a3050' : '#f4f8fb', dim));
      if (h.id === 'haunted') for (let i = 0; i < 6; i++) {
        const x = rng.range(60, 450), y = rng.range(60, 260);
        g.fillStyle = '#0a0712';
        g.beginPath(); g.moveTo(x, y + 7); g.quadraticCurveTo(x - 12, y - 7, x - 30, y - 8); g.quadraticCurveTo(x - 20, y + 4, x - 20, y + 10); g.quadraticCurveTo(x - 9, y + 3, x, y + 15); g.quadraticCurveTo(x + 9, y + 3, x + 20, y + 10); g.quadraticCurveTo(x + 20, y + 4, x + 30, y - 8); g.quadraticCurveTo(x + 12, y - 7, x, y + 7); g.fill();
      }
  }
  return c;
}

export function buildRoom(h: HouseDesign, mood: Mood, seed: number): Room {
  const rng = new SeededRng(seed);
  const group = new THREE.Group();
  const owned: { dispose(): void }[] = [];
  const tex = (c: HTMLCanvasElement): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    owned.push(t);
    return t;
  };
  const std = (color: THREE.ColorRepresentation, roughness = 0.6, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, ...extra });
    owned.push(m);
    return m;
  };
  const glow = (color: THREE.ColorRepresentation, k: number): THREE.MeshStandardMaterial => std(color, 0.5, { emissive: color, emissiveIntensity: k });
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group): THREE.Mesh => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    owned.push(g);
    parent.add(o);
    return o;
  };
  const box = (w: number, hh: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D): THREE.Mesh =>
    put(new RoundedBoxGeometry(w, hh, d, 2, Math.min(w, hh, d) * 0.18), m, x, y, z, parent);
  const cyl = (r: number, len: number, m: THREE.Material, x: number, y: number, z: number, r2 = r): THREE.Mesh =>
    put(new THREE.CylinderGeometry(r2, r, len, 24), m, x, y, z);
  const ball = (r: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => put(new THREE.SphereGeometry(r, 28, 20), m, x, y, z);

  const [wallCol, wallCol2, trimCol] = h.colors;
  const trim = std(trimCol, 0.5);
  const Z = WALL_Z;

  // 桌面
  const dt = tex(deskTexture(h, rng));
  dt.wrapS = dt.wrapT = THREE.RepeatWrapping;
  dt.repeat.set(6, 6);
  const desk = put(new THREE.PlaneGeometry(60, 60), std('#fff', h.id === 'space' ? 0.35 : 0.55, { map: dt, metalness: h.id === 'space' ? 0.3 : 0 }), 0, 0, Z + 30);
  desk.rotation.x = -Math.PI / 2;
  desk.castShadow = false;

  // 牆
  const wall = put(new THREE.PlaneGeometry(WALL_W, WALL_H), std('#fff', 0.85, { map: tex(wallTexture(h, rng)) }), 0, WALL_H / 2, Z);
  wall.castShadow = false;
  if (h.id === 'cabin') {
    for (let i = 0; i < 15; i++) {
      const log = cyl(0.5, WALL_W, std(shade(i % 2 ? wallCol : wallCol2, rng.range(-0.08, 0.08)), 0.85), 0, 0.42 + i * 0.9, Z);
      log.rotation.z = Math.PI / 2;
    }
  }
  box(WALL_W, 0.5, 0.25, h.id === 'space' ? glow(trimCol, 0.9) : trim, 0, 0.25, Z + (h.id === 'cabin' ? 0.55 : 0.12));

  // 窗
  const wz = Z + (h.id === 'cabin' ? 0.5 : 0.04);
  const kind = h.id === 'japan' || h.id === 'space' || h.id === 'candy' ? 'round' : h.id === 'castle' || h.id === 'haunted' ? 'arch' : 'rect';
  const cy = 3.3;
  const half = 2.1;
  const outline = new THREE.Shape();
  if (kind === 'round') outline.absarc(0, 0, half, 0, Math.PI * 2);
  else if (kind === 'arch') { outline.moveTo(-half * 0.85, -half); outline.lineTo(half * 0.85, -half); outline.lineTo(half * 0.85, 0.35); outline.absarc(0, 0.35, half * 0.85, 0, Math.PI); outline.closePath(); }
  else { outline.moveTo(-half * 1.25, -half * 0.95); outline.lineTo(half * 1.25, -half * 0.95); outline.lineTo(half * 1.25, half * 0.95); outline.lineTo(-half * 1.25, half * 0.95); outline.closePath(); }
  const paneGeo = new THREE.ShapeGeometry(outline, 40);
  const p = paneGeo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / (half * 2.6) + 0.5; uv[i * 2 + 1] = p.getY(i) / (half * 2.6) + 0.5; }
  paneGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const paneMat = new THREE.MeshBasicMaterial({ map: tex(viewTexture(h, mood, rng)), fog: false });
  const visitor = new Visitor(h.id, paneMat, rng.range(3, 7));
  owned.push(paneMat, visitor);
  const pane = put(paneGeo, paneMat, 0, cy, wz);
  pane.castShadow = pane.receiveShadow = false;
  const path = new THREE.CatmullRomCurve3(outline.getSpacedPoints(120).slice(0, -1).map((q) => new THREE.Vector3(q.x, q.y, 0)), true, 'catmullrom', 0);
  put(new THREE.TubeGeometry(path, 160, 0.2, 10, true), trim, 0, cy, wz + 0.08);
  if (h.id === 'taiwan') {
    // 鐵窗花：菱形格＋圓圈
    const iron = std(shade(trimCol, 0.12), 0.4, { metalness: 0.4 });
    for (let i = -2; i <= 2; i++) box(0.07, 3.9, 0.07, iron, i * 0.88, cy, wz + 0.2);
    for (let r = -1; r <= 1; r++) {
      box(5.1, 0.07, 0.07, iron, 0, cy + r * 1.3, wz + 0.2);
      for (let i = -2; i < 2; i++) put(new THREE.TorusGeometry(0.33, 0.035, 8, 28), iron, i * 0.88 + 0.44, cy + r * 1.3, wz + 0.24);
    }
  } else if (h.id !== 'space') {
    box(0.13, half * 1.95, 0.12, trim, 0, cy, wz + 0.06);
    box(half * (kind === 'rect' ? 2.4 : 1.9) * (kind === 'arch' ? 0.88 : 1), 0.13, 0.12, trim, 0, cy, wz + 0.06);
  }
  if (kind !== 'round') box(6, 0.22, 0.7, trim, 0, cy - half - 0.1, wz + 0.3);

  // 擺設：左右各一組
  const sides = [-1, 1];
  const picture = (x: number, y: number, w: number, hh: number, paint: (g: Ctx) => void): void => {
    const [c, g] = canvas(256, Math.round((256 * hh) / w));
    paint(g);
    box(w + 0.24, hh + 0.24, 0.14, trim, x, y, wz + 0.1);
    put(new THREE.PlaneGeometry(w, hh), std('#fff', 0.8, { map: tex(c) }), x, y, wz + 0.19).castShadow = false;
  };
  switch (h.id) {
    case 'taiwan':
      for (const s of sides) {
        const lamp = ball(0.72, glow('#e0301e', mood === 'day' ? 0.35 : 0.9), s * 4.1, 3.5, Z + 1);
        lamp.scale.y = 0.82;
        for (const y of [2.92, 4.08]) cyl(0.3, 0.16, std('#e8b33c', 0.35, { metalness: 0.5 }), s * 4.1, y, Z + 1);
        cyl(0.05, 0.7, std('#e8b33c'), s * 4.1, 2.5, Z + 1, 0.13);
        cyl(0.025, 9, std('#3a2a20'), s * 4.1, 8.6, Z + 1);
      }
      picture(6.6, 3.4, 1.7, 1.7, (g) => {
        g.fillStyle = '#d4271c';
        g.fillRect(0, 0, 256, 256);
        g.fillStyle = '#ffd34d';
        g.font = '900 180px "Noto Sans TC", "Noto Sans CJK TC", serif';
        g.textAlign = 'center';
        g.fillText('春', 128, 194);
      });
      break;
    case 'japan':
      for (const x of [-8.6, -3.4, 3.4, 8.6]) box(0.34, WALL_H, 0.3, trim, x, WALL_H / 2, Z + 0.15);
      box(WALL_W, 0.34, 0.32, trim, 0, 6.1, Z + 0.16);
      for (const s of sides) {
        // 障子門
        box(4.7, 5.7, 0.06, glow('#fff3da', mood === 'night' ? 0.55 : 0.15), s * 6, 3.1, Z + 0.08);
        for (let i = 0; i < 4; i++) box(0.08, 5.7, 0.1, trim, s * 6 - 1.8 + i * 1.2, 3.1, Z + 0.13);
        for (let i = 0; i < 5; i++) box(4.7, 0.08, 0.1, trim, s * 6, 1 + i * 1.1, Z + 0.13);
        box(0.95, 1.9, 0.95, glow('#ffdca0', mood === 'day' ? 0.3 : 0.95), s * 4, 1.05, Z + 1.2);
        for (const y of [0.1, 2.05]) box(1.08, 0.14, 1.08, trim, s * 4, y, Z + 1.2);
      }
      break;
    case 'candy':
      for (const s of sides) {
        for (let i = 0; i < 3; i++) {
          const x = s * (3.7 + i * 1.7), y = 2.5 + ((i * 7) % 3) * 0.65;
          cyl(0.09, y, std('#fff'), x, y / 2, Z + 0.9);
          const col = ['#ff5f93', '#56bdf0', '#ffc52e', '#8d6be0', '#5fcf9a'][rng.int(0, 4)];
          for (let r = 0; r < 4; r++) {
            const ring = put(new THREE.TorusGeometry(0.16 + r * 0.2, 0.13, 12, 40), std(r % 2 ? '#fff' : col, 0.2), x, y + 0.5, Z + 0.9);
            ring.scale.z = 1.3;
          }
        }
      }
      for (let i = -9; i <= 9; i++) ball(0.62, std('#fff', 0.3), i * 0.95, 6.5 - (i % 2 ? 0.28 : 0), Z + 0.2).scale.set(1, 1.3, 0.6);
      break;
    case 'cabin':
      for (const s of sides) {
        box(3, 0.18, 0.9, trim, s * 4.9, 2.1, Z + 0.95);
        for (let i = 0; i < 5; i++) box(0.3, rng.range(1, 1.5), 0.7, std(['#c4503f', '#e0a63a', '#4f7f74', '#4a6791'][rng.int(0, 3)], 0.7), s * 4.9 - 1 + i * 0.36, 2.8, Z + 0.95);
        cyl(0.3, 0.75, glow('#ffc766', mood === 'day' ? 0.4 : 1.3), s * 4.9 + 1.05, 2.6, Z + 1);
        cyl(0.36, 0.14, std('#2a2421', 0.4), s * 4.9 + 1.05, 3.05, Z + 1, 0.12);
      }
      for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; ball(0.23, std(i % 6 ? '#3f7a45' : '#d23b30', 0.8), 5 + Math.cos(a) * 0.8, 4.8 + Math.sin(a) * 0.8, Z + 0.75); }
      break;
    case 'space':
      for (const s of sides) {
        box(3, 1.9, 0.4, std(shade(wallCol2, -0.35), 0.4), s * 5, 2, Z + 0.25);
        for (let i = 0; i < 12; i++) {
          const c = ['#ff5a4a', '#48e0a0', '#ffd24a', '#55b8ff'][rng.int(0, 3)];
          put(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 20), glow(c, 0.8), s * 5 - 1.05 + (i % 4) * 0.7, 1.45 + Math.floor(i / 4) * 0.55, Z + 0.5).rotation.x = Math.PI / 2;
        }
        const pipe = cyl(0.24, WALL_H, std('#aeb7c2', 0.25, { metalness: 0.9 }), s * 3.05, WALL_H / 2, Z + 0.35);
        pipe.castShadow = true;
        box(3.4, 0.14, 0.12, glow(trimCol, 1), s * 5, 3.5, Z + 0.1);
      }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; ball(0.1, std('#dfe5ec', 0.2, { metalness: 0.9 }), Math.cos(a) * 2.1, cy + Math.sin(a) * 2.1, wz + 0.26); }
      break;
    case 'beach': {
      const buoy = new THREE.Group();
      for (let i = 0; i < 8; i++) put(new THREE.TorusGeometry(0.82, 0.27, 16, 12, Math.PI / 4), std(i % 2 ? '#fff' : '#e2473a', 0.45), 0, 0, 0, buoy).rotation.z = (i * Math.PI) / 4;
      buoy.position.set(-4.7, 3, Z + 0.35);
      group.add(buoy);
      const board = ball(1, std(['#ffcf3f', '#ff8f70', '#57c7c0'][rng.int(0, 2)], 0.25), 4.6, 3, Z + 0.7);
      board.scale.set(0.85, 3.1, 0.14);
      board.rotation.z = -0.1;
      const stripe = ball(1, std('#fff', 0.25), 4.6, 3, Z + 0.76);
      stripe.scale.set(0.2, 3, 0.14);
      stripe.rotation.z = -0.1;
      for (let i = 0; i < 4; i++) { const st = put(new THREE.ConeGeometry(0.32, 0.5, 5), std('#ff9a6b', 0.8), 6.6, 1.6 + i * 1.1, Z + 0.2); st.rotation.x = Math.PI / 2; }
      break;
    }
    case 'castle':
      for (const s of sides) {
        const flag = new THREE.Shape([[-0.85, 2], [0.85, 2], [0.85, -1.2], [0, -2], [-0.85, -1.2]].map(([x, y]) => new THREE.Vector2(x, y)));
        put(new THREE.ExtrudeGeometry(flag, { depth: 0.06, bevelEnabled: false }), std(['#a8324a', '#39579e', '#7a3f97'][rng.int(0, 2)], 0.9), s * 6.4, 3.5, Z + 0.1);
        put(new THREE.OctahedronGeometry(0.42), std('#f0c552', 0.3, { metalness: 0.5 }), s * 6.4, 3.7, Z + 0.2).scale.z = 0.3;
        cyl(0.1, 1.5, std('#4a3022'), s * 3.6, 2.4, Z + 0.6, 0.19);
        ball(0.33, glow('#ff9a2e', 1.5), s * 3.6, 3.45, Z + 0.6).scale.y = 1.5;
        ball(0.17, glow('#ffe08a', 2), s * 3.6, 3.35, Z + 0.88).scale.y = 1.5;
      }
      break;
    case 'haunted':
      for (const s of sides) {
        const g = new THREE.Group();
        const skin = std('#f07a1c', 0.5);
        for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; put(new THREE.SphereGeometry(0.75, 20, 16), skin, Math.cos(a) * 0.42, 0.85, Math.sin(a) * 0.42, g).scale.set(0.8, 1.12, 0.8); }
        put(new THREE.CylinderGeometry(0.1, 0.17, 0.5, 10), std('#4f6b2c'), 0, 1.85, 0, g).rotation.z = 0.2;
        const face = glow('#ffd23c', 1.4);
        for (const e of sides) put(new THREE.ConeGeometry(0.2, 0.34, 3), face, e * 0.36, 1.14, 0.97, g).scale.z = 0.4;
        for (let i = -2; i <= 2; i++) put(new THREE.BoxGeometry(0.2, 0.2, 0.12), face, i * 0.2, 0.62 + Math.abs(i) * 0.08, 1.02, g).rotation.z = Math.PI / 4;
        g.position.set(s * rng.range(3.8, 4.6), 0, Z + 1.5);
        g.scale.setScalar(rng.range(0.85, 1.15));
        g.rotation.y = -s * 0.25;
        group.add(g);
        for (let i = 0; i < 3; i++) {
          const x = s * (5.9 + i * 0.6), y = 1 + ((i * 2) % 3) * 0.45;
          cyl(0.19, y, std('#efe6cf', 0.7), x, y / 2, Z + 1.1);
          ball(0.11, glow('#ffb347', 2), x, y + 0.2, Z + 1.1).scale.y = 1.7;
        }
      }
      picture(5.3, 4.1, 1.5, 1.9, (g) => {
        g.fillStyle = '#241a30';
        g.fillRect(0, 0, 256, 324);
        g.fillStyle = '#e9e6f5';
        g.beginPath(); g.arc(128, 140, 72, Math.PI, 0); g.lineTo(200, 270);
        for (let i = 0; i < 3; i++) g.quadraticCurveTo(188 - i * 48, 236, 152 - i * 48, 270);
        g.closePath(); g.fill();
        g.fillStyle = '#241a30';
        g.beginPath(); g.ellipse(102, 140, 11, 17, 0, 0, 7); g.ellipse(154, 140, 11, 17, 0, 0, 7); g.ellipse(128, 184, 13, 18, 0, 0, 7); g.fill();
      });
      break;
  }
  return { group, visitor, dispose: () => owned.forEach((o) => o.dispose()) };
}
