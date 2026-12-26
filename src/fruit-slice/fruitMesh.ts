import * as THREE from 'three';
import { SeededRng } from '../engine/prng';
import type { FruitKind, Pose } from './catalog';
import { COMMON_GLSL, FAMILY_GLSL } from './shaders';
import { PART_EXTRA, PART_SKIN, STRIDE } from './slicer';

type RadiusFn = (d: THREE.Vector3) => number;
const { exp, sin, cos, abs, PI, sqrt, acos, atan2 } = Math;
const bump = (x: number, w: number) => exp(-((x / w) ** 2));
const ellipsoid = (d: THREE.Vector3, x: number, y: number, z = x) => 1 / sqrt((d.x / x) ** 2 + (d.y / y) ** 2 + (d.z / z) ** 2);
const polar = (d: THREE.Vector3) => acos(THREE.MathUtils.clamp(d.y, -1, 1));

/** 由果心往各方向的半徑；網格與著色器共用同一份資料，切面果皮厚度因此準確。 */
const SHAPES: Record<string, RadiusFn> = {
  watermelon: (d) => ellipsoid(d, 1.14, 1.38),
  orange: (d) => 0.86 - 0.05 * bump(polar(d), 0.3),
  'blood-orange': (d) => 0.82 - 0.04 * bump(polar(d), 0.3),
  grapefruit: (d) => ellipsoid(d, 1.02, 0.94) - 0.05 * bump(polar(d), 0.35),
  lemon: (d) => ellipsoid(d, 0.68, 0.86) + 0.15 * bump(polar(d), 0.24) + 0.2 * bump(PI - polar(d), 0.27),
  lime: (d) => ellipsoid(d, 0.66, 0.76) + 0.07 * bump(polar(d), 0.24) + 0.1 * bump(PI - polar(d), 0.25),
  kiwi: (d) => ellipsoid(d, 0.68, 0.88) - 0.03 * bump(PI - polar(d), 0.25),
  dragon: (d) => ellipsoid(d, 0.88, 1.1),
  strawberry: (d) => ellipsoid(d, 0.74, 0.76) - 0.1 * bump(polar(d), 0.6) + 0.34 * bump(PI - polar(d), 0.62),
  apple: (d) => {
    const t = polar(d);
    return ellipsoid(d, 0.94, 0.9) * (1 - 0.36 * bump(t, 0.36) - 0.2 * bump(PI - t, 0.3) + 0.018 * cos(atan2(d.z, d.x) * 5) * sin(t) * (t > PI / 2 ? 1.6 : 0.5));
  },
  pear: (d) => 0.84 + 0.55 * bump(polar(d), 0.6) - 0.08 * bump(PI - polar(d), 0.25),
  avocado: (d) => 0.76 + 0.46 * bump(polar(d), 0.68),
  mango: (d) => ellipsoid(d, 0.68, 1.1, 0.86) + 0.05 * d.z * (1 - abs(d.y)) + 0.06 * bump(PI - polar(d), 0.4),
  peach: (d) => {
    const t = polar(d);
    const crease = bump(atan2(d.z, d.x), 0.2) * sin(t) * (0.6 + 0.4 * d.y);
    return 0.9 - 0.24 * bump(t, 0.32) - 0.08 * crease + 0.05 * bump(PI - t, 0.3);
  },
  pineapple: (d) => {
    const r = sqrt(d.x * d.x + d.z * d.z);
    const base = ((r / 0.86) ** 3 + (abs(d.y) / 1.32) ** 3) ** (-1 / 3);
    const u = (atan2(d.z, d.x) / (2 * PI)) * 8;
    const v = d.y * base * 2.05;
    const fx = abs(((u + v) % 1 + 1) % 1 - 0.5);
    const fy = abs(((u - v) % 1 + 1) % 1 - 0.5);
    return base + 0.055 * THREE.MathUtils.smoothstep(0.5 - Math.max(fx, fy), 0, 0.22) * THREE.MathUtils.smoothstep(r, 0.1, 0.5);
  },
  papaya: (d) => ellipsoid(d, 0.8, 1.2) + 0.16 * bump(polar(d), 0.4) - 0.05 * bump(polar(d) - 0.8, 0.4),
  melon: (d) => ellipsoid(d, 1.08, 1.14),
  pomegranate: (d) => {
    const a = atan2(d.z, d.x);
    return 0.93 + 0.025 * cos(a * 6) * sin(polar(d)) + 0.1 * bump(polar(d), 0.22);
  },
  fig: (d) => 0.7 + 0.38 * bump(polar(d), 0.42) - 0.03 * bump(PI - polar(d), 0.4),
  mangosteen: (d) => ellipsoid(d, 0.84, 0.74),
  guava: (d) => ellipsoid(d, 0.8, 0.88) + 0.08 * bump(polar(d), 0.4),
  pomelo: (d) => ellipsoid(d, 1.12, 1.02) + 0.3 * bump(polar(d), 0.5) - 0.06 * bump(PI - polar(d), 0.4),
  mandarin: (d) => ellipsoid(d, 0.88, 0.68) - 0.06 * bump(polar(d), 0.3) - 0.05 * bump(PI - polar(d), 0.35),
  kumquat: (d) => ellipsoid(d, 0.54, 0.72),
  plum: (d) => 0.76 - 0.12 * bump(polar(d), 0.3) - 0.04 * bump(atan2(d.z, d.x), 0.2) * sin(polar(d)),
  cherry: (d) => ellipsoid(d, 0.7, 0.64) - 0.17 * bump(polar(d), 0.36),
  jujube: (d) => ellipsoid(d, 0.7, 0.84) - 0.1 * bump(polar(d), 0.28),
  'dragon-yellow': (d) => ellipsoid(d, 0.76, 1.02),
  'mango-golden': (d) => ellipsoid(d, 0.66, 1.34, 0.8) + 0.05 * d.z * (1 - abs(d.y)) + 0.1 * bump(PI - polar(d), 0.35),
  'asian-pear': (d) => ellipsoid(d, 0.98, 0.86) - 0.18 * bump(polar(d), 0.28) - 0.14 * bump(PI - polar(d), 0.28),
  durian: (d) => ellipsoid(d, 0.94, 1.12),
  sugarapple: (d) => ellipsoid(d, 0.88, 0.84) + 0.05 * bump(PI - polar(d), 0.5) - 0.08 * bump(polar(d), 0.3),
  lychee: (d) => ellipsoid(d, 0.64, 0.68) + 0.04 * bump(polar(d) - 0.6, 0.5),
  longan: () => 0.62,
  rambutan: (d) => ellipsoid(d, 0.64, 0.74),
  coconut: (d) => ellipsoid(d, 0.98, 1.04) + 0.06 * bump(polar(d), 0.4),
  passion: (d) => ellipsoid(d, 0.78, 0.82),
  starfruit: (d) => {
    const s = sin(polar(d));
    const lobe = 0.4 + 0.48 * abs(cos(atan2(d.z, d.x) * 2.5)) ** 1.45;
    return 1 / sqrt((s / lobe) ** 2 + (d.y / 1.2) ** 2);
  },
  persimmon: (d) => ellipsoid(d, 0.96, 0.7) * (1 + 0.025 * cos(atan2(d.z, d.x) * 4) * sin(polar(d))) - 0.07 * bump(polar(d), 0.35),
  tomato: (d) => ellipsoid(d, 0.92, 0.76) * (1 + 0.02 * cos(atan2(d.z, d.x) * 5) * sin(polar(d)) * (d.y > 0 ? 1.5 : 0.6)) - 0.12 * bump(polar(d), 0.32),
  waxapple: (d) => {
    const t = polar(d);
    return 0.72 + 0.22 * bump(t - 2.2, 0.5) + 0.12 * bump(t, 0.45) - 0.24 * bump(PI - t, 0.34) + 0.03 * cos(atan2(d.z, d.x) * 4) * bump(t - 2.3, 0.4);
  },
  loquat: (d) => 0.64 + 0.12 * bump(polar(d), 0.5) - 0.03 * bump(PI - polar(d), 0.25),
  grape: (d) => ellipsoid(d, 0.6, 0.7),
  kiwano: (d) => ellipsoid(d, 0.8, 1.1),
};

