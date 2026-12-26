import { SeededRng } from '../engine/prng';
import {
  BALL_R, BOWLS, BowlId, BowlSpec, LIFTS, RAILS, RAIL_EXITS, Rail, RailExit, RailId, V3, bowlHeight, bowlSlope, dist,
} from './layout';

export const MIN_BALLS = 1;
export const MAX_BALLS = 14;
export const DEFAULT_BALLS = 9;
export const DEFAULT_RANDOMNESS = 0.35;

/** 1× 時的整體節奏：珠子與搖臂等比例放慢，物理行為不變 */
export const PACE = 0.65;
const DT = 1 / 240;
export const BOOST_SECONDS = 2.5;
/** 推力大小：以各 60 場模擬調到「任何時機都有幫助，但沒有必勝時機」 */
export const BOOST = { rail: 22, pull: 1, drag: 0.2 };
const G = 30;
/** 實心球純滾動時，重力只有 5/7 轉成平移 */
const ROLL = 5 / 7;
const DIAMETER = BALL_R * 2;
const MOTOR_PERIOD = 3.2;
/** 溝槽內最低前進速度：保證永遠不會停在半路 */
const MIN_CREEP = 0.35;

/** 首尾相接的軌道：珠子要在讓路線前確認下一段入口淨空 */
const FLUSH: Partial<Record<RailId, readonly RailId[]>> = {
  spiral: ['front'],
  front: ['feed'],
  top: ['toFunnel', 'toDish'],
};
const YIELD = DIAMETER * 1.05;
/** 碟口讓路線：退到繞行珠子掃不到的距離 */
const BOWL_YIELD: Record<BowlId, number> = { funnel: 1.2, dish: 0.9 };

type Target =
  | { kind: 'rail'; id: RailId; v: number }
  | { kind: 'cup'; index: number }
  | { kind: 'bowl'; id: BowlId; x: number; z: number; vx: number; vz: number };

type Motion =
  | { mode: 'rail'; rail: RailId; s: number; v: number; sway: number; swayV: number; drag: number }
  | { mode: 'bowl'; bowl: BowlId; x: number; z: number; vx: number; vz: number; drag: number }
  | { mode: 'cup'; index: number }
  | { mode: 'hop'; from: V3; t: number; dur: number; target: Target };

export interface Marble {
  readonly id: number;
  readonly pos: V3;
  readonly prev: V3;
  motion: Motion;
  /** 目前速率，供音效使用 */
  speed: number;
  lapStart: number;
  /** 是否已從頂端起跑；半路出發的第一圈不列入統計 */
  lapping: boolean;
  /** 本顆珠子通過頂端起跑線的次數 */
  laps: number;
  /** 推力持續到哪個模擬時間 */
  boostUntil: number;
}

export interface SimEvent {
  type: 'land' | 'click' | 'lift';
  pos: V3;
  strength: number;
}

export interface LapRecord {
  ball: number;
  seconds: number;
}

export class MarbleSimulation {
  readonly marbles: Marble[] = [];
  readonly laps: LapRecord[] = [];
  totalLaps = 0;
  time = 0;
  motor = 0;
  randomness = DEFAULT_RANDOMNESS;
  /** 撥片目前指向 */
  route: BowlId = 'funnel';
  readonly routeCount: Record<BowlId, number> = { funnel: 0, dish: 0 };

  private readonly rng: SeededRng;
  private readonly cups: (Marble | null)[] = LIFTS.map(() => null);
  private events: SimEvent[] = [];
  /** 比賽用：指定某顆珠子走小碟捷徑的機率；null 表示一般撥片規則 */
  shortcutOdds: ((marbleId: number) => number) | null = null;
  private switchOwner = -1;
  private nextId = 1;
  private acc = 0;
  private motorDrift = 0;

  constructor(seed: number, count = DEFAULT_BALLS) {
    this.rng = new SeededRng(seed);
    this.motor = this.rng.range(0, Math.PI * 2);
    this.placeInitial(Math.max(MIN_BALLS, Math.min(MAX_BALLS, count)));
  }

