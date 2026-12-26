/**
 * 機台幾何（純資料，不依賴 Three.js，模擬與畫面共用同一份來源）。
 * 座標：x 向右、y 向上、z 朝觀眾；整台約 10 單位寬。
 */
export interface V3 {
  x: number;
  y: number;
  z: number;
}
type P2 = readonly [number, number];

export const BALL_R = 0.17;
export const GROOVE_R = 0.25;
/** 鋼珠球心在溝槽內擺動的半徑 */
export const SWAY_R = GROOVE_R - BALL_R;

export type RailId =
  | 'front'
  | 'feed'
  | 'mid'
  | 'upper'
  | 'top'
  | 'toFunnel'
  | 'toDish'
  | 'spiral'
  | 'tower';
export type BowlId = 'funnel' | 'dish';

const STEP = 0.04;

/** 溝槽中心線：等弧長取樣，支援 O(1) 查詢位置、坡度與曲率。 */
export class Rail {
  readonly length: number;
  private readonly n: number;
  private readonly ds: number;
  private readonly pos: Float64Array;
  private readonly slopes: Float64Array;
  private readonly curvatures: Float64Array;

  constructor(
    readonly id: RailId,
    raw: readonly V3[],
    /** 木塊半寬（僅供畫面） */
    readonly halfWidth: number
  ) {
    const cum = [0];
    for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + dist(raw[i], raw[i - 1]));
    this.length = cum[cum.length - 1];
    this.n = Math.max(4, Math.ceil(this.length / STEP));
    this.ds = this.length / this.n;
    this.pos = new Float64Array((this.n + 1) * 3);
    let j = 0;
    for (let i = 0; i <= this.n; i++) {
      const s = Math.min(i * this.ds, this.length);
      while (j < raw.length - 2 && cum[j + 1] < s) j++;
      const f = Math.min(1, (s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]));
      this.pos[i * 3] = raw[j].x + (raw[j + 1].x - raw[j].x) * f;
      this.pos[i * 3 + 1] = raw[j].y + (raw[j + 1].y - raw[j].y) * f;
      this.pos[i * 3 + 2] = raw[j].z + (raw[j + 1].z - raw[j].z) * f;
    }
    this.slopes = new Float64Array(this.n + 1);
    this.curvatures = new Float64Array(this.n + 1);
    for (let i = 0; i <= this.n; i++) {
      const a = Math.max(0, i - 2);
      const b = Math.min(this.n, i + 2);
      this.slopes[i] = (this.pos[b * 3 + 1] - this.pos[a * 3 + 1]) / ((b - a) * this.ds);
      const h0 = this.heading(a, i === a ? i + 1 : i);
      const h1 = this.heading(i === b ? i - 1 : i, b);
      let d = h1 - h0;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      this.curvatures[i] = d / (((b - a) / 2) * this.ds);
    }
  }

  private heading(a: number, b: number): number {
    return Math.atan2(this.pos[b * 3 + 2] - this.pos[a * 3 + 2], this.pos[b * 3] - this.pos[a * 3]);
  }

  private index(s: number): number {
    return Math.max(0, Math.min(this.n, Math.round(s / this.ds)));
  }

  slope(s: number): number {
    return this.slopes[this.index(s)];
  }

  curvature(s: number): number {
    return this.curvatures[this.index(s)];
  }

  point(s: number, out: V3 = { x: 0, y: 0, z: 0 }): V3 {
    const t = Math.max(0, Math.min(this.length, s)) / this.ds;
    const i = Math.min(this.n - 1, Math.floor(t));
    const f = t - i;
    const p = this.pos;
    out.x = p[i * 3] + (p[i * 3 + 3] - p[i * 3]) * f;
    out.y = p[i * 3 + 1] + (p[i * 3 + 4] - p[i * 3 + 1]) * f;
    out.z = p[i * 3 + 2] + (p[i * 3 + 5] - p[i * 3 + 2]) * f;
    return out;
  }

  /** 水平單位切線（y 恆為 0） */
  tangent(s: number, out: V3 = { x: 0, y: 0, z: 0 }): V3 {
    const i = this.index(s);
    const h = this.heading(Math.max(0, i - 1), Math.min(this.n, i + 1));
    out.x = Math.cos(h);
    out.y = 0;
    out.z = Math.sin(h);
    return out;
  }

  /** 球心位置；sway 為在溝槽圓弧上的擺角 */
  ballPoint(s: number, sway: number, out: V3 = { x: 0, y: 0, z: 0 }): V3 {
    const t = this.tangent(s, out);
    const sx = -t.z;
    const sz = t.x;
    const lateral = Math.sin(sway) * SWAY_R;
    this.point(s, out);
    out.x += sx * lateral;
    out.z += sz * lateral;
    out.y -= Math.cos(sway) * SWAY_R;
    return out;
  }
}