/** 表面浮雕：球面均勻撒點，每點長出一顆凸粒或尖刺。 */
interface Relief {
  count: number;
  height: number;
  /** 由離中心的相對距離（0 中心、1 邊緣）算高度 0–1 */
  profile: (x: number) => number;
}
const RELIEFS: Record<string, Relief> = {
  durian: { count: 230, height: 0.15, profile: (x) => (1 - x) ** 1.15 },
  'sugar-apple': { count: 95, height: 0.1, profile: (x) => sqrt(Math.max(0, 1 - x * x)) },
  lychee: { count: 260, height: 0.035, profile: (x) => (1 - x) ** 0.8 },
  kiwano: { count: 46, height: 0.21, profile: (x) => Math.max(0, 1 - x * 1.7) ** 1.5 },
};

function makeRelief(relief: Relief, rng: SeededRng): (d: THREE.Vector3) => number {
  const { count, profile } = relief;
  const spacing = sqrt((4 * PI) / count);
  const ys = new Float32Array(count);
  const xs = new Float32Array(count);
  const zs = new Float32Array(count);
  const turn = rng.range(0, 6);
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * 2;
    const r = sqrt(1 - y * y);
    const a = i * 2.399963 + turn + rng.range(-0.12, 0.12) * spacing;
    xs[i] = cos(a) * r;
    ys[i] = y;
    zs[i] = sin(a) * r;
  }
  return (d) => {
    // 點依 y 排序，只查附近緯度
    const mid = ((1 - d.y) / 2) * count;
    const reach = Math.ceil((spacing * count) / 2) + 1;
    let best = -1;
    for (let i = Math.max(0, Math.floor(mid - reach)); i < Math.min(count, mid + reach); i++) {
      const dot = xs[i] * d.x + ys[i] * d.y + zs[i] * d.z;
      if (dot > best) best = dot;
    }
    return profile(Math.min(1, acos(Math.min(1, best)) / (spacing * 0.62)));
  };
}