  /** 推進模擬；掉幀過多時直接丟棄多餘時間，避免越算越慢 */
  advance(seconds: number): void {
    this.acc += Math.min(seconds, 0.25);
    while (this.acc >= DT) {
      this.acc -= DT;
      this.step();
    }
  }

  drainEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** 從空中把一顆新鋼珠投進漏斗碗 */
  addMarble(): boolean {
    if (this.marbles.length >= MAX_BALLS) return false;
    const b = BOWLS.funnel;
    const r = this.rng.range(0.9, 1.6);
    const a = this.rng.range(0, Math.PI * 2);
    const x = b.x + Math.cos(a) * r;
    const z = b.z + Math.sin(a) * r;
    const spin = this.rng.range(1.5, 2.6);
    const from = { x, y: bowlHeight(b, r) + 3.2, z };
    const m = this.create(from);
    this.hop(m, from, {
      kind: 'bowl', id: 'funnel', x, z, vx: -Math.sin(a) * spin, vz: Math.cos(a) * spin,
    });
    return true;
  }

  /**
   * 比賽起跑：清空機台，把 count 顆珠子懸在漏斗碗上方圍成一圈，delay 秒後同時落下。
   * 起點順位隨機，避免固定某一格佔便宜。
   */
  startGrid(count: number, delay: number): readonly Marble[] {
    this.marbles.length = 0;
    this.cups.fill(null);
    this.switchOwner = -1;
    const b = BOWLS.funnel;
    const n = Math.max(2, Math.min(MAX_BALLS, count));
    const slots = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = this.rng.int(0, i);
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    for (const slot of slots) {
      const a = ((slot + this.rng.range(-0.08, 0.08)) / n) * Math.PI * 2;
      const r = 1.55;
      const x = b.x + Math.cos(a) * r;
      const z = b.z + Math.sin(a) * r;
      const from = { x, y: bowlHeight(b, r) + 1.3, z };
      const m = this.create(from);
      const spin = this.rng.range(1.9, 2.7);
      this.hop(m, from, { kind: 'bowl', id: 'funnel', x, z, vx: -Math.sin(a) * spin, vz: Math.cos(a) * spin });
      if (m.motion.mode === 'hop') m.motion.t = -delay;
      m.lapping = true;
      m.lapStart = this.time + delay;
    }
    return this.marbles;
  }

  /** 推一把：在溝槽裡持續加速，在碟裡則被推向洞口。珠子在半空或杯中時無法施力。 */
  boost(id: number): boolean {
    const m = this.marbles.find((o) => o.id === id);
    if (!m) return false;
    const q = m.motion;
    if (q.mode !== 'rail' && q.mode !== 'bowl') return false;
    m.boostUntil = this.time + BOOST_SECONDS;
    this.emit('click', m.pos, 0.9);
    return true;
  }

  removeMarble(): boolean {
    if (this.marbles.length <= MIN_BALLS) return false;
    const m = this.marbles.pop()!;
    this.cups.forEach((c, i) => {
      if (c === m) this.cups[i] = null;
    });
    if (this.switchOwner === m.id) this.switchOwner = -1;
    return true;
  }

  private create(p: V3): Marble {
    const m: Marble = {
      id: this.nextId++, pos: { ...p }, prev: { ...p }, speed: 0, lapStart: this.time, lapping: false, laps: 0, boostUntil: -1,
      motion: { mode: 'cup', index: -1 },
    };
    this.marbles.push(m);
    return m;
  }

  private placeInitial(count: number): void {
    const slots: { rail: RailId; s: number }[] = [];
    for (const rail of ['mid', 'upper', 'spiral', 'front', 'tower'] as const) {
      const n = Math.floor((RAILS[rail].length - 1) / 2);
      for (let i = 0; i < n; i++) slots.push({ rail, s: 0.5 + i * 2 + this.rng.range(0, 1.2) });
    }
    for (let i = 0; i < count; i++) {
      const [slot] = slots.splice(this.rng.int(0, slots.length - 1), 1);
      const m = this.create(RAILS[slot.rail].ballPoint(slot.s, 0));
      this.enterRail(m, slot.rail, slot.s, 0.8);
    }
  }

