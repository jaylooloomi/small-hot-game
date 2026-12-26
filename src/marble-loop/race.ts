import { RAILS } from './layout';
import type { Marble, MarbleSimulation } from './simulation';

export const MIN_RACERS = 2;
export const MAX_RACERS = 12;
/** 倒數長度（模擬秒） */
export const COUNTDOWN = 2.4;
/** 前幾名衝線後結束，其餘依當下位置排名 */
const PODIUM = 3;
/** 數字越小，追趕效果越強（秒） */
const CATCH_UP = 32;

/** 預設選手都是圓的食物 */
export const DEFAULT_NAMES = [
  '珍珠', '貢丸', '芋圓', '湯圓', '地瓜球', '魚丸', '花生', '龍眼', '蛋黃', '梅子', '軟糖', '荔枝',
] as const;
/** 彼此好分辨的 12 色 */
export const RACE_COLORS = [
  '#ff5a4f', '#ffd23f', '#3fa7ff', '#4fd36b', '#ff8ad1', '#ff9a2e',
  '#9b6bff', '#33d6cc', '#f4f4f4', '#b7e23a', '#c98a5a', '#5a6cff',
] as const;

/** 各段起點到終點線的典型剩餘秒數（實測中位數），讓走小碟捷徑的人名次立刻往前跳 */
const LEFT: Record<string, readonly [atStart: number, atEnd: number]> = {
  toFunnel: [55, 53.5], funnel: [53.5, 46.4], spiral: [46.4, 27.2], front: [27.2, 19.7],
  toDish: [36.2, 34.9], dish: [34.9, 25.4], tower: [25.4, 19.7],
  feed: [19.7, 17.6], cup0: [17.6, 16.2], mid: [16.2, 9.4], cup1: [9.4, 8], upper: [8, 1.4], cup2: [1.4, 0],
  top: [47.5, 46],
};
export const LAP = 47.5;

function secondsLeft(m: Marble): number {
  const q = m.motion;
  if (q.mode === 'rail') {
    const [a, b] = LEFT[q.rail];
    return a + (b - a) * Math.min(1, q.s / RAILS[q.rail].length);
  }
  if (q.mode === 'bowl') return (LEFT[q.bowl][0] + LEFT[q.bowl][1]) / 2;
  if (q.mode === 'cup') return LEFT[`cup${q.index}`]?.[0] ?? LAP;
  return q.target.kind === 'cup' ? LEFT[`cup${q.target.index}`][0] : LEFT[q.target.id][0];
}

export interface Racer {
  readonly marbleId: number;
  name: string;
  readonly color: string;
  laps: number;
  boosts: number;
  boostQueued: boolean;
  /** 比賽秒數；null 代表還沒衝線 */
  finish: number | null;
  /** 預估到終點還要幾秒 */
  eta: number;
}

export type RaceEvent =
  | { type: 'go' }
  | { type: 'lead'; racer: Racer; passed: Racer }
  | { type: 'climb'; racer: Racer; rank: number }
  | { type: 'lastLap'; racer: Racer }
  | { type: 'boost'; racer: Racer }
  | { type: 'finish'; racer: Racer; rank: number }
  | { type: 'done' };

export class MarbleRace {
  phase: 'countdown' | 'running' | 'done' = 'countdown';
  readonly racers: Racer[];
  /** 目前名次，第一名在前 */
  order: Racer[];
  private readonly t0: number;
  private announced: Racer[];
  private pending = 0;
  private lastLapCalled = false;

  constructor(private readonly sim: MarbleSimulation, names: readonly string[], readonly laps: number) {
    const list = names.slice(0, MAX_RACERS);
    const marbles = sim.startGrid(list.length, COUNTDOWN);
    this.t0 = sim.time + COUNTDOWN;
    this.racers = list.map((name, i) => ({
      marbleId: marbles[i].id, name, color: RACE_COLORS[i], laps: 0, boosts: 1, boostQueued: false, finish: null, eta: 0,
    }));
    this.order = [...this.racers];
    this.announced = this.order;
    // 撥片偏心：預估落後越多越容易走捷徑，讓比賽到最後都有懸念
    sim.shortcutOdds = (id) => {
      const live = this.order.filter((o) => o.finish === null);
      const me = live.find((o) => o.marbleId === id);
      if (!me || live.length < 2) return 0.5;
      const mean = live.reduce((sum, o) => sum + o.eta, 0) / live.length;
      return Math.max(0.12, Math.min(0.88, 0.45 + (me.eta - mean) / CATCH_UP));
    };
  }

