import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUBBLE_COUNT, BUBBLE_POS } from './levels';
import { Face } from './face';
import { ShellDesign } from './shells';

export const BUBBLE_R = 0.47;
const DOME_H = 0.4;
const FRONT_Z = 0.62;
const PANEL_Z = 0.5;
export const BUTTON_POS: readonly (readonly [number, number])[] = [[-0.95, 2.2], [0, 2.2], [0.95, 2.2]];

type Pt = THREE.Vector2;
const v2 = (x: number, y: number): Pt => new THREE.Vector2(x, y);

/** 所有會被燈光染色的零件共用：每顆泡泡目前發出的光。 */
export interface GlowUniforms {
  uGlowPos: { value: THREE.Vector2[] };
  uGlowCol: { value: THREE.Color[] };
}

/** 面板滾邊當倒數燈環：玩家眼睛不用離開泡泡就看得到剩多少時間。 */
export interface TimerUniforms {
  uLeft: { value: number };
  uOn: { value: number };
  uTint: { value: THREE.Color };
}

export interface DomeUniforms {
  uLit: { value: number };
  uFlash: { value: number };
  uMark: { value: number };
  uCore: { value: THREE.Color };
  uRim: { value: THREE.Color };
  uBleed: { value: THREE.Color };
}

export interface Device {
  group: THREE.Group;
  domes: { mesh: THREE.Mesh; u: DomeUniforms }[];
  buttons: THREE.Mesh[];
  glow: GlowUniforms;
  face: Face;
  horns: THREE.Group;
  timer: TimerUniforms;
  dispose(): void;
}

// ───────────────────────── 幾何 ─────────────────────────

function smooth(points: Pt[], samples = 200): Pt[] {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p.x, p.y, 0)), true, 'centripetal');
  return curve.getSpacedPoints(samples).slice(0, samples).map((p) => v2(p.x, p.y));
}

/** 右半邊控制點（由下往上）→ 左右對稱的封閉曲線。 */
function mirrored(right: readonly (readonly [number, number])[], bottom: number, top: number): Pt[] {
  return smooth([
    v2(0, bottom),
    ...right.map(([x, y]) => v2(x, y)),
    v2(0, top),
    ...right.slice().reverse().map(([x, y]) => v2(-x, y)),
  ], 240);
}

function superEllipse(a: number, b: number, n: number, samples = 160, cy = 0): Pt[] {
  return Array.from({ length: samples }, (_, i) => {
    const t = (i / samples) * Math.PI * 2;
    const c = Math.cos(t), s = Math.sin(t);
    return v2(Math.sign(c) * a * Math.abs(c) ** (2 / n), Math.sign(s) * b * Math.abs(s) ** (2 / n) + cy);
  });
}

function circle(x: number, y: number, r: number, n = 40): Pt[] {
  return Array.from({ length: n }, (_, i) => v2(x + r * Math.cos((i / n) * Math.PI * 2), y + r * Math.sin((i / n) * Math.PI * 2)));
}

function outwardNormals(pts: Pt[]): Pt[] {
  return pts.map((_, i) => {
    const a = pts[(i + pts.length - 1) % pts.length];
    const b = pts[(i + 1) % pts.length];
    return v2(b.y - a.y, a.x - b.x).normalize();
  });
}

interface PuffyOptions {
  round: number;
  front: number;
  back: number;
  holes?: Pt[][];
  holeFillet?: number;
  holeDepth?: number;
}

/**
 * 充氣感機殼：輪廓往外鼓成圓邊、正面可以挖圓角洞。
 * 法線全部用解析式算，所以高光是連續的，不會有 ExtrudeGeometry 常見的折痕。
 */