const BANANA_BEND = 2.1;

class SoupBuilder {
  readonly data: number[] = [];
  private extras = 0;
  vertex(p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color | null, part: number): void {
    this.data.push(p.x, p.y, p.z, n.x, n.y, n.z, c?.r ?? 0, c?.g ?? 0, c?.b ?? 0, part);
  }
  /** 以 (u,v) 網格函式建面 */
  grid(nu: number, nv: number, at: (u: number, v: number) => THREE.Vector3, part: number, color: ((u: number, v: number) => THREE.Color) | null): void {
    if (part === PART_EXTRA) part += this.extras++;
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(at(i / nu, j / nv));
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const index: number[] = [];
    const w = nu + 1;
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * w + i;
        index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
    geo.setIndex(index);
    geo.computeVertexNormals();
    const nor = geo.getAttribute('normal');
    const normals = pts.map((_, i) => new THREE.Vector3().fromBufferAttribute(nor, i));
    if (part === PART_SKIN) {
      // 接合左右接縫與兩極的法線
      for (let j = 0; j <= nv; j++) {
        const a = normals[j * w];
        a.add(normals[j * w + nu]).normalize();
        normals[j * w + nu].copy(a);
      }
      for (const j of [0, nv]) {
        const sum = new THREE.Vector3();
        for (let i = 0; i <= nu; i++) sum.add(normals[j * w + i]);
        sum.normalize();
        for (let i = 0; i <= nu; i++) normals[j * w + i].copy(sum);
      }
    }
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = [index[k], index[k + 1], index[k + 2]];
      if (pts[a].distanceToSquared(pts[b]) < 1e-12 || pts[b].distanceToSquared(pts[c]) < 1e-12 || pts[a].distanceToSquared(pts[c]) < 1e-12) continue;
      for (const i of [a, b, c]) this.vertex(pts[i], normals[i], color ? color((i % w) / nu, Math.floor(i / w) / nv) : null, part);
    }
    geo.dispose();
  }
  /** 彎曲葉片：由 origin 沿 dir 生長，往 up 捲曲 */
  leaf(origin: THREE.Vector3, dir: THREE.Vector3, up: THREE.Vector3, length: number, width: number, curl: number, base: number, tip: number, pointy = 1, [nu, nv] = [4, 7]): void {
    const side = new THREE.Vector3().crossVectors(dir, up).normalize();
    const c0 = new THREE.Color(base);
    const c1 = new THREE.Color(tip);
    this.grid(nu, nv, (u, v) => {
      const s = (u - 0.5) * 2;
      const w = width * sin(PI * Math.min(1, 0.22 + v * 0.78)) ** pointy * (v > 0.995 ? 0.02 : 1);
      const k = curl * v;
      return origin.clone()
        .addScaledVector(dir, length * v * cos(k * 0.8))
        .addScaledVector(up, length * v * sin(k) + abs(s) * w * 0.28)
        .addScaledVector(side, s * w);
    }, PART_EXTRA, (u, v) => c0.clone().lerp(c1, v).multiplyScalar(0.86 + 0.28 * abs(u - 0.5) * 2));
  }
  stem(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, color: number): void {
    const axis = to.clone().sub(from);
    const side = new THREE.Vector3(1, 0, 0);
    if (abs(axis.clone().normalize().x) > 0.9) side.set(0, 0, 1);
    const x = side.cross(axis).normalize();
    const z = new THREE.Vector3().crossVectors(axis, x).normalize();
    const c = new THREE.Color(color);
    this.grid(10, 6, (u, v) => {
      const cap = v > 0.99 ? 0 : 1;
      const r = THREE.MathUtils.lerp(r0, r1, Math.min(1, v * 1.2)) * cap;
      const bend = 0.12 * v * v * axis.length();
      return from.clone().addScaledVector(axis, Math.min(1, v * 1.2)).addScaledVector(x, cos(u * 2 * PI) * r + bend).addScaledVector(z, -sin(u * 2 * PI) * r);
    }, PART_EXTRA, (_u, v) => c.clone().multiplyScalar(0.7 + 0.5 * v));
  }
}

