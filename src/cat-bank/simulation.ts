import { SeededRng } from '../engine/prng';
import {
  BankEvent,
  buildCycle,
  CoinKind,
  CoinPose,
  CoinRest,
  createPlan,
  Cycle,
  neutralPose,
  Pose,
} from './choreography';
import { COIN_H, COIN_R, PILE_CAPACITY } from './layout';

export interface BankStats {
  eaten: number;
  jams: number;
  cycles: number;
}

/** 剩這麼少就補一把新硬幣 */
const REFILL_AT = 5;
const REFILL_TIME = 1.7;

export type BankPhase = 'idle' | 'playing' | 'stuck';

/**
 * 無限循環導演：亂數劇本 → 時間軸 → 結束後回到同一個起始姿勢，再抽下一份劇本。
 * 不碰 DOM 與 Three.js；同一個 seed 會得到完全相同的演出。
 */
export class CatBankSimulation {
  readonly stats: BankStats = { eaten: 0, jams: 0, cycles: 0 };
  auto = true;
  pile: CoinRest[] = [];
  /** 補幣動畫經過秒數；大於 REFILL_TIME 代表已落定 */
  refillAge = 0;

  private rng: SeededRng;
  private cycle: Cycle | null = null;
  private clock = 0;
  private gateIdx = 0;
  private eventIdx = 0;
  private waiting = false;
  private waited = 0;
  private idleLeft: number;
  private bag: (1 | 2)[] = [1, 2, 1];
  private queue: BankEvent[] = [];
  private queued: 1 | 2 | null = null;

  constructor(seed: number) {
    this.rng = new SeededRng(seed);
    this.idleLeft = 0.5;
    this.refill();
  }

  get phase(): BankPhase {
    if (!this.cycle) return 'idle';
    return this.waiting ? 'stuck' : 'playing';
  }

  get settled(): boolean {
    return this.refillAge >= REFILL_TIME;
  }

  get currentCycle(): Cycle | null {
    return this.cycle;
  }

  /** 玩家動作：待機時投幣、卡住時伸手推。回傳是否有作用。 */
  act(coins?: 1 | 2): boolean {
    if (this.waiting) {
      this.passGate();
      return true;
    }
    if (!this.cycle && !this.queued) {
      this.queued = coins ?? this.nextCoins();
      return true;
    }
    return false;
  }

  step(dt: number): void {
    // 切成小步，分頁切回來時也不會跳過卡幣關卡
    let left = Math.min(Math.max(dt, 0), 0.25);
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 60);
      this.tick(h);
      left -= h;
    }
  }

  private tick(dt: number): void {
    this.refillAge += dt;
    if (!this.cycle) {
      this.idleLeft -= dt;
      if (!this.settled) return;
      if (this.queued) this.start(this.queued);
      else if (this.auto && this.idleLeft <= 0) this.start(this.nextCoins());
      return;
    }
    const c = this.cycle;
    if (this.waiting) {
      this.waited += dt;
      if (!this.auto || this.waited < c.gates[this.gateIdx].autoDelay) return;
      this.passGate();
    }
    let next = this.clock + dt;
    const gate = c.gates[this.gateIdx];
    if (gate && next >= gate.t) {
      next = gate.t;
      this.waiting = true;
      this.waited = 0;
    }
    this.clock = next;
    while (this.eventIdx < c.events.length && c.events[this.eventIdx].t <= this.clock) {
      const name = c.events[this.eventIdx++].name;
      if (name === 'clink') this.stats.eaten++;
      if (name === 'jam') this.stats.jams++;
      this.queue.push(name);
    }
    if (this.clock >= c.duration) this.finish();
  }

  private passGate(): void {
    this.waiting = false;
    this.gateIdx++;
  }

  private start(coins: 1 | 2): void {
    this.queued = null;
    const picks = [this.takeTop()];
    if (coins === 2) picks.push(this.takeNearest(picks[0]));
    this.cycle = buildCycle(this.rng, createPlan(this.rng, coins), picks);
    this.clock = 0;
    this.gateIdx = 0;
    this.eventIdx = 0;
    this.waiting = false;
  }

  private finish(): void {
    this.cycle = null;
    this.stats.cycles++;
    this.idleLeft = this.rng.range(0.15, 0.8);
    if (this.pile.length < REFILL_AT) this.refill();
  }

  /** 每三輪剛好一次「不小心拿到兩枚」，順序隨機 */
  private nextCoins(): 1 | 2 {
    if (this.bag.length === 0) {
      this.bag = [1, 1, 1];
      this.bag[this.rng.int(0, 2)] = 2;
    }
    return this.bag.pop()!;
  }

  /** 只拿最上層的硬幣，才不會從底下抽走一枚、讓上面的浮空 */
  private takeTop(): CoinRest {
    const free = this.pile.filter((p) => this.isFree(p));
    const pick = free[this.rng.int(0, free.length - 1)];
    this.pile.splice(this.pile.indexOf(pick), 1);
    return pick;
  }

  private takeNearest(to: CoinRest): CoinRest {
    const d = (p: CoinRest): number => Math.hypot(p.x - to.x, p.z - to.z);
    const pick = this.pile.filter((p) => this.isFree(p)).reduce((m, p) => (d(p) < d(m) ? p : m));
    this.pile.splice(this.pile.indexOf(pick), 1);
    return pick;
  }

  private isFree(p: CoinRest): boolean {
    return !this.pile.some(
      (q) => q !== p && q.y > p.y + COIN_H * 0.5 && Math.hypot(q.x - p.x, q.z - p.z) < COIN_R * 2
    );
  }

  /** 補滿桌上的錢堆：隨機散落，重疊的就往上疊一層 */
  private refill(): void {
    this.refillAge = 0;
    this.pile = [];
    // 試太多次就放寬堆疊高度，保證一定補得滿、不會無窮迴圈
    for (let tries = 0; this.pile.length < PILE_CAPACITY; tries++) {
      const ang = this.rng.range(0, Math.PI * 2);
      const rad = Math.sqrt(this.rng.next());
      const x = 0.75 + Math.cos(ang) * rad * 1.75;
      const z = 2.42 + Math.sin(ang) * rad * 0.6;
      let y = COIN_H / 2;
      for (const q of this.pile) {
        if (Math.hypot(q.x - x, q.z - z) < COIN_R * 2) y = Math.max(y, q.y + COIN_H);
      }
      if (y > COIN_H * (3 + tries / 100)) continue;
      const k = this.rng.next();
      const kind: CoinKind = k < 0.62 ? 'silver' : k < 0.88 ? 'gold' : 'copper';
      this.pile.push({ x, y, z, rx: 0, ry: this.rng.range(0, Math.PI * 2), rz: 0, kind });
    }
  }

  drainEvents(): BankEvent[] {
    const q = this.queue;
    this.queue = [];
    return q;
  }

  pose(): Pose {
    return this.cycle ? this.cycle.pose(this.clock) : neutralPose();
  }

  coins(): { pose: CoinPose; kind: CoinKind }[] {
    const c = this.cycle;
    if (!c) return [];
    return c.coins(this.clock).map((pose, i) => ({ pose, kind: c.coinKinds[i] }));
  }

  /** 補幣時每枚硬幣離桌面的高度（錯開落下＋一次小彈跳） */
  pileLift(index: number): number {
    const t = this.refillAge - (index / PILE_CAPACITY) * 0.8;
    if (t <= 0) return 9;
    const fall = 0.42;
    if (t < fall) return 6 * (1 - (t / fall) ** 2);
    const b = (t - fall) / 0.26;
    return b < 1 ? 0.35 * 4 * b * (1 - b) : 0;
  }
}
