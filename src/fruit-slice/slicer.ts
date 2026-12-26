import { ShapeUtils, Vector2, Vector3 } from 'three';

/**
 * 三角形湯（每頂點 10 個 float）：位置 xyz、法線 xyz、附件顏色 rgb、部位。
 * 部位 0 = 果皮、1 = 切面、2 以上 = 蒂頭與葉片（每片一個編號，整片跟著根部走，不會被切成懸空碎片）。
 */
export const STRIDE = 10;
export const PART_SKIN = 0;
export const PART_CUT = 1;
export const PART_EXTRA = 2;

class Writer {
  data: Float32Array;
  size = 0;
  constructor(capacity: number) {
    this.data = new Float32Array(Math.max(capacity, STRIDE * 96));
  }
  push(src: ArrayLike<number>, from: number, count: number): void {
    if (this.size + count > this.data.length) {
      const grown = new Float32Array(Math.max(this.data.length * 2, this.size + count));
      grown.set(this.data);
      this.data = grown;
    }
    for (let i = 0; i < count; i++) this.data[this.size + i] = src[from + i];
    this.size += count;
  }
  finish(): Float32Array {
    return this.data.slice(0, this.size);
  }
}

type Point = [number, number, number];

/** 沿平面 dot(normal, p) = offset 切開；回傳 [正側, 負側]，沒切到則回傳 null。 */
export function sliceSoup(soup: Float32Array, normal: Vector3, offset: number): [Float32Array, Float32Array] | null {
  const pos = new Writer(soup.length);
  const neg = new Writer(soup.length);
  const segments: [Point, Point][] = [];
  const tri = STRIDE * 3;
  const d = [0, 0, 0];
  const poly: [number[], number[]] = [[], []];
  const extraSide = new Map<number, boolean>();

  for (let t = 0; t < soup.length; t += tri) {
    const part = soup[t + 9];
    if (part > 1.5) {
      // 每片葉子的第一個頂點就是根部
      let side = extraSide.get(part);
      if (side === undefined) {
        side = soup[t] * normal.x + soup[t + 1] * normal.y + soup[t + 2] * normal.z > offset;
        extraSide.set(part, side);
      }
      (side ? pos : neg).push(soup, t, tri);
      continue;
    }
    let above = 0;
    for (let k = 0; k < 3; k++) {
      const o = t + k * STRIDE;
      const v = soup[o] * normal.x + soup[o + 1] * normal.y + soup[o + 2] * normal.z - offset;
      d[k] = Math.abs(v) < 1e-6 ? 1e-6 : v;
      if (d[k] > 0) above++;
    }
    if (above === 3) pos.push(soup, t, tri);
    else if (above === 0) neg.push(soup, t, tri);
    else {
      poly[0].length = 0;
      poly[1].length = 0;
      let leave: Point | null = null;
      let enter: Point | null = null;
      for (let k = 0; k < 3; k++) {
        const n = (k + 1) % 3;
        const a = t + k * STRIDE;
        const b = t + n * STRIDE;
        const side = d[k] > 0 ? 0 : 1;
        for (let i = 0; i < STRIDE; i++) poly[side].push(soup[a + i]);
        if (d[k] > 0 === d[n] > 0) continue;
        // 固定由正側往負側內插，讓相鄰三角形算出同一個點
        const [p, q, dp, dq] = d[k] > 0 ? [a, b, d[k], d[n]] : [b, a, d[n], d[k]];
        const f = dp / (dp - dq);
        const start = poly[0].length;
        for (let i = 0; i < STRIDE; i++) {
          const value = soup[p + i] + (soup[q + i] - soup[p + i]) * f;
          poly[0].push(value);
          poly[1].push(value);
        }
        const point: Point = [poly[0][start], poly[0][start + 1], poly[0][start + 2]];
        if (d[k] > 0) leave = point;
        else enter = point;
      }
      for (let s = 0; s < 2; s++) {
        const out = s === 0 ? pos : neg;
        const count = poly[s].length / STRIDE;
        for (let i = 1; i < count - 1; i++) {
          out.push(poly[s], 0, STRIDE);
          out.push(poly[s], i * STRIDE, STRIDE);
          out.push(poly[s], (i + 1) * STRIDE, STRIDE);
        }
      }
      if (leave && enter) segments.push([leave, enter]);
    }
  }
  if (pos.size === 0 || neg.size === 0) return null;
  for (const loop of chainLoops(segments)) addCap(loop, normal, pos, neg);
  return [pos.finish(), neg.finish()];
}