export function dist(a: V3, b: V3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** 折線轉圓角，再依弧長等坡下降 */
function carved(points: readonly P2[], fillet: number, y0: number, y1: number): V3[] {
  const flat: P2[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const a = points[i - 1];
    const b = points[i + 1];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ua: P2 = [(a[0] - p[0]) / la, (a[1] - p[1]) / la];
    const ub: P2 = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    const half = Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1]))) / 2;
    if (half > Math.PI / 2 - 1e-3) {
      flat.push(p); // 三點共線，沒有角可以倒
      continue;
    }
    const cut = Math.min(fillet / Math.tan(half), la * 0.5, lb * 0.5);
    const r = cut * Math.tan(half);
    const bis: P2 = [ua[0] + ub[0], ua[1] + ub[1]];
    const bl = Math.hypot(bis[0], bis[1]);
    const cd = r / Math.sin(half);
    const c: P2 = [p[0] + (bis[0] / bl) * cd, p[1] + (bis[1] / bl) * cd];
    const s0 = Math.atan2(p[1] + ua[1] * cut - c[1], p[0] + ua[0] * cut - c[0]);
    let sweep = Math.atan2(p[1] + ub[1] * cut - c[1], p[0] + ub[0] * cut - c[0]) - s0;
    if (sweep > Math.PI) sweep -= Math.PI * 2;
    if (sweep < -Math.PI) sweep += Math.PI * 2;
    for (let k = 0; k <= 16; k++) {
      const t = s0 + (sweep * k) / 16;
      flat.push([c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r]);
    }
  }
  flat.push(points[points.length - 1]);
  const cum = [0];
  for (let i = 1; i < flat.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(flat[i][0] - flat[i - 1][0], flat[i][1] - flat[i - 1][1]));
  }
  const total = cum[cum.length - 1];
  return flat.map((p, i) => ({ x: p[0], y: y0 + ((y1 - y0) * cum[i]) / total, z: p[1] }));
}

function coil(
  c: P2,
  phi0: number,
  turns: number,
  r0: number,
  r1: number,
  y0: number,
  y1: number
): V3[] {
  const n = Math.ceil(turns * 96);
  const out: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const a = phi0 + turns * Math.PI * 2 * f;
    const r = r0 + (r1 - r0) * f;
    out.push({ x: c[0] + Math.cos(a) * r, y: y0 + (y1 - y0) * f, z: c[1] + Math.sin(a) * r });
  }
  return out;
}

/** 碟洞正下方的接珠口：以半圓由中心切入螺旋，珠子可垂直落下而不撞洞壁 */
function catcher(c: P2, r: number, y0: number, y1: number): V3[] {
  return coil([c[0] - r / 2, c[1]], 0, 0.5, r / 2, r / 2, y0, y1);
}

export interface BowlSpec {
  id: BowlId;
  x: number;
  z: number;
  /** 球心可到達的最大半徑 */
  rMax: number;
  hole: number;
  yHole: number;
  slope: number;
  rippleAmp: number;
  ripplePeriod: number;
  next: RailId;
}

export const BOWLS: Record<BowlId, BowlSpec> = {
  funnel: {
    id: 'funnel', x: 2.4, z: 0, rMax: 1.95, hole: 0.24, yHole: 4.86, slope: 0.27,
    rippleAmp: 0.017, ripplePeriod: 0.43, next: 'spiral',
  },
  dish: {
    id: 'dish', x: -1.0, z: 0.2, rMax: 0.9, hole: 0.24, yHole: 4.56, slope: 0.12,
    rippleAmp: 0, ripplePeriod: 1, next: 'tower',
  },
};