  /** 每次進軌都重抽阻力與側擺：同一條路，每圈都有些微不同 */
  private enterRail(m: Marble, rail: RailId, s: number, v: number): void {
    const k = this.randomness;
    m.motion = {
      mode: 'rail', rail, s,
      v: v * (1 + this.rng.range(-0.3, 0.3) * k),
      sway: 0,
      swayV: this.rng.range(-14, 14) * k,
      drag: 1 + this.rng.range(-0.5, 0.5) * k,
    };
  }

  private hop(m: Marble, from: V3, target: Target): void {
    const to = this.targetPoint(target);
    const drop = Math.max(0, from.y - to.y);
    const flat = Math.hypot(to.x - from.x, to.z - from.z);
    const dur = Math.max(Math.sqrt((2 * drop) / G), flat / Math.max(1.6, m.speed), DT);
    m.motion = { mode: 'hop', from: { ...from }, t: 0, dur, target };
  }

  private targetPoint(t: Target): V3 {
    if (t.kind === 'rail') return RAILS[t.id].ballPoint(0, 0);
    if (t.kind === 'cup') return LIFTS[t.index].cup(this.motor);
    const b = BOWLS[t.id];
    return { x: t.x, y: bowlHeight(b, Math.hypot(t.x - b.x, t.z - b.z)), z: t.z };
  }

  /** 入口是否淨空；已越過讓路線、即將接續滑入的珠子也算佔用 */
  private railClear(id: RailId, self?: Marble): boolean {
    return !this.marbles.some((o) => {
      if (o === self) return false;
      const q = o.motion;
      return (
        (q.mode === 'rail' && FLUSH[q.rail]?.includes(id) && q.s > RAILS[q.rail].length - YIELD + 1e-6) ||
        (q.mode === 'rail' && q.rail === id && q.s < DIAMETER * 1.08) ||
        (q.mode === 'hop' && q.target.kind === 'rail' && q.target.id === id)
      );
    });
  }

  /** 碟口附近沒有繞行中的珠子才放行 */
  private mouthClear(exit: RailExit, rail: Rail): boolean {
    if (exit.kind !== 'bowl') return true;
    const p = rail.point(rail.length);
    return !this.marbles.some((o) => o.motion.mode === 'bowl' && o.motion.bowl === exit.id && dist(o.pos, p) < 0.8);
  }

  private step(): void {
    this.time += DT;
    // 馬達轉速緩慢漂移：否則固定週期會把每圈時間「量化」成幾種重複數值
    this.motorDrift += (-0.5 * this.motorDrift + this.rng.range(-1, 1) * 9) * DT;
    const speed = 1 + Math.max(-0.35, Math.min(0.35, this.motorDrift * this.randomness));
    this.motor += (DT / MOTOR_PERIOD) * Math.PI * 2 * speed;
    for (const m of this.marbles) {
      m.prev.x = m.pos.x;
      m.prev.y = m.pos.y;
      m.prev.z = m.pos.z;
    }
    this.serveLifts();
    for (const m of this.marbles) {
      if (m.motion.mode === 'rail') this.stepRail(m, m.motion);
      else if (m.motion.mode === 'bowl') this.stepBowl(m, m.motion);
      else if (m.motion.mode === 'hop') this.stepHop(m, m.motion);
    }
    this.resolveRailContacts();
    this.resolveBowlContacts();
    for (const m of this.marbles) this.place(m);
  }

  private serveLifts(): void {
    LIFTS.forEach((lift, i) => {
      const m = this.cups[i];
      if (!m || m.motion.mode !== 'cup' || !lift.atTop(this.motor) || !this.railClear(lift.next)) return;
      this.cups[i] = null;
      this.hop(m, m.pos, { kind: 'rail', id: lift.next, v: 0.9 });
      if (i === LIFTS.length - 1) {
        if (m.lapping) {
          this.laps.push({ ball: m.id, seconds: this.time - m.lapStart });
          if (this.laps.length > 50) this.laps.shift();
          this.totalLaps += 1;
        }
        m.lapping = true;
        m.laps += 1;
        m.lapStart = this.time;
      }
    });
  }