function puffy(outline: Pt[], o: PuffyOptions): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    pos.push(x, y, z);
    nor.push(nx, ny, nz);
    return pos.length / 3 - 1;
  };
  const stitch = (a: number, b: number, n: number, flip: boolean): void => {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (flip) idx.push(a + i, a + j, b + i, a + j, b + j, b + i);
      else idx.push(a + i, b + i, a + j, a + j, b + i, b + j);
    }
  };

  const normals = outwardNormals(outline);
  const rz = (o.front - o.back) / 2;
  const mid = (o.front + o.back) / 2;
  const inset = (k: number): Pt[] => outline.map((p, i) => v2(p.x - normals[i].x * k, p.y - normals[i].y * k));
  const STEPS = 18;
  let prev = -1;
  for (let s = 0; s <= STEPS; s++) {
    const a = Math.PI / 2 - (s / STEPS) * Math.PI;
    const ca = Math.max(0, Math.cos(a));
    const sa = Math.sin(a);
    const ring = inset(o.round * (1 - ca));
    const len = Math.hypot(ca / o.round, sa / rz);
    const start = pos.length / 3;
    ring.forEach((p, i) => add(p.x, p.y, mid + rz * sa, (normals[i].x * ca) / o.round / len, (normals[i].y * ca) / o.round / len, sa / rz / len));
    if (prev >= 0) stitch(prev, start, outline.length, false);
    prev = start;
  }

  const holes = o.holes ?? [];
  const fillet = o.holeFillet ?? 0.05;
  const cap = (contour: Pt[], holePts: Pt[][], z: number, nz: number): void => {
    const all = [contour, ...holePts].flat();
    const base = pos.length / 3;
    all.forEach((p) => add(p.x, p.y, z, 0, 0, nz));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, holePts)) {
      const cross = (all[b].x - all[a].x) * (all[c].y - all[a].y) - (all[b].y - all[a].y) * (all[c].x - all[a].x);
      if (cross * nz > 0) idx.push(base + a, base + b, base + c);
      else idx.push(base + a, base + c, base + b);
    }
  };
  const holeNormals = holes.map(outwardNormals);
  cap(inset(o.round), holes.map((h, k) => h.map((p, i) => v2(p.x + holeNormals[k][i].x * fillet, p.y + holeNormals[k][i].y * fillet))), o.front, 1);
  cap(inset(o.round), [], o.back, -1);

  holes.forEach((h, k) => {
    let last = -1;
    const ring = (grow: number, z: number, side: number, up: number): void => {
      const start = pos.length / 3;
      h.forEach((p, i) => {
        const n = holeNormals[k][i];
        add(p.x + n.x * grow, p.y + n.y * grow, z, -n.x * side, -n.y * side, up);
      });
      if (last >= 0) stitch(last, start, h.length, true);
      last = start;
    };
    for (let s = 0; s <= 5; s++) {
      const a = (s / 5) * (Math.PI / 2);
      ring(fillet * (1 - Math.sin(a)), o.front - fillet * (1 - Math.cos(a)), Math.sin(a), Math.cos(a));
    }
    ring(0, o.front - (o.holeDepth ?? 0.3), 1, 0);
  });

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function domeGeometry(r: number, h: number, seg = 44): THREE.BufferGeometry {
  const pts = Array.from({ length: 17 }, (_, i) => {
    const t = (i / 16) * (Math.PI / 2);
    return v2(r * Math.sin(t), h * Math.cos(t) ** 0.88);
  });
  // LatheGeometry 需由下往上才會得到朝外的面
  return new THREE.LatheGeometry(pts.reverse(), seg).rotateX(Math.PI / 2);
}

// ───────────────────────── 材質 ─────────────────────────