/** 碟面上球心高度。漣漪幅度刻意小於斜率，因此沒有任何局部低點能讓珠子停住。 */
export function bowlHeight(b: BowlSpec, r: number): number {
  const d = r - b.hole;
  return b.yHole + b.slope * d + b.rippleAmp * Math.sin((d * Math.PI * 2) / b.ripplePeriod);
}
export function bowlSlope(b: BowlSpec, r: number): number {
  const k = (Math.PI * 2) / b.ripplePeriod;
  return b.slope + b.rippleAmp * k * Math.cos((r - b.hole) * k);
}

export const FRONT_Z = 2.75;
const F: P2 = [BOWLS.funnel.x, BOWLS.funnel.z];
const D: P2 = [BOWLS.dish.x, BOWLS.dish.z];

export const RAILS: Record<RailId, Rail> = {
  spiral: new Rail(
    'spiral',
    [...catcher(F, 0.55, 4.2, 4.1), ...coil(F, Math.PI, 3, 0.55, 0.55, 4.1, 2.4).slice(1), ...coil(F, Math.PI, 2.5, 0.55, 2.0, 2.4, 1.5).slice(1)],
    0.29
  ),
  tower: new Rail(
    'tower',
    [
      ...catcher(D, 0.55, 3.92, 3.84),
      ...coil(D, Math.PI, 3.5, 0.55, 0.55, 3.84, 2.0).slice(1),
      ...carved([[-0.45, 0.2], [-0.45, 1.3], [0.2, 1.3], [0.2, 2.4]], 0.32, 2.0, 1.29).slice(1),
    ],
    0.29
  ),
  front: new Rail(
    'front',
    carved(
      [[4.4, 0], [4.4, 3.8], [3.4, 3.8], [3.4, 3.1], [2.7, 3.1], [2.7, 3.8], [2.0, 3.8], [2.0, 3.1],
        [1.3, 3.1], [1.3, 3.8], [0.6, 3.8], [0.6, FRONT_Z], [0.2, FRONT_Z]],
      0.35, 1.48, 0.98
    ),
    0.35
  ),
  feed: new Rail('feed', carved([[0.2, FRONT_Z], [-0.2, FRONT_Z], [-0.5, FRONT_Z]], 0.3, 0.97, 0.93), 0.35),
  mid: new Rail(
    'mid',
    carved(
      [[-1.4, FRONT_Z], [-3.3, FRONT_Z], [-3.3, 2.03], [-1.75, 2.03], [-1.75, 1.31], [-4.1, 1.31], [-4.1, 0.95]],
      0.36, 2.76, 2.52
    ),
    0.36
  ),
  upper: new Rail(
    'upper',
    carved([[-4.1, 0.05], [-4.1, -2.1], [-3.38, -2.1], [-3.38, -0.6], [-2.66, -0.6], [-2.66, -2.9], [-2.35, -2.9]],
      0.36, 4.38, 4.07),
    0.36
  ),
  top: new Rail(
    'top',
    carved([[-1.45, -2.9], [-1.05, -2.9], [-1.05, -3.6], [-0.4, -3.6], [-0.4, -2.9], [-0.1, -2.9]], 0.33, 5.94, 5.76),
    0.34
  ),
  toFunnel: new Rail(
    'toFunnel',
    // 轉盤範圍內接近水平，離開後才開始下坡
    [...carved([[-0.1, -2.9], [0.77, -2.9]], 0.1, 5.75, 5.71), ...carved([[0.77, -2.9], [1.2, -2.9], [1.9, -1.95], [2.4, -1.95]], 0.6, 5.71, 5.44).slice(1)],
    0.33
  ),
  toDish: new Rail(
    'toDish',
    [...carved([[-0.1, -2.9], [0.27, -2.9], [0.27, -2.4]], 0.25, 5.75, 5.71), ...carved([[0.27, -2.4], [0.27, -1.5], [-0.1, -1.0], [-0.1, 0.2]], 0.4, 5.71, 4.75).slice(1)],
    0.33
  ),
};

export type RailExit =
  | { kind: 'rail'; id: RailId }
  | { kind: 'bowl'; id: BowlId }
  | { kind: 'lift'; index: number }
  | { kind: 'switch' };