function radialDir(theta: number, a: number): THREE.Vector3 {
  return new THREE.Vector3(sin(theta) * cos(a), cos(theta), sin(theta) * sin(a));
}

function addExtras(b: SoupBuilder, kind: FruitKind, radius: RadiusFn, rng: SeededRng): void {
  const Y = new THREE.Vector3(0, 1, 0);
  const top = radius(Y);
  const at = (t: number, a: number, out = 0) => {
    const d = radialDir(t, a);
    return d.multiplyScalar(radius(d) + out);
  };
  const ring = (n: number, t: number, len: number, w: number, lift: number, curl: number, c0: number, c1: number, pointy = 1) => {
    const phase = rng.range(0, 6);
    for (let i = 0; i < n; i++) {
      const a = phase + (i / n) * 2 * PI + rng.range(-0.12, 0.12);
      const out = radialDir(PI / 2, a);
      const dir = out.clone().multiplyScalar(cos(lift)).addScaledVector(Y, sin(lift)).normalize();
      const up = Y.clone().multiplyScalar(cos(lift)).addScaledVector(out, -sin(lift)).normalize();
      b.leaf(at(t, a, 0.005), dir, up, len * rng.range(0.85, 1.15), w, curl, c0, c1, pointy);
    }
  };
  switch (kind.id) {
    case 'cherry':
      b.stem(new THREE.Vector3(0, top - 0.04, 0), new THREE.Vector3(rng.range(-0.25, 0.25), top + 1.15, rng.range(-0.1, 0.2)), 0.022, 0.032, 0x7f9a3a);
      return;
    case 'rambutan': {
      const n = 150;
      for (let i = 0; i < n; i++) {
        const t = acos(1 - ((i + 0.5) / n) * 2);
        const a = i * 2.399963 + rng.range(-0.15, 0.15);
        const out = radialDir(t, a);
        const tan = radialDir(t + PI / 2, a + rng.range(-0.8, 0.8));
        const dir = out.clone().addScaledVector(tan, 0.35).normalize();
        const up = tan.clone().addScaledVector(dir, -tan.dot(dir)).normalize();
        b.leaf(at(t, a, -0.01), dir, up, rng.range(0.24, 0.36), 0.02, 1.1, 0xc9242c, 0xb9c24a, 0.6, [2, 5]);
      }
      b.stem(new THREE.Vector3(0, top - 0.04, 0), new THREE.Vector3(0, top + 0.2, 0), 0.045, 0.035, 0x6b5230);
      return;
    }
  }
  switch (kind.family) {
    case 'persimmon':
      ring(4, 0.2, 0.46, 0.24, 0.12, 0.35, 0x7f8f45, 0x6d7038, 0.55);
      b.stem(new THREE.Vector3(0, top - 0.03, 0), new THREE.Vector3(0, top + 0.13, 0), 0.055, 0.05, 0x5c4a28);
      break;
    case 'tomato':
      ring(6, 0.1, 0.42, 0.055, 0.2, -0.25, 0x4f8f2a, 0x3f7f24);
      b.stem(new THREE.Vector3(0, top - 0.03, 0), new THREE.Vector3(0.04, top + 0.24, 0), 0.04, 0.035, 0x4f8a2c);
      break;
    case 'durian':
      b.stem(new THREE.Vector3(0, top - 0.06, 0), new THREE.Vector3(0.03, top + 0.32, 0), 0.1, 0.085, 0x7a6a3a);
      break;
    case 'lychee':
    case 'loquat':
    case 'grape':
    case 'sugarapple':
    case 'passion':
    case 'kiwano':
    case 'waxapple':
    case 'starfruit':
      b.stem(new THREE.Vector3(0, top - 0.05, 0), new THREE.Vector3(0.02, top + 0.16, 0), 0.042, 0.032, kind.family === 'grape' ? 0x7f9a45 : 0x6b5a30);
      break;
    case 'apple': {
      const lean = kind.id === 'pear' ? 0.1 : 0.05;
      b.stem(new THREE.Vector3(0, top - 0.05, 0), new THREE.Vector3(rng.range(-lean, lean), top + (kind.id === 'pear' ? 0.32 : 0.42), rng.range(-lean, lean)), 0.03, 0.042, 0x5a3a1c);
      break;
    }
    case 'watermelon':
      b.stem(new THREE.Vector3(0, top - 0.04, 0), new THREE.Vector3(0.05, top + 0.22, 0.03), 0.07, 0.04, 0x7a8a40);
      break;
    case 'melon':
      b.stem(new THREE.Vector3(0, top - 0.04, 0), new THREE.Vector3(0, top + 0.22, 0), 0.075, 0.06, 0x7c8a4a);
      b.stem(new THREE.Vector3(-0.26, top + 0.21, 0), new THREE.Vector3(0.26, top + 0.21, 0), 0.05, 0.05, 0x7c8a4a);
      break;
    case 'papaya':
    case 'mango':
    case 'avocado':
    case 'guava':
      b.stem(new THREE.Vector3(0, top - 0.04, 0), new THREE.Vector3(0.02, top + 0.09, 0), 0.05, 0.035, 0x6b5a2c);
      break;
    case 'citrus':
      b.stem(new THREE.Vector3(0, top - 0.03, 0), new THREE.Vector3(0, top + 0.025, 0), 0.055, 0.04, 0x6f7f34);
      break;
    case 'fig':
      b.stem(new THREE.Vector3(0, top - 0.06, 0), new THREE.Vector3(0.04, top + 0.16, 0), 0.065, 0.035, 0x67723a);
      break;
    case 'peach':
      if (kind.id !== 'peach') {
        b.stem(new THREE.Vector3(0, top - 0.05, 0), new THREE.Vector3(0.03, top + 0.2, 0), 0.028, 0.026, 0x6a5228);
        break;
      }
      b.stem(new THREE.Vector3(0, top - 0.05, 0), new THREE.Vector3(0.02, top + 0.14, 0), 0.035, 0.03, 0x5c4020);
      b.leaf(new THREE.Vector3(0.02, top + 0.06, 0), new THREE.Vector3(0.85, 0.4, 0.3).normalize(), new THREE.Vector3(-0.4, 0.9, 0).normalize(), 0.75, 0.17, -0.7, 0x4b8a26, 0x3f7a22);
      break;
    case 'strawberry':
      ring(9, 0.2, 0.5, 0.115, 0.1, -0.5, 0x5aa52a, 0x3f8f22);
      ring(6, 0.1, 0.34, 0.09, 0.65, -0.4, 0x6cb834, 0x4a9a28);
      b.stem(new THREE.Vector3(0, top - 0.05, 0), new THREE.Vector3(0.05, top + 0.3, 0), 0.03, 0.026, 0x7cae40);
      break;
    case 'mangosteen':
      ring(4, 0.3, 0.36, 0.26, 0.02, -0.4, 0x7c8a4c, 0x5f6e38, 0.5);
      b.stem(new THREE.Vector3(0, top - 0.04, 0), new THREE.Vector3(0, top + 0.22, 0), 0.06, 0.06, 0x5a4a2a);
      break;
    case 'pomegranate':
      ring(6, 0.2, 0.26, 0.09, 1.1, -0.45, 0xc23a30, 0xd8703c);
      break;
    case 'dragon': {
      const rows = 5;
      for (let r = 0; r < rows; r++) {
        const t = 0.42 + r * 0.5 + rng.range(-0.04, 0.04);
        const n = Math.max(4, Math.round(7 * sin(t)));
        for (let i = 0; i < n; i++) {
          const a = ((i + (r % 2) * 0.5) / n) * 2 * PI + rng.range(-0.12, 0.12);
          const out = radialDir(t, a);
          const tan = radialDir(t - PI / 2, a);
          b.leaf(at(t, a, -0.015), tan.clone().multiplyScalar(0.93).addScaledVector(out, 0.36).normalize(), out, (kind.id === 'dragon-yellow' ? 0.2 : 0.46) * rng.range(0.85, 1.2), kind.id === 'dragon-yellow' ? 0.1 : 0.15, 0.42, kind.colors[0], kind.colors[1], 0.9);
        }
      }
      ring(7, 0.16, kind.id === 'dragon-yellow' ? 0.28 : 0.6, 0.1, 0.95, -0.35, kind.colors[0], kind.colors[1]);
      break;
    }
    case 'pineapple':
      for (let r = 0; r < 6; r++) {
        const n = 11 - r;
        ring(n, 0.13 - r * 0.012, 0.75 + r * 0.17, 0.105 - r * 0.006, 0.42 + r * 0.17, -0.55 + r * 0.06, 0x3f6a2c, 0x7fa056, 0.7);
      }
      break;
  }
}

