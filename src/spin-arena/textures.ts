import * as THREE from 'three';
import { Rng } from './rng';

/** All surfaces are drawn at runtime; the game ships no image files. */
function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

function toTexture(c: HTMLCanvasElement, color: boolean, repeat = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

function normalFromHeight(h: Float32Array, size: number, strength: number, repeat: number): THREE.CanvasTexture {
  const [c, g] = canvas(size);
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const l = h[y * size + ((x + size - 1) % size)];
    const r = h[y * size + ((x + 1) % size)];
    const u = h[((y + size - 1) % size) * size + x];
    const d = h[((y + 1) % size) * size + x];
    const nx = (l - r) * strength;
    const ny = (d - u) * strength;
    const inv = 1 / Math.hypot(nx, ny, 1);
    const i = (y * size + x) * 4;
    img.data[i] = (nx * inv * 0.5 + 0.5) * 255;
    img.data[i + 1] = (ny * inv * 0.5 + 0.5) * 255;
    img.data[i + 2] = (inv * 0.5 + 0.5) * 255;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return toTexture(c, false, repeat);
}

/** Overlapping shallow dimples, like a gong beaten by hand. */
export function hammeredNormal(repeat: number): THREE.CanvasTexture {
  const size = 256;
  const h = new Float32Array(size * size);
  const rng = new Rng(77);
  for (let k = 0; k < 210; k++) {
    const cx = rng.next() * size;
    const cy = rng.next() * size;
    const rad = rng.range(11, 24);
    for (let y = -Math.ceil(rad); y <= rad; y++) for (let x = -Math.ceil(rad); x <= rad; x++) {
      const q = (x * x + y * y) / (rad * rad);
      if (q >= 1) continue;
      const i = ((Math.floor(cy + y) + size) % size) * size + ((Math.floor(cx + x) + size) % size);
      h[i] = h[i] * q + (q - 1) * (1 - q) * rad * 0.09;
    }
  }
  return normalFromHeight(h, size, 1.5, repeat);
}

/** Sand-cast grain for iron and stone. */
export function castNormal(repeat: number): THREE.CanvasTexture {
  const size = 256;
  const rng = new Rng(12);
  let h = new Float32Array(size * size).map(() => rng.next());
  for (let pass = 0; pass < 2; pass++) {
    const n = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let s = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += h[((y + j + size) % size) * size + ((x + i + size) % size)];
      n[y * size + x] = s / 9;
    }
    h = n;
  }
  return normalFromHeight(h, size, 3, repeat);
}

export function woodMap(light: string, dark: string, seed: number): THREE.CanvasTexture {
  const [c, g] = canvas(512);
  g.fillStyle = light;
  g.fillRect(0, 0, 512, 512);
  const rng = new Rng(seed);
  for (let i = 0; i < 190; i++) {
    const y = rng.next() * 512;
    g.strokeStyle = dark;
    g.globalAlpha = rng.range(0.05, 0.3);
    g.lineWidth = rng.range(0.6, 3.4);
    const amp = rng.range(1, 7);
    const ph = rng.range(0, 6);
    g.beginPath();
    for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin((x / 512) * Math.PI * 2 + ph) * amp);
    g.stroke();
  }
  return toTexture(c, true);
}

function ring(g: CanvasRenderingContext2D, r: number, w: number, style: string, alpha = 1): void {
  g.globalAlpha = alpha;
  g.strokeStyle = style;
  g.lineWidth = w;
  g.beginPath();
  g.arc(512, 512, r, 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = 1;
}

/** Temple meander border drawn around a circle. */
function meander(g: CanvasRenderingContext2D, r: number, h: number, count: number, style: string, w: number): void {
  g.strokeStyle = style;
  g.lineWidth = w;
  g.lineJoin = 'miter';
  const step = (Math.PI * 2) / count;
  const pt = (a: number, d: number) => [512 + Math.cos(a) * (r + d), 512 + Math.sin(a) * (r + d)] as const;
  for (let i = 0; i < count; i++) {
    const a = i * step;
    const path: [number, number][] = [[0, 0], [0, 1], [0.8, 1], [0.8, 0.28], [0.36, 0.28], [0.36, 0.64], [0.56, 0.64]];
    g.beginPath();
    path.forEach(([u, v], k) => {
      const p = pt(a + u * step, v * h);
      if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]);
    });
    g.stroke();
  }
}

export type FloorKind = 'bowl' | 'gates' | 'drums';

