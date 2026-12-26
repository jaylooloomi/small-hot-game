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

const PINCH_TIME = 0.6;
/** 門開到多少算安全、多少算完美 */
export const GOOD_OPEN = 0.5;
export const PERFECT_OPEN = 0.9;
export type PokeResult = 'pinch' | 'good' | 'perfect';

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
  /** 演出倍速；門的開合時機不受影響，反應難度才不會跟著亂跳 */
  speed = 1;
  /** 挑戰模式：戳的時機會影響成敗 */
  skill = false;
  /** 玩家預先點好的下一枚 */
  nextPick: CoinRest | null = null;

  private rng: SeededRng;
  /** 錢堆用獨立亂數：每日同題時，不管怎麼玩，每次補的錢都一樣 */
  private pileRng: SeededRng;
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
  private swallowed: CoinKind[] = [];
  private pinchLeft = 0;

  constructor(seed: number) {
    this.rng = new SeededRng(seed);
    this.pileRng = new SeededRng(seed ^ 0x2f6b1d);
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
    if (this.waiting) return this.poke() !== null;
    return !this.cycle && !this.queued && this.feed(coins ?? this.nextCoins());
  }

  /** 餵硬幣。演出中也能先點好下一枚（只留一格，後點的蓋掉先點的）。 */
  feed(coins: 1 | 2, pick: CoinRest | null = null): boolean {
    if (pick && !(this.pile.includes(pick) && this.isFree(pick))) return false;
    this.queued = coins;
    this.nextPick = pick;
    return true;
  }

  /** 卡住時戳一下。只有挑戰模式會失敗：門正在關就會夾到手。 */
  poke(): PokeResult | null {
    if (!this.waiting || this.pinchLeft > 0) return null;
    const open = this.doorOpenness;
    if (this.skill && open < GOOD_OPEN) {
      this.pinchLeft = PINCH_TIME;
      return 'pinch';
    }
    this.passGate();
    return this.skill && open >= PERFECT_OPEN ? 'perfect' : 'good';
  }

  /** 0 = 門夾緊、1 = 全開。每卡一次開合就快一點。 */
  get doorOpenness(): number {
    const hz = Math.min(1.15, 0.6 + this.stats.jams * 0.05);
    return 0.5 - 0.5 * Math.cos(this.waited * hz * Math.PI * 2);
  }

  /** 夾到手的動畫進度 0..1，沒有夾到時為 0 */
  get pinch(): number {
    return this.pinchLeft > 0 ? 1 - this.pinchLeft / PINCH_TIME : 0;
  }

  /** 挑戰模式卡住、還沒戳之前，門會自己一開一合 */
  get doorSwinging(): boolean {
    return this.skill && this.waiting;
  }

  /** 清空進度重新開始（進出挑戰模式用） */
  reset(seed?: number): void {
    if (seed !== undefined) {
      this.rng = new SeededRng(seed);
      this.pileRng = new SeededRng(seed ^ 0x2f6b1d);
    }
    this.cycle = null;
    this.waiting = false;
    this.pinchLeft = 0;
    this.queued = this.nextPick = null;
    this.queue = [];
    this.swallowed = [];
    this.idleLeft = 0.5;
    Object.assign(this.stats, { eaten: 0, jams: 0, cycles: 0 });
    this.refill();
  }

  /** 沒人來戳時自己通過，不算玩家的成績 */
  releaseJam(): void {
    if (this.waiting && this.pinchLeft <= 0) this.passGate();
  }

  cancelQueued(): void {
    this.queued = this.nextPick = null;
  }

  drainSwallowed(): CoinKind[] {
    const s = this.swallowed;
    this.swallowed = [];
    return s;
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
    this.refillAge += dt * this.speed;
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
      if (this.pinchLeft > 0) {
        this.pinchLeft -= dt;
        // 收手後從「門剛關上」重新算，不會一恢復就又能亂按中
        if (this.pinchLeft <= 0) this.waited = 0;
        return;
      }
      if (!this.auto || this.waited < c.gates[this.gateIdx].autoDelay) return;
      this.passGate();
    }
    let next = this.clock + dt * this.speed;
    const gate = c.gates[this.gateIdx];
    if (gate && next >= gate.t) {
      next = gate.t;
      this.waiting = true;
      this.waited = 0;
    }
    this.clock = next;
    while (this.eventIdx < c.events.length && c.events[this.eventIdx].t <= this.clock) {
      const { name, coin } = c.events[this.eventIdx++];
      if (name === 'clink') {
        this.stats.eaten++;
        this.swallowed.push(c.coinKinds[coin ?? 0]);
      }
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
    const picks = [this.nextPick ? this.take(this.nextPick) : this.takeTop()];
    this.queued = this.nextPick = null;
    if (coins === 2) picks.push(this.takeNearest(picks[0]));
    this.cycle = buildCycle(this.rng, createPlan(this.rng, coins, this.skill), picks);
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

  private take(pick: CoinRest): CoinRest {
    this.pile.splice(this.pile.indexOf(pick), 1);
    return pick;
  }

  /** 只拿最上層的硬幣，才不會從底下抽走一枚、讓上面的浮空 */
  private takeTop(): CoinRest {
    const free = this.pile.filter((p) => this.isFree(p));
    return this.take(free[this.rng.int(0, free.length - 1)]);
  }

  private takeNearest(to: CoinRest): CoinRest {
    const d = (p: CoinRest): number => Math.hypot(p.x - to.x, p.z - to.z);
    return this.take(this.pile.filter((p) => this.isFree(p)).reduce((m, p) => (d(p) < d(m) ? p : m)));
  }

  /** 上面沒有壓著別的硬幣，才拿得起來 */
  isFree(p: CoinRest): boolean {
    return !this.pile.some(
      (q) => q !== p && q.y > p.y + COIN_H * 0.5 && Math.hypot(q.x - p.x, q.z - p.z) < COIN_R * 2
    );
  }

  /** 補滿桌上的錢堆：隨機散落，重疊的就往上疊一層 */
  private refill(): void {
    this.refillAge = 0;
    this.queued = this.nextPick = null;
    this.pile = [];
    // 試太多次就放寬堆疊高度，保證一定補得滿、不會無窮迴圈
    for (let tries = 0; this.pile.length < PILE_CAPACITY; tries++) {
      const ang = this.pileRng.range(0, Math.PI * 2);
      const rad = Math.sqrt(this.pileRng.next());
      const x = 0.75 + Math.cos(ang) * rad * 1.75;
      const z = 2.42 + Math.sin(ang) * rad * 0.6;
      let y = COIN_H / 2;
      for (const q of this.pile) {
        if (Math.hypot(q.x - x, q.z - z) < COIN_R * 2) y = Math.max(y, q.y + COIN_H);
      }
      if (y > COIN_H * (3 + tries / 100)) continue;
      const k = this.pileRng.next();
      // 第一枚最先落下、最容易被壓在底下：每堆恰好一枚幸運幣
      const kind: CoinKind = this.pile.length === 0 ? 'lucky' : k < 0.62 ? 'silver' : k < 0.88 ? 'gold' : 'copper';
      this.pile.push({ x, y, z, rx: 0, ry: this.pileRng.range(0, Math.PI * 2), rz: 0, kind });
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