export interface FruitModel {
  soup: Float32Array;
  material: THREE.MeshPhysicalMaterial;
  radMap: THREE.DataTexture;
}

const RAD_W = 192;
const RAD_H = 96;

export interface FruitData {
  soup: Float32Array<ArrayBuffer>;
  rad: Uint16Array<ArrayBuffer>;
}

/** 約每 18 顆出現一顆金色水果；由種子決定，重播時一致。 */
export const isGolden = (seed: number): boolean => seed % 18 === 0;

export function buildFruit(kind: FruitKind, seed: number): FruitModel {
  return finishFruit(kind, seed, buildFruitData(kind, seed));
}

/** 只建立材質（預先編譯著色器用），不產生整顆網格。 */
export function warmupFruit(kind: FruitKind): FruitModel {
  return finishFruit(kind, 1, { soup: new Float32Array(STRIDE * 3), rad: new Uint16Array(RAD_W * RAD_H) });
}

export function finishFruit(kind: FruitKind, seed: number, { soup, rad }: FruitData): FruitModel {
  const radMap = new THREE.DataTexture(rad, RAD_W, RAD_H, THREE.RedFormat, THREE.HalfFloatType);
  radMap.wrapS = THREE.RepeatWrapping;
  radMap.minFilter = radMap.magFilter = THREE.LinearFilter;
  radMap.needsUpdate = true;
  return { soup, material: createMaterial(kind, seed, radMap), radMap };
}