  private stepRail(m: Marble, q: Extract<Motion, { mode: 'rail' }>): void {
    const rail = RAILS[q.rail];
    const slope = rail.slope(q.s);
    const accel = -ROLL * G * slope - q.drag * (0.42 * q.v + 0.22 * q.v * q.v) + (m.boostUntil > this.time ? BOOST.rail : 0);
    q.v = Math.max(q.v + accel * DT, Math.min(MIN_CREEP, q.v + 2 * DT));
    const before = q.s;
    q.s += q.v * DT;
    const exit = RAIL_EXITS[q.rail];
    const flush = FLUSH[q.rail];
    const line = rail.length - (exit.kind === 'bowl' ? BOWL_YIELD[exit.id] : YIELD);
    if (before <= line && q.s > line && !(flush ? flush.every((id) => this.railClear(id, m)) : this.mouthClear(exit, rail))) {
      q.s = line;
      q.v = 0;
    }

    // 溝槽側擺：重力回正 + 過彎離心 + 木紋微擾
    const rho = 0.08;
    const lateral = -q.v * q.v * rail.curvature(q.s);
    const noise = this.rng.range(-1, 1) * 900 * this.randomness * Math.min(1, q.v / 2);
    q.swayV += ((-G * Math.sin(q.sway) + lateral * Math.cos(q.sway)) / rho - 7 * q.swayV + noise) * DT;
    q.sway = Math.max(-1.1, Math.min(1.1, q.sway + q.swayV * DT));
    m.speed = q.v;

    if (q.rail === 'top' && this.switchOwner !== m.id && q.s > rail.length - 0.9) this.chooseRoute(m);
    if (q.s >= rail.length) this.leaveRail(m, q);
  }

  /** 撥片：亂數 0 時嚴格左右交替，越高越接近擲硬幣 */
  private chooseRoute(m: Marble): void {
    this.switchOwner = m.id;
    if (this.shortcutOdds) {
      this.route = this.rng.next() < this.shortcutOdds(m.id) ? 'dish' : 'funnel';
      return;
    }
    const alternate: BowlId = this.route === 'funnel' ? 'dish' : 'funnel';
    const stay = this.rng.next() < 0.5 * this.randomness;
    this.route = stay ? this.route : alternate;
  }

  private leaveRail(m: Marble, q: Extract<Motion, { mode: 'rail' }>): void {
    const rail = RAILS[q.rail];
    const exit = RAIL_EXITS[q.rail];
    const wait = () => {
      q.s = rail.length;
      q.v = 0;
      m.speed = 0;
    };
    const end = rail.ballPoint(rail.length, q.sway);
    if (exit.kind === 'lift') {
      if (this.cups[exit.index] || !LIFTS[exit.index].atBottom(this.motor)) return wait();
      this.cups[exit.index] = m;
      this.hop(m, end, { kind: 'cup', index: exit.index });
    } else if (exit.kind === 'bowl') {
      const b = BOWLS[exit.id];
      const t = rail.tangent(rail.length);
      const k = this.randomness;
      const speed = Math.max(1.2, q.v) * (1 + this.rng.range(-0.3, 0.2) * k);
      const turn = this.rng.range(-0.1, 0.45) * k;
      // 兩個碟都以同一方向旋入；turn > 0 代表往碟心偏
      const inX = b.x - end.x;
      const inZ = b.z - end.z;
      const il = Math.hypot(inX, inZ);
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      this.hop(m, end, {
        kind: 'bowl', id: exit.id, x: end.x, z: end.z,
        vx: speed * (t.x * c + (inX / il) * s),
        vz: speed * (t.z * c + (inZ / il) * s),
      });
    } else {
      const id = exit.kind === 'rail' ? exit.id : this.route === 'funnel' ? 'toFunnel' : 'toDish';
      if (!this.railClear(id, m)) return wait();
      if (exit.kind === 'switch') {
        this.routeCount[this.route] += 1;
        this.switchOwner = -1;
      }
      // 塔出口與前槽垂直交會，轉向時會損失速度
      this.hop(m, end, { kind: 'rail', id, v: q.rail === 'tower' ? 0.5 : q.v });
    }
  }