function chainLoops(segments: [Point, Point][]): Point[][] {
  const key = (p: Point) => `${Math.round(p[0] * 5000)},${Math.round(p[1] * 5000)},${Math.round(p[2] * 5000)}`;
  const live = new Set<number>();
  const byStart = new Map<string, number[]>();
  segments.forEach(([a, b], i) => {
    if (key(a) === key(b)) return;
    live.add(i);
    const k = key(a);
    const list = byStart.get(k);
    if (list) list.push(i);
    else byStart.set(k, [i]);
  });
  const dist2 = (a: Point, b: Point) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const loops: Point[][] = [];
  while (live.size) {
    const first = live.values().next().value as number;
    live.delete(first);
    const start = segments[first][0];
    let end = segments[first][1];
    const loop: Point[] = [start];
    while (dist2(end, start) > 1e-7) {
      let next = byStart.get(key(end))?.find((i) => live.has(i));
      if (next === undefined) {
        // 舊切面三角化會略過共線點，留下極小縫隙：找最近的端點接上
        let best = 4e-3;
        for (const i of live) {
          const gap = dist2(segments[i][0], end);
          if (gap < best) {
            best = gap;
            next = i;
          }
        }
      }
      if (next === undefined) break;
      live.delete(next);
      loop.push(end);
      end = segments[next][1];
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

function addCap(loop: Point[], normal: Vector3, pos: Writer, neg: Writer): void {
  const u = new Vector3(Math.abs(normal.x) > 0.8 ? 0 : 1, Math.abs(normal.x) > 0.8 ? 1 : 0, 0).cross(normal).normalize();
  const v = new Vector3().crossVectors(normal, u);
  const flat = loop.map((p) => new Vector2(p[0] * u.x + p[1] * u.y + p[2] * u.z, p[0] * v.x + p[1] * v.y + p[2] * v.z));
  for (const [a, b, c] of ShapeUtils.triangulateShape(flat, [])) {
    const area = (flat[b].x - flat[a].x) * (flat[c].y - flat[a].y) - (flat[b].y - flat[a].y) * (flat[c].x - flat[a].x);
    // area > 0 代表朝 +normal，屬於負側那塊的切面
    const up = area > 0 ? [a, b, c] : [a, c, b];
    for (const [out, order, s] of [[neg, up, 1], [pos, [up[0], up[2], up[1]], -1]] as const) {
      for (const i of order) out.push([...loop[i], normal.x * s, normal.y * s, normal.z * s, 0, 0, 0, PART_CUT], 0, STRIDE);
    }
  }
}

/** 有號體積（只算果皮與切面），用於測試與判斷碎塊大小。 */
export function soupVolume(soup: Float32Array): number {
  let sum = 0;
  for (let t = 0; t < soup.length; t += STRIDE * 3) {
    if (soup[t + 9] > 1.5) continue;
    const [a, b, c] = [t, t + STRIDE, t + STRIDE * 2];
    sum +=
      soup[a] * (soup[b + 1] * soup[c + 2] - soup[b + 2] * soup[c + 1]) -
      soup[a + 1] * (soup[b] * soup[c + 2] - soup[b + 2] * soup[c]) +
      soup[a + 2] * (soup[b] * soup[c + 1] - soup[b + 1] * soup[c]);
  }
  return sum / 6;
}