/** 純計算、不碰 WebGL，可在 Worker 執行。 */
export function buildFruitData(kind: FruitKind, seed: number): FruitData {
  const rng = new SeededRng(seed ^ 0x51f15e);
  const size = rng.range(0.94, 1.05);
  const phase = [rng.range(0, 6), rng.range(0, 6), rng.range(0, 6)];
  const lump = kind.family === 'pineapple' ? 0.004 : 0.016;
  const shape = SHAPES[kind.id] ?? SHAPES[kind.family];
  const reliefSpec = RELIEFS[kind.id];
  const relief = reliefSpec ? makeRelief(reliefSpec, rng) : null;
  const radius: RadiusFn = (d) =>
    (relief ? relief(d) * reliefSpec.height : 0) + shape(d) * size * (1 + lump * (sin(d.x * 2.6 + phase[0]) + sin(d.y * 3.1 + phase[1]) + sin(d.z * 2.4 + phase[2])));

  const b = new SoupBuilder();
  const rad = new Uint16Array(RAD_W * RAD_H);
  if (kind.family === 'banana') {
    const bend = (u: number, v: number) => {
      const s = (0.5 - v) * 3;
      const a = u * 2 * PI;
      const r = 0.37 * sqrt(Math.max(0, 1 - (abs(s) / 1.5) ** 5)) * (1 + 0.035 * cos(a * 5));
      const q = BANANA_BEND + cos(a) * r;
      const f = s / BANANA_BEND;
      return new THREE.Vector3(q * cos(f) - BANANA_BEND, q * sin(f), sin(a) * r);
    };
    // 果軸方向用餘弦分布，讓兩端收圓
    b.grid(40, 60, (u, v) => bend(u === 1 ? 0 : u, (1 - cos(v * PI)) / 2), PART_SKIN, null);
    const end = (s: number, out: number) => new THREE.Vector3((BANANA_BEND + out) * cos(s / BANANA_BEND) - BANANA_BEND, (BANANA_BEND + out) * sin(s / BANANA_BEND), 0);
    b.stem(end(1.4, 0), end(1.95, 0.08), 0.15, 0.085, 0xa89a3a);
    b.stem(end(-1.45, 0), end(-1.58, 0), 0.08, 0.05, 0x2a1c0e);
  } else {
    const [nu, nv] = kind.family === 'pineapple' || relief ? [128, 88] : kind.family === 'starfruit' ? [120, 48] : [72, 48];
    const skinColor = new THREE.Color();
    b.grid(nu, nv, (u, v) => {
      const d = v === 0 ? new THREE.Vector3(0, 1, 0) : v === 1 ? new THREE.Vector3(0, -1, 0) : radialDir(v * PI, u === 1 ? 0 : u * 2 * PI);
      return d.multiplyScalar(radius(d));
    }, PART_SKIN, relief ? (u, v) => skinColor.setRGB(relief(radialDir(v * PI, u * 2 * PI)), 0, 0) : null);
    for (let j = 0; j < RAD_H; j++)
      for (let i = 0; i < RAD_W; i++) {
        const d = radialDir(((j + 0.5) / RAD_H) * PI, ((i + 0.5) / RAD_W - 0.5) * 2 * PI);
        rad[j * RAD_W + i] = THREE.DataUtils.toHalfFloat(radius(d));
      }
    addExtras(b, kind, radius, rng);
  }
  return { soup: new Float32Array(b.data), rad };
}