/** 讓面板／機殼接到泡泡 LED 的漫射光（代替昂貴的 10 盞點光源）。 */
function receiveGlow<T extends THREE.MeshStandardMaterial>(mat: T, glow: GlowUniforms, strength: number): T {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, glow, { uGlowK: { value: strength } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDevicePos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDevicePos = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vDevicePos;
uniform vec2 uGlowPos[${BUBBLE_COUNT}];
uniform vec3 uGlowCol[${BUBBLE_COUNT}];
uniform float uGlowK;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 g = vec3(0.0);
  for (int i = 0; i < ${BUBBLE_COUNT}; i++) {
    vec2 d = vDevicePos.xy - uGlowPos[i];
    float r2 = dot(d, d);
    g += uGlowCol[i] * (exp(-r2 * 5.0) * 0.85 + 0.09 / (1.0 + r2 * 1.8));
  }
  totalEmissiveRadiance += g * uGlowK * (0.35 + 0.65 * diffuseColor.rgb);
}`);
  };
  mat.customProgramCacheKey = () => 'bubble-glow';
  return mat;
}

function domeMaterial(color: number, u: DomeUniforms): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.44, clearcoat: 0.32, clearcoatRoughness: 0.38, sheen: 0.35, sheenRoughness: 0.5, side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDome;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvDome = position.xy / ${BUBBLE_R.toFixed(3)};`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vDome;
uniform float uLit; uniform float uFlash; uniform float uMark;
uniform vec3 uCore; uniform vec3 uRim; uniform vec3 uBleed;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(1.0, 0.12, uLit);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  // 影片裡的亮燈質感：LED 在底座，邊緣最燙最紅、中央隔著厚矽膠偏橘
  float r = length(vDome);
  vec3 led = mix(uCore, uRim, smoothstep(0.35, 0.98, r));
  float mark = 0.0;
  if (uMark > 1.5) mark = smoothstep(0.17, 0.12, abs(length(vec2(abs(vDome.x) - 0.26, vDome.y))));
  else if (uMark > 0.5) mark = smoothstep(0.13, 0.07, abs(abs(vDome.x) - abs(vDome.y))) * smoothstep(0.62, 0.54, r);
  totalEmissiveRadiance += led * uLit * (0.84 + 0.36 * smoothstep(0.5, 1.0, r));
  totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.5), mark * uLit);
  totalEmissiveRadiance += uBleed * smoothstep(0.45, 1.05, r) * (1.0 - uLit) + vec3(uFlash);
}`);
  };
  mat.customProgramCacheKey = () => 'bubble-dome';
  return mat;
}

function timerMaterial(color: number, u: TimerUniforms): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.4 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLip;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLip = position.xy;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLip;\nuniform float uLeft; uniform float uOn; uniform vec3 uTint;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  // 從正上方順時針燒掉
  float a = fract(atan(vLip.x, vLip.y / 0.72) / 6.2831853 + 1.0);
  float lit = step(1.0 - uLeft, a) * uOn;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), uOn * 0.85);
  totalEmissiveRadiance += uTint * lit;
}`);
  };
  mat.customProgramCacheKey = () => 'bubble-timer';
  return mat;
}

function iconTexture(kind: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineWidth = 11;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (kind === 0) {
    for (const y of [42, 64, 86]) { g.moveTo(36, y); g.lineTo(92, y); }
    g.stroke();
  } else if (kind === 1) {
    g.arc(64, 68, 28, -Math.PI * 0.28, Math.PI * 1.28);
    g.moveTo(64, 30);
    g.lineTo(64, 62);
    g.stroke();
  } else {
    g.moveTo(32, 54); g.lineTo(46, 54); g.lineTo(64, 38); g.lineTo(64, 90); g.lineTo(46, 74); g.lineTo(32, 74);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(66, 64, 14, -0.8, 0.8);
    g.stroke();
    g.beginPath();
    g.arc(66, 64, 29, -0.8, 0.8);
    g.stroke();
  }
  return new THREE.CanvasTexture(c);
}

// ───────────────────────── 機身輪廓 ─────────────────────────

function bodyOutline(d: ShellDesign): Pt[] {
  const w = d.widthJitter * 0.16;
  const h = d.heightJitter * 0.12;
  if (d.shape === 'pad') {
    return mirrored([
      [1.6, -2.72], [2.75, -3.02], [3.55, -3.3], [4.12 + w, -2.75], [4.08 + w, -1.4], [3.72 + w, 0.2],
      [3.7 + w, 1.75], [3.3 + w, 2.85 + h], [2.4, 3.08 + h], [1.3, 2.86 + h],
    ], -2.66, 2.82 + h);
  }
  const n = { bear: 3.6, frog: 3.0, cat: 3.4, dino: 3.2, bunny: 2.9, robot: 5.5 }[d.shape];
  const a = (d.shape === 'robot' ? 3.45 : 3.7) + w;
  return superEllipse(a, 2.95 + h, n, 240, 0.15).map((p) => {
    // 下半身略寬，像坐著的小動物；機器人保持方正
    const k = d.shape === 'robot' ? 0 : 0.045 * (1 - (p.y + 2.8) / 5.9);
    return v2(p.x * (1 + k), p.y);
  });
}