export const RAIL_EXITS: Record<RailId, RailExit> = {
  spiral: { kind: 'rail', id: 'front' },
  front: { kind: 'rail', id: 'feed' },
  tower: { kind: 'rail', id: 'feed' },
  feed: { kind: 'lift', index: 0 },
  mid: { kind: 'lift', index: 1 },
  upper: { kind: 'lift', index: 2 },
  top: { kind: 'switch' },
  toFunnel: { kind: 'bowl', id: 'funnel' },
  toDish: { kind: 'bowl', id: 'dish' },
};

/** 分岔轉盤中心 */
export const SWITCH_POS: V3 = { x: 0.27, y: 5.72, z: -2.9 };

const SWING = Math.PI / 6;

/**
 * 曲柄搖桿舉升臂：以真正的四連桿閉式解推算搖臂角度，
 * 所以畫面上的連桿長度永遠不變，不會出現「橡皮筋」機構。
 */
export class Lift {
  static readonly ARM = 2.0;
  static readonly PIN = 0.9;
  static readonly ROD = 1.1;
  readonly crank: number;
  private readonly mid: number;

  constructor(
    readonly pivot: V3,
    /** 由轉軸指向杯子的水平方向 */
    readonly dir: V3,
    readonly phase: number,
    readonly next: RailId,
    /** 搖臂板相對於鋼珠平面的偏移方向 */
    readonly side: 1 | -1
  ) {
    let lo = 0.2;
    let hi = 0.7;
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2;
      const [a, b] = Lift.extremes(m);
      if (b - a < SWING * 2) lo = m;
      else hi = m;
    }
    this.crank = (lo + hi) / 2;
    const [a, b] = Lift.extremes(this.crank);
    this.mid = (a + b) / 2;
  }

  private static rocker(r: number, theta: number): number {
    const cx = Lift.PIN + r * Math.cos(theta);
    const cy = -Lift.ROD + r * Math.sin(theta);
    const m = Math.hypot(cx, cy);
    const cos = (m * m + Lift.PIN ** 2 - Lift.ROD ** 2) / (2 * Lift.PIN * m);
    return Math.atan2(cy, cx) + Math.acos(Math.max(-1, Math.min(1, cos)));
  }

  private static extremes(r: number): [number, number] {
    let a = Infinity;
    let b = -Infinity;
    for (let i = 0; i < 720; i++) {
      const v = Lift.rocker(r, (i / 720) * Math.PI * 2);
      a = Math.min(a, v);
      b = Math.max(b, v);
    }
    return [a, b];
  }

  crankAngle(motor: number): number {
    return motor + this.phase;
  }
  /** 連桿銷所在的角度 */
  pinAngle(motor: number): number {
    return Lift.rocker(this.crank, this.crankAngle(motor));
  }
  /** 搖臂角度，範圍約 −30°（底）到 +30°（頂） */
  armAngle(motor: number): number {
    return this.pinAngle(motor) - this.mid;
  }
  get pinOffset(): number {
    return this.mid;
  }
  cup(motor: number, out: V3 = { x: 0, y: 0, z: 0 }): V3 {
    const a = this.armAngle(motor);
    out.x = this.pivot.x + this.dir.x * Math.cos(a) * Lift.ARM;
    out.y = this.pivot.y + Math.sin(a) * Lift.ARM;
    out.z = this.pivot.z + this.dir.z * Math.cos(a) * Lift.ARM;
    return out;
  }
  atBottom(motor: number): boolean {
    return this.armAngle(motor) < -SWING + 0.075;
  }
  atTop(motor: number): boolean {
    return this.armAngle(motor) > SWING - 0.075;
  }
}

const REACH = Lift.ARM * Math.cos(SWING);
export const LIFTS: readonly Lift[] = [
  new Lift({ x: -0.95 - REACH, y: 1.8, z: FRONT_Z }, { x: 1, y: 0, z: 0 }, 0, 'mid', 1),
  new Lift({ x: -4.1, y: 3.42, z: 0.5 - REACH }, { x: 0, y: 0, z: 1 }, 2.1, 'upper', 1),
  new Lift({ x: -1.9 + REACH, y: 4.97, z: -2.9 }, { x: -1, y: 0, z: 0 }, 4.2, 'top', -1),
];