function createMaterial(kind: FruitKind, seed: number, radMap: THREE.DataTexture): THREE.MeshPhysicalMaterial {
  const [skin, skin2, flesh, flesh2] = kind.colors.map((c) => new THREE.Color(c));
  const material = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.17, roughness: 0.4 });
  material.customProgramCacheKey = () => `fruit-${kind.family}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uSeed: { value: (seed % 977) / 31.7 },
      uRad: { value: radMap },
      uSkin: { value: skin },
      uSkin2: { value: skin2 },
      uFlesh: { value: flesh },
      uFlesh2: { value: flesh2 },
      uGold: { value: isGolden(seed) ? 1 : 0 },
      uTune: { value: new THREE.Vector3(...(kind.tune ?? [0, 0, 0])) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float part;\nattribute vec3 extra;\nvarying vec3 vP;\nvarying float vPart;\nvarying vec3 vExtra;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vPart = part; vExtra = extra;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON_GLSL}\n${FAMILY_GLSL[kind.family]}`)
      .replace('#include <color_fragment>', /* glsl */ `
        Surf surf;
        if (vPart > 1.5) surf = Surf(vExtra * (.9 + .2 * noise(vP * 30.)), .5, 0., .15, .04);
        else surf = fruit(vP, vPart > .5);
        if (vPart > .5 && vPart < 1.5) {
          // 切面提高飽和度，抵銷濕潤反光造成的泛白
          float luma = dot(surf.col, vec3(.3, .59, .11));
          surf.col = pow(max(mix(vec3(luma), surf.col, 1.22), 0.), vec3(1.18)) * .8;
          surf.glow *= .75;
        }
        // 金色水果：果皮鍍金、保留原本的紋理明暗，果肉維持真實
        float gold = uGold * (1. - step(.5, vPart)) + uGold * step(1.5, vPart) * .8;
        float shade = dot(surf.col, vec3(.3, .59, .11));
        surf.col = mix(surf.col, vec3(1., .66, .16) * (.85 + .4 * smoothstep(0., .6, shade)), gold);
        surf.rough = mix(surf.rough, .24, gold);
        diffuseColor.rgb = surf.col;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gold * .92;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = surf.rough;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        {
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection;
          // 細節小於像素時淡出，避免遠處閃爍；並限制最大坡度
          vec2 dh = vec2(dFdx(surf.h), dFdy(surf.h));
          float slope = length(dh) / max(length(sx) + length(sy), 1e-6);
          dh *= .75 / (1. + slope * 1.6);
          // 一個像素橫跨多少果肉：越大代表紋理越細，差分只剩雜訊
          float texel = length(fwidth(vP));
          dh *= mix(1., vPart > .5 && vPart < 1.5 ? .08 : .45, smoothstep(.007, .026, texel));
          vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
          normal = normalize(abs(det) * normal - g);
        }`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal = normalize(mix(nonPerturbedNormal, normal, .45));')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * surf.glow;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat = surf.coat;');
  };
  return material;
}