function panelOutline(): Pt[] {
  return superEllipse(2.56, 1.86, 3.3, 160);
}

// ───────────────────────── 組裝 ─────────────────────────

export function buildDevice(design: ShellDesign): Device {
  const group = new THREE.Group();
  const glow: GlowUniforms = {
    uGlowPos: { value: BUBBLE_POS.map(([x, y]) => v2(x, y)) },
    uGlowCol: { value: BUBBLE_POS.map(() => new THREE.Color(0, 0, 0)) },
  };
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = group): THREE.Mesh => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    geos.push(g);
    if (!mats.includes(m)) mats.push(m);
    parent.add(o);
    return o;
  };

  const plastic = (color: number, roughness = 0.34): THREE.MeshPhysicalMaterial =>
    new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.9, clearcoatRoughness: 0.14 });
  // 淺色材質本來就亮，染色要收斂，否則沒亮的泡泡也會看起來像亮著
  const glowFor = (color: number, k: number): number => {
    const c = new THREE.Color(color);
    return k * (1 - 0.72 * (0.3 * c.r + 0.6 * c.g + 0.1 * c.b));
  };
  const bodyMat = receiveGlow(plastic(design.body), glow, glowFor(design.body, 0.7));
  const accentMat = plastic(design.accent, 0.42);
  const siliconeMat = receiveGlow(
    new THREE.MeshPhysicalMaterial({ color: design.silicone, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.45 }), glow, glowFor(design.silicone, 0.95));

  // 機殼：正面挖出面板凹槽
  mesh(puffy(bodyOutline(design), { round: 0.6, front: FRONT_Z, back: -FRONT_Z, holes: [panelOutline()], holeFillet: 0.09, holeDepth: 0.4 }), bodyMat);
  // 面板：每顆泡泡都是真的洞，按下去才能凹進去
  mesh(puffy(superEllipse(2.6, 1.9, 3.3, 160), {
    round: 0.04, front: PANEL_Z, back: PANEL_Z - 0.4, holes: BUBBLE_POS.map(([x, y]) => circle(x, y, BUBBLE_R + 0.015)), holeFillet: 0.03, holeDepth: 0.34,
  }), siliconeMat);
  // 面板滾邊與泡泡外圈
  const lip = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(superEllipse(2.54, 1.84, 3.3, 80).map((p) => new THREE.Vector3(p.x, p.y, PANEL_Z + 0.02)), true), 220, 0.085, 10, true);
  const rings = BUBBLE_POS.map(([x, y]) => new THREE.TorusGeometry(BUBBLE_R + 0.055, 0.05, 10, 44).translate(x, y, PANEL_Z + 0.015));
  mesh(mergeGeometries(rings)!, siliconeMat);
  rings.forEach((g) => g.dispose());
  const timer: TimerUniforms = { uLeft: { value: 1 }, uOn: { value: 0 }, uTint: { value: new THREE.Color(0x58ff6a) } };
  mesh(lip, timerMaterial(design.silicone, timer));

  const domeGeo = domeGeometry(BUBBLE_R, DOME_H);
  const domes = BUBBLE_POS.map(([x, y], i) => {
    const u: DomeUniforms = {
      uLit: { value: 0 }, uFlash: { value: 0 }, uMark: { value: 0 },
      uCore: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uBleed: { value: new THREE.Color(0, 0, 0) },
    };
    const m = mesh(domeGeo, domeMaterial(design.bubbles[i], u));
    m.position.set(x, y, PANEL_Z - 0.01);
    return { mesh: m, u };
  });

  // 三顆小按鈕：選單／電源／聲音
  const btnGeo = domeGeometry(0.2, 0.13, 28);
  const seat = new THREE.TorusGeometry(0.225, 0.03, 8, 32);
  const iconGeo = new THREE.PlaneGeometry(0.27, 0.27);
  const s = new THREE.Color(design.silicone);
  const iconColor = 0.3 * s.r + 0.6 * s.g + 0.1 * s.b > 0.5 ? 0x3b2f2a : 0xffffff;
  const buttons = BUTTON_POS.map(([x, y], i) => {
    const s = mesh(seat, bodyMat);
    s.position.set(x, y, FRONT_Z);
    const b = mesh(btnGeo, siliconeMat);
    b.position.set(x, y, FRONT_Z);
    const tex = iconTexture(i);
    textures.push(tex);
    const icon = mesh(iconGeo, new THREE.MeshBasicMaterial({ color: iconColor, map: tex, transparent: true, opacity: 0.85, depthWrite: false }), b);
    icon.position.z = 0.14;
    icon.castShadow = false;
    return b;
  });

  addAccessories(design, mesh, accentMat, bodyMat);
  // 青蛙的眼睛在頭頂的眼球上，其他機型長在按鈕兩側
  const face = design.shape === 'frog'
    ? new Face(1.95, 3.29 + design.heightJitter * 0.12, 0.42, 0.62, design.body)
    : new Face(1.95, 2.42, FRONT_Z - 0.02, 0.36, design.body);
  group.add(face.group);
  // 魔王角：平常縮成零，魔王關才長出來
  const horns = new THREE.Group();
  const hornMat = plastic(0xe0182e, 0.25);
  hornMat.emissive.set(0xff2a1a);
  hornMat.emissiveIntensity = 0.45;
  const horn = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0], [0.42, 0.45], [0.5, 1.0], [0.16, 1.5]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 24, 0.32, 14);
  // 越往尖端越細
  const hp = horn.attributes.position;
  for (let i = 0; i <= 24; i++) {
    const row = i * 15;
    const c = new THREE.Vector3();
    for (let j = 0; j < 14; j++) c.add(new THREE.Vector3().fromBufferAttribute(hp, row + j));
    c.divideScalar(14);
    for (let j = 0; j < 15; j++) {
      const v = new THREE.Vector3().fromBufferAttribute(hp, row + j).sub(c).multiplyScalar(1 - (i / 24) ** 1.6 * 0.96).add(c);
      hp.setXYZ(row + j, v.x, v.y, v.z);
    }
  }
  horn.computeVertexNormals();
  for (const s of [-1, 1]) {
    const m = mesh(horn, hornMat);
    m.rotation.y = s < 0 ? Math.PI : 0;
    m.position.set(s * 0.95, 2.95 + design.heightJitter * 0.12, 0.35);
    horns.add(m);
  }
  horns.scale.setScalar(0);
  horns.visible = false;
  group.add(horns);

  return {
    group, domes, buttons, glow, face, horns, timer,
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      face.dispose();
    },
  };
}