  private stepBowl(m: Marble, q: Extract<Motion, { mode: 'bowl' }>): void {
    const b = BOWLS[q.bowl];
    let dx = q.x - b.x;
    let dz = q.z - b.z;
    let r = Math.max(1e-4, Math.hypot(dx, dz));
    const boosted = m.boostUntil > this.time;
    const pull = -ROLL * G * bowlSlope(b, r) - (boosted ? BOOST.pull : 0);
    const speed = Math.hypot(q.vx, q.vz);
    const drag = q.drag * (0.24 + 0.05 * speed) + (boosted ? BOOST.drag : 0);
    q.vx += ((pull * dx) / r - drag * q.vx) * DT;
    q.vz += ((pull * dz) / r - drag * q.vz) * DT;
    q.x += q.vx * DT;
    q.z += q.vz * DT;
    dx = q.x - b.x;
    dz = q.z - b.z;
    r = Math.max(1e-4, Math.hypot(dx, dz));
    m.speed = Math.hypot(q.vx, q.vz);
    const vr = (q.vx * dx + q.vz * dz) / r;
    if (r > b.rMax) {
      this.bounce(q, b, dx / r, dz / r, b.rMax, vr, vr > 0 ? 1.35 : 0);
      if (vr > 0.6) this.emit('click', m.pos, vr * 0.4);
    } else if (r < b.hole) {
      if (this.railClear(b.next)) {
        const from = { x: q.x, y: bowlHeight(b, r), z: q.z };
        this.hop(m, from, { kind: 'rail', id: b.next, v: 1.1 });
      } else {
        this.bounce(q, b, dx / r, dz / r, b.hole, vr, vr < 0 ? 1.4 : 0);
      }
    }
  }

  private bounce(
    q: { x: number; z: number; vx: number; vz: number },
    b: BowlSpec, nx: number, nz: number, r: number, vr: number, k: number
  ): void {
    q.x = b.x + nx * r;
    q.z = b.z + nz * r;
    q.vx -= k * vr * nx;
    q.vz -= k * vr * nz;
  }

  private stepHop(m: Marble, q: Extract<Motion, { mode: 'hop' }>): void {
    q.t += DT;
    if (q.t < q.dur) return;
    const to = this.targetPoint(q.target);
    const fall = Math.max(0, q.from.y - to.y);
    if (fall > 0.05) this.emit('land', to, Math.sqrt(2 * G * fall) * 0.12);
    const t = q.target;
    if (t.kind === 'rail') this.enterRail(m, t.id, 0, t.v);
    else if (t.kind === 'cup') {
      m.motion = { mode: 'cup', index: t.index };
      m.speed = 0;
      this.emit('lift', to, 0.35);
    } else {
      m.motion = {
        mode: 'bowl', bowl: t.id, x: t.x, z: t.z, vx: t.vx, vz: t.vz,
        drag: 1 + this.rng.range(-0.45, 0.45) * this.randomness,
      };
    }
  }

  private resolveRailContacts(): void {
    for (const id of Object.keys(RAILS) as RailId[]) {
      const row: { m: Marble; q: Extract<Motion, { mode: 'rail' }> }[] = [];
      for (const m of this.marbles) {
        if (m.motion.mode === 'rail' && m.motion.rail === id) row.push({ m, q: m.motion });
      }
      if (row.length < 2) continue;
      row.sort((a, b) => b.q.s - a.q.s);
      for (let i = 1; i < row.length; i++) {
        const a = row[i - 1].q;
        const b = row[i].q;
        if (b.s <= a.s - DIAMETER) continue;
        b.s = a.s - DIAMETER;
        const rel = b.v - a.v;
        if (rel > 0) {
          // 等質量、恢復係數 0.55
          const mean = (a.v + b.v) / 2;
          a.v = mean + rel * 0.275;
          b.v = Math.max(0, mean - rel * 0.275);
          if (rel > 0.5) this.emit('click', row[i].m.pos, rel * 0.4);
        }
      }
    }
  }