export function floorMap(kind: FloorKind): THREE.CanvasTexture {
  const [c, g] = canvas(1024);
  const rng = new Rng(kind.length * 31 + 5);
  if (kind === 'bowl') {
    const grd = g.createRadialGradient(512, 512, 40, 512, 512, 512);
    grd.addColorStop(0, '#f2c47a'); grd.addColorStop(0.45, '#e8b155'); grd.addColorStop(0.8, '#b57c38'); grd.addColorStop(1, '#7a4f25');
    g.fillStyle = grd; g.fillRect(0, 0, 1024, 1024);
    meander(g, 404, 44, 40, '#3c2210', 6);
    ring(g, 394, 5, '#3c2210'); ring(g, 458, 5, '#3c2210');
    ring(g, 150, 4, '#6b4118', 0.8); ring(g, 162, 2, '#6b4118', 0.8);
  } else if (kind === 'gates') {
    const grd = g.createRadialGradient(512, 512, 60, 512, 512, 512);
    grd.addColorStop(0, '#75808a'); grd.addColorStop(0.7, '#56616c'); grd.addColorStop(1, '#3c444e');
    g.fillStyle = grd; g.fillRect(0, 0, 1024, 1024);
    ring(g, 176, 12, '#e6dcc4', 0.85); ring(g, 420, 7, '#e6dcc4', 0.6);
    for (const a of [Math.PI / 2, (Math.PI * 7) / 6, (Math.PI * 11) / 6]) {
      g.save();
      g.translate(512, 512);
      g.rotate(a);
      g.fillStyle = '#d6452b';
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 512, -0.31, 0.31); g.arc(0, 0, 432, 0.31, -0.31, true); g.fill();
      g.fillStyle = '#f1e3c4';
      for (let k = 0; k < 2; k++) { const x = 330 + k * 44; g.beginPath(); g.moveTo(x, -44); g.lineTo(x + 34, 0); g.lineTo(x, 44); g.lineTo(x + 15, 44); g.lineTo(x + 50, 0); g.lineTo(x + 15, -44); g.fill(); }
      g.restore();
    }
  } else {
    g.fillStyle = '#7c2f20'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 170; i++) {
      g.globalAlpha = rng.range(0.05, 0.2); g.strokeStyle = rng.next() < 0.5 ? '#3c120c' : '#b85a3a'; g.lineWidth = rng.range(1, 5);
      const y = rng.next() * 1024; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(300, y + 14, 700, y - 14, 1024, y); g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#e2b254'; g.beginPath(); g.arc(512, 512, 97, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7c2f20'; g.beginPath(); g.arc(512, 512, 82, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e2b254';
    for (let i = 0; i < 8; i++) { g.save(); g.translate(512, 512); g.rotate((i * Math.PI) / 4); g.beginPath(); g.ellipse(46, 0, 30, 11, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    ring(g, 230, 5, '#e2b254', 0.8); ring(g, 334, 5, '#e2b254', 0.8);
    meander(g, 424, 40, 42, '#e2b254', 5);
    ring(g, 414, 5, '#e2b254'); ring(g, 474, 5, '#e2b254');
  }
  // Years of tip scratches: arcs, not noise, because that is what tops leave behind.
  for (let i = 0; i < 260; i++) {
    g.globalAlpha = rng.range(0.03, 0.14);
    g.strokeStyle = rng.next() < 0.6 ? '#fff2d6' : '#1c0f08';
    g.lineWidth = rng.range(0.6, 1.8);
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(0, 330);
    const s = rng.range(0, 6.28);
    g.beginPath();
    g.arc(512 + Math.cos(a) * d, 512 + Math.sin(a) * d, rng.range(18, 210), s, s + rng.range(0.4, 2.6));
    g.stroke();
  }
  g.globalAlpha = 1;
  const t = toTexture(c, true);
  t.anisotropy = 8;
  return t;
}

export function plazaMap(): THREE.CanvasTexture {
  const [c, g] = canvas(512);
  const rng = new Rng(9);
  g.fillStyle = '#15100f'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = rng.range(0, 1);
    g.fillStyle = `rgb(${150 + v * 44},${104 + v * 32},${88 + v * 28})`;
    g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
    g.globalAlpha = 0.14;
    for (let k = 0; k < 26; k++) { g.fillStyle = rng.next() < 0.5 ? '#000' : '#c79a78'; g.fillRect(x * 128 + rng.range(4, 118), y * 128 + rng.range(4, 118), rng.range(1, 7), rng.range(1, 7)); }
    g.globalAlpha = 1;
  }
  return toTexture(c, true, 9);
}

/** Uneven light bands along the rim: the eye reads them as rotation. */
export function streakMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 4;
  const g = c.getContext('2d')!;
  const img = g.createImageData(256, 4);
  for (let x = 0; x < 256; x++) {
    const u = (x / 256) * Math.PI * 2;
    const v = 0.72 + 0.16 * Math.sin(u * 3) + 0.09 * Math.sin(u * 7 + 1) + 0.05 * Math.sin(u * 17 + 2);
    for (let y = 0; y < 4; y++) img.data.set([255, 255, 255, Math.max(0, Math.min(1, v)) * 255], (y * 256 + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return toTexture(c, true);
}

export function glowMap(): THREE.CanvasTexture {
  const [c, g] = canvas(128);
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.18, 'rgba(255,255,255,.6)'); grd.addColorStop(0.5, 'rgba(255,255,255,.14)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return toTexture(c, true);
}