function addAccessories(
  d: ShellDesign,
  mesh: (g: THREE.BufferGeometry, m: THREE.Material, parent?: THREE.Object3D) => THREE.Mesh,
  accent: THREE.Material,
  body: THREE.Material,
): void {
  const ball = (x: number, y: number, z: number, sx: number, sy: number, sz: number, m: THREE.Material): THREE.Mesh => {
    const o = mesh(new THREE.SphereGeometry(1, 40, 28), m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  };
  const top = 3.05 + d.heightJitter * 0.12;

  if (d.shape === 'pad') {
    for (const s of [1, -1]) {
      let pts = smooth([
        v2(3.76, 0.72), v2(3.55, 0.35), v2(3.45, -0.5), v2(3.12, -1.65), v2(2.62, -2.65), v2(2.55, -3.4), v2(3.2, -3.72), v2(3.95, -3.55),
        v2(4.46, -2.85), v2(4.5, -1.7), v2(4.3, -0.5), v2(4.18, 0.4), v2(4.0, 0.72),
      ].reverse(), 140);
      if (s < 0) pts = pts.map((p) => v2(-p.x, p.y)).reverse();
      mesh(puffy(THREE.ShapeUtils.isClockWise(pts) ? pts.reverse() : pts, { round: 0.22, front: 0.7, back: -0.7 }), accent);
      // 握把止滑紋
      for (const [o, z] of [[0, 0.69], [0.26, 0.69], [0.52, 0.66]] as const) {
        const curve = new THREE.CatmullRomCurve3([[3.86, -0.75], [3.72, -1.7], [3.42, -2.6], [3.05, -3.2]].map(([x, y], i) =>
          new THREE.Vector3(s * (x + o * (0.45 + i * 0.12)), y - o * 0.25, z)));
        mesh(new THREE.TubeGeometry(curve, 40, 0.035, 8), accent);
      }
    }
  } else if (d.shape === 'bear') {
    for (const s of [1, -1]) {
      ball(s * 2.15, top + 0.3, 0, 0.95, 0.78, 0.6, body);
      ball(s * 2.15, top + 0.34, 0.33, 0.6, 0.48, 0.36, accent);
    }
  } else if (d.shape === 'frog') {
    for (const s of [1, -1]) {
      ball(s * 1.95, top + 0.12, 0.06, 0.92, 0.86, 0.66, body);
    }
  } else if (d.shape === 'cat') {
    for (const s of [1, -1]) {
      const ear = (k: number): Pt[] => {
        const c = v2(s * 2.35, top - 0.05);
        const p = [v2(1.45, top - 0.75), v2(3.4, top - 1.1), v2(3.32, top + 0.2), v2(3.02, top + 1.12), v2(2.72, top + 1.1), v2(1.9, top + 0.35)]
          .map((q) => v2(s * q.x, q.y).sub(c).multiplyScalar(k).add(c));
        const out = smooth(p, 120);
        return THREE.ShapeUtils.isClockWise(out) ? out.reverse() : out;
      };
      mesh(puffy(ear(1), { round: 0.22, front: 0.42, back: -0.42 }), body);
      mesh(puffy(ear(0.62), { round: 0.12, front: 0.52, back: 0.1 }), accent);
    }
  } else if (d.shape === 'dino') {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1) - 0.5) * 2;
      const o = mesh(new THREE.SphereGeometry(1, 28, 20), accent);
      const k = 1 - Math.abs(t) * 0.3;
      o.position.set(t * 2.7, top + 0.12 - t * t * 0.55, 0);
      o.scale.set(0.56 * k, 0.95 * k, 0.42);
      o.rotation.z = -t * 0.55;
    }
    for (const s of [1, -1]) ball(s * 2.75, -2.72, 0.12, 0.78, 0.5, 0.58, accent);
  } else if (d.shape === 'bunny') {
    for (const s of [1, -1]) {
      const e = ball(s * 1.45, top + 0.95, 0, 0.62, 1.5, 0.46, body);
      const inner = ball(s * 1.47, top + 1.0, 0.24, 0.36, 1.1, 0.3, accent);
      e.rotation.z = inner.rotation.z = -s * (0.16 + d.widthJitter * 0.1);
    }
  } else {
    const metal = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd4, metalness: 1, roughness: 0.24 });
    for (const s of [1, -1]) {
      const rod = mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 20), metal);
      rod.position.set(s * 2.1, top + 0.35, 0);
      rod.rotation.z = -s * 0.22;
      ball(s * 2.24, top + 1.02, 0, 0.32, 0.32, 0.32, accent);
      const bolt = mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.5, 40), accent);
      bolt.rotation.z = -s * Math.PI / 2;
      bolt.position.set(s * (3.55 + d.widthJitter * 0.16), 0.1, 0);
      const cap = mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.3, 40), metal);
      cap.rotation.z = -s * Math.PI / 2;
      cap.position.set(s * (3.88 + d.widthJitter * 0.16), 0.1, 0);
    }
  }
}