  /** 離開比賽、恢復一般撥片規則 */
  dispose(): void {
    this.sim.shortcutOdds = null;
  }

  get elapsed(): number {
    return Math.max(0, this.sim.time - this.t0);
  }
  get countdown(): number {
    return Math.max(0, this.t0 - this.sim.time);
  }

  /** 每位選手一次。珠子剛好在半空時先記著，落地就生效。 */
  boost(racer: Racer): boolean {
    if (this.phase !== 'running' || racer.boosts <= 0 || racer.finish !== null) return false;
    racer.boosts -= 1;
    racer.boostQueued = true;
    return true;
  }

  update(): RaceEvent[] {
    const out: RaceEvent[] = [];
    if (this.phase === 'done') return out;
    if (this.phase === 'countdown') {
      if (this.countdown > 0) return out;
      this.phase = 'running';
      out.push({ type: 'go' });
    }
    for (const r of this.racers) {
      const m = this.sim.marbles.find((o) => o.id === r.marbleId);
      if (!m) continue;
      if (r.boostQueued && this.sim.boost(r.marbleId)) {
        r.boostQueued = false;
        out.push({ type: 'boost', racer: r });
      }
      if (r.finish !== null) continue;
      if (m.laps > r.laps) {
        r.laps = m.laps;
        if (r.laps >= this.laps) {
          r.finish = this.elapsed;
          r.eta = 0;
          const rank = this.racers.filter((o) => o.finish !== null).length;
          out.push({ type: 'finish', racer: r, rank });
          continue;
        }
        if (!this.lastLapCalled && r.laps === this.laps - 1) {
          this.lastLapCalled = true;
          out.push({ type: 'lastLap', racer: r });
        }
      }
      r.eta = (this.laps - 1 - r.laps) * LAP + secondsLeft(m);
    }
    this.order = [...this.racers].sort((a, b) => {
      if (a.finish !== null || b.finish !== null) return (a.finish ?? Infinity) - (b.finish ?? Infinity);
      return a.eta - b.eta;
    });
    this.announce(out);
    const done = this.racers.filter((r) => r.finish !== null).length;
    if (done >= Math.min(PODIUM, this.racers.length)) {
      this.phase = 'done';
      out.push({ type: 'done' });
    }
    return out;
  }

  /** 名次變動維持 0.8 秒以上才播報，避免兩顆互換時洗版 */
  private announce(out: RaceEvent[]): void {
    const same = this.order.every((r, i) => r === this.announced[i]);
    if (same || this.elapsed < 9) {
      if (this.elapsed < 9) this.announced = this.order;
      this.pending = this.sim.time;
      return;
    }
    if (this.sim.time - this.pending < 0.8) return;
    const before = this.announced;
    this.announced = this.order;
    this.pending = this.sim.time;
    const lead = this.order[0];
    if (lead !== before[0]) {
      if (lead.finish === null) out.push({ type: 'lead', racer: lead, passed: before[0] });
      return;
    }
    let best: Racer | null = null;
    let gain = 1;
    this.order.forEach((r, i) => {
      const up = before.indexOf(r) - i;
      if (up > gain && r.finish === null) {
        gain = up;
        best = r;
      }
    });
    if (best) out.push({ type: 'climb', racer: best, rank: this.order.indexOf(best) + 1 });
  }
}

/** 清理名字：去控制字元、去重、限制長度與人數 */
export function cleanNames(raw: readonly string[]): string[] {
  const out: string[] = [];
  for (const line of raw) {
    const chars = Array.from(line.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim());
    const name = chars.slice(0, 12).join('');
    if (name && !out.includes(name)) out.push(name);
    if (out.length >= MAX_RACERS) break;
  }
  return out;
}

/** 人數不足時用預設選手補滿 */
export function fillNames(names: readonly string[], target: number, spare: readonly string[] = DEFAULT_NAMES): string[] {
  const out = [...names];
  for (const n of spare) {
    if (out.length >= target) break;
    if (!out.includes(n)) out.push(n);
  }
  return out;
}