export function soupGeometry(soup: Float32Array): THREE.BufferGeometry {
  const buffer = new THREE.InterleavedBuffer(soup, STRIDE);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.InterleavedBufferAttribute(buffer, 3, 0));
  geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(buffer, 3, 3));
  geo.setAttribute('extra', new THREE.InterleavedBufferAttribute(buffer, 3, 6));
  geo.setAttribute('part', new THREE.InterleavedBufferAttribute(buffer, 1, 9));
  return geo;
}

export function poseQuaternion(kind: FruitKind, pose: Pose, roll: number): THREE.Quaternion {
  const spin = kind.family === 'banana' ? PI / 2 : kind.family === 'mango' && pose === 'away' ? 0 : kind.family === 'mango' ? PI / 2 : roll;
  const q = new THREE.Quaternion();
  if (pose === 'lie') q.setFromEuler(new THREE.Euler(0, 0, PI / 2));
  else if (pose === 'away') q.setFromEuler(new THREE.Euler(-PI / 2, 0, 0));
  return q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));
}

/** 旋轉後的包圍盒；預設略過葉片，避免鳳梨冠葉把果身墊高。 */
export function soupBounds(soup: Float32Array, q: THREE.Quaternion, withExtras = false): THREE.Box3 {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < soup.length; i += STRIDE) {
    if (!withExtras && soup[i + 9] > 1.5) continue;
    box.expandByPoint(v.set(soup[i], soup[i + 1], soup[i + 2]).applyQuaternion(q));
  }
  return box;
}
