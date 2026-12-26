import * as THREE from 'three';
import { BALL_R, BowlSpec, GROOVE_R, Rail, V3, bowlHeight, bowlSlope } from './layout';

/** 沿軌道掃出「木塊 + 半圓溝槽」。各面不共用頂點，保留銳利倒角。 */
export function carveRail(rail: Rail, from = 0, to = rail.length, depth = 0.42): THREE.BufferGeometry {
  const w = rail.halfWidth;
  const top = 0.03;
  const bevel = 0.025;
  const arc: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (Math.PI * i) / 12;
    arc.push([Math.cos(a) * GROOVE_R, Math.sin(a) * GROOVE_R]);
  }
  arc.unshift([-GROOVE_R, top]);
  arc.push([GROOVE_R, top]);
  const faces: [number, number][][] = [
    arc,
    [[GROOVE_R, top], [w - bevel, top]],
    [[w - bevel, top], [w, top - bevel]],
    [[w, top - bevel], [w, -depth]],
    [[w, -depth], [-w, -depth]],
    [[-w, -depth], [-w, top - bevel]],
    [[-w, top - bevel], [-w + bevel, top]],
    [[-w + bevel, top], [-GROOVE_R, top]],
  ];
  const n = Math.max(2, Math.ceil((to - from) / 0.07));
  const pos: number[] = [];
  const idx: number[] = [];
  const p: V3 = { x: 0, y: 0, z: 0 };
  const t: V3 = { x: 0, y: 0, z: 0 };
  const ring = (s: number, pts: readonly [number, number][]) => {
    rail.point(s, p);
    rail.tangent(s, t);
    for (const [u, v] of pts) pos.push(p.x - t.z * u, p.y + v, p.z + t.x * u);
  };
  for (const face of faces) {
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) ring(from + ((to - from) * i) / n, face);
    const k = face.length;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < k - 1; j++) {
        const a = base + i * k + j;
        idx.push(a, a + 1, a + k, a + 1, a + k + 1, a + k);
      }
    }
  }
  // 端面：溝槽弧線到底邊的條帶
  for (const [s, flip] of [[from, false], [to, true]] as const) {
    const base = pos.length / 3;
    const upper: [number, number][] = [[-w, top - bevel], ...arc, [w, top - bevel]];
    ring(s, upper);
    ring(s, upper.map(([u]) => [u, -depth] as [number, number]));
    const k = upper.length;
    for (let j = 0; j < k - 1; j++) {
      const a = base + j;
      if (flip) idx.push(a, a + 1, a + k, a + 1, a + k + 1, a + k);
      else idx.push(a, a + k, a + 1, a + 1, a + k, a + k + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 車床碟：上表面剛好貼住球心軌跡；entry 角度區間的外牆會削低讓珠子進入 */
export function turnBowl(
  b: BowlSpec, wall: number, thickness: number, entry: { from: number; to: number; top: number }
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const inner = b.rMax + BALL_R + 0.02;
  const outer = inner + 0.2;
  const surface = (r: number) => bowlHeight(b, r) - BALL_R * Math.hypot(1, bowlSlope(b, r));
  const rim = surface(b.rMax) + wall;
  const neck = b.hole + 0.03;
  for (let i = 0; i <= 48; i++) {
    const r = neck + ((b.rMax + 0.03 - neck) * i) / 48;
    pts.push(new THREE.Vector2(r, surface(Math.max(b.hole, r))));
  }
  const floor = pts[pts.length - 1].y;
  pts.push(new THREE.Vector2(inner - 0.02, floor + 0.06), new THREE.Vector2(inner, floor + 0.14));
  pts.push(new THREE.Vector2(inner, rim - 0.03), new THREE.Vector2(inner + 0.03, rim));
  pts.push(new THREE.Vector2(outer - 0.05, rim), new THREE.Vector2(outer, rim - 0.05));
  pts.push(new THREE.Vector2(outer, floor - thickness * 0.3), new THREE.Vector2(outer - 0.1, floor - thickness * 0.7));
  const low = surface(b.hole) - thickness;
  for (let i = 1; i <= 8; i++) {
    const f = i / 8;
    pts.push(new THREE.Vector2(outer - 0.1 + (neck + 0.14 - outer + 0.1) * f, floor - thickness * 0.7 + (low - floor + thickness * 0.7) * Math.sin((f * Math.PI) / 2)));
  }
  pts.push(new THREE.Vector2(neck, low), new THREE.Vector2(neck, surface(b.hole)));
  const g = new THREE.LatheGeometry(pts, 128);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    if (Math.hypot(x, z) < b.rMax + 0.02 || p.getY(i) < entry.top) continue;
    const a = Math.atan2(z, x);
    if (a >= entry.from && a <= entry.to) p.setY(i, entry.top);
  }
  g.computeVertexNormals();
  g.translate(b.x, 0, b.z);
  return g;
}

export function lathe(profile: readonly (readonly [number, number])[], segments = 40): THREE.BufferGeometry {
  // 每段獨立頂點，車床倒角才會銳利
  const parts: THREE.Vector2[] = [];
  profile.forEach(([r, y], i) => {
    parts.push(new THREE.Vector2(r, y));
    if (i > 0 && i < profile.length - 1) parts.push(new THREE.Vector2(r, y + 1e-4));
  });
  return new THREE.LatheGeometry(parts, segments);
}

export function plate(shape: THREE.Shape, thickness: number, bevel = 0.03): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 3, curveSegments: 24,
  });
  g.translate(0, 0, -thickness / 2 + bevel);
  return g;
}

export function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2).absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, false);
  s.lineTo(w / 2, h / 2 - r).absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false);
  s.lineTo(-w / 2 + r, h / 2).absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-w / 2, -h / 2 + r).absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** 兩端圓頭的直桿，中心線由 (0,0) 到 (len,0) */
export function linkShape(len: number, r0: number, r1: number, holes: readonly [number, number, number][] = []): THREE.Shape {
  const tilt = Math.asin((r0 - r1) / len);
  const s = new THREE.Shape();
  s.absarc(0, 0, r0, Math.PI / 2 - tilt, Math.PI * 1.5 + tilt, false);
  s.absarc(len, 0, r1, -Math.PI / 2 + tilt, Math.PI / 2 - tilt, false);
  s.closePath();
  for (const [x, y, r] of holes) s.holes.push(new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true));
  return s;
}

export function gearShape(teeth: number, radius: number, toothDepth: number, spokes = 5): THREE.Shape {
  const s = new THREE.Shape();
  const root = radius - toothDepth / 2;
  const tip = radius + toothDepth / 2;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const u = (Math.PI * 2) / teeth;
    [[-0.27, root], [-0.15, tip], [0.15, tip], [0.27, root]].forEach(([f, r], k) => {
      const x = Math.cos(a + f * u) * r;
      const y = Math.sin(a + f * u) * r;
      if (i === 0 && k === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    });
  }
  s.closePath();
  if (radius > 0.5) {
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      s.holes.push(
        new THREE.Path().absarc(Math.cos(a) * radius * 0.52, Math.sin(a) * radius * 0.52, radius * 0.19, 0, Math.PI * 2, true)
      );
    }
  }
  return s;
}