  private resolveBowlContacts(): void {
    for (let i = 0; i < this.marbles.length; i++) {
      const a = this.marbles[i].motion;
      if (a.mode !== 'bowl') continue;
      this.avoidFalling(this.marbles[i], a);
      for (let j = i + 1; j < this.marbles.length; j++) {
        const b = this.marbles[j].motion;
        if (b.mode !== 'bowl' || b.bowl !== a.bowl) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.max(1e-4, Math.hypot(dx, dz));
        if (d >= DIAMETER) continue;
        const nx = dx / d;
        const nz = dz / d;
        const push = (DIAMETER - d) / 2;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;
        const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (rel <= 0) continue;
        const imp = rel * 0.93;
        a.vx -= imp * nx;
        a.vz -= imp * nz;
        b.vx += imp * nx;
        b.vz += imp * nz;
        if (rel > 0.3) this.emit('click', this.marbles[i].pos, rel * 0.5);
      }
    }
  }

  /** 碟中珠子不可穿過正在落入洞口、或正要進碟的珠子 */
  private avoidFalling(m: Marble, q: Extract<Motion, { mode: 'bowl' }>): void {
    for (const o of this.marbles) {
      const p = o.motion;
      const entering = p.mode === 'rail' && (p.rail === 'toFunnel' || p.rail === 'toDish') && p.s > RAILS[p.rail].length - 1.2;
      if (p.mode !== 'hop' && !entering) continue;
      const dy = o.pos.y - m.pos.y;
      const reach = Math.sqrt(Math.max(0, DIAMETER * DIAMETER - dy * dy));
      const dx = q.x - o.pos.x;
      const dz = q.z - o.pos.z;
      const d = Math.hypot(dx, dz);
      if (d >= reach) continue;
      const nx = d > 1e-4 ? dx / d : 1;
      const nz = d > 1e-4 ? dz / d : 0;
      const step = Math.min(reach - d, 0.03);
      q.x += nx * step;
      q.z += nz * step;
      const vn = q.vx * nx + q.vz * nz;
      if (vn < 0) {
        q.vx -= 1.4 * vn * nx;
        q.vz -= 1.4 * vn * nz;
      }
    }
  }

  private place(m: Marble): void {
    const q = m.motion;
    if (q.mode === 'rail') RAILS[q.rail].ballPoint(q.s, q.sway, m.pos);
    else if (q.mode === 'cup') LIFTS[q.index].cup(this.motor, m.pos);
    else if (q.mode === 'bowl') {
      const b = BOWLS[q.bowl];
      m.pos.x = q.x;
      m.pos.z = q.z;
      m.pos.y = bowlHeight(b, Math.hypot(q.x - b.x, q.z - b.z));
    } else {
      const to = this.targetPoint(q.target);
      const u = Math.max(0, Math.min(1, q.t / q.dur));
      m.pos.x = q.from.x + (to.x - q.from.x) * u;
      m.pos.z = q.from.z + (to.z - q.from.z) * u;
      // 進出杯子時要翻過杯緣，加一點拋物線高度
      const cup = q.target.kind === 'cup' || (q.target.kind === 'rail' && LIFTS.some((l) => l.next === (q.target as { id?: RailId }).id));
      m.pos.y = q.from.y + (to.y - q.from.y) * u * u + (cup ? 0.68 * u * (1 - u) : 0);
    }
  }

  private emit(type: SimEvent['type'], pos: V3, strength: number): void {
    if (this.events.length < 64) this.events.push({ type, pos: { ...pos }, strength: Math.min(1, strength) });
  }
}
