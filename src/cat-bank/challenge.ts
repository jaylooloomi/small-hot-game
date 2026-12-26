import type { CoinKind } from './choreography';
import type { CatBankSimulation, PokeResult } from './simulation';

export const COIN_VALUE: Record<CoinKind, number> = { copper: 1, silver: 2, gold: 5, lucky: 20 };
export const ROUND_SECONDS = 60;
const PINCH_PENALTY = 2;
const PERFECT_BONUS = 4;
const GREED_MULT = 2;
const MAX_MULT = 5;

export type ChallengeNote =
  | { type: 'score'; points: number; kind: CoinKind }
  | { type: 'perfect'; points: number }
  | { type: 'pinch'; seconds: number }
  | { type: 'over' };

export type ChallengeState = 'ready' | 'running' | 'last' | 'over';

/**
 * 60 秒貪心挑戰：
 * 穩穩拿 1 枚沒有風險；貪心拿 2 枚分數加倍，但一定卡住，要抓門打開的時機戳進去。
 * 夾到手會斷連擊、扣時間。
 */
export class GreedChallenge {
  state: ChallengeState = 'ready';
  timeLeft = ROUND_SECONDS;
  score = 0;
  streak = 0;
  bestStreak = 0;
  perfects = 0;
  pinches = 0;
  private notes: ChallengeNote[] = [];
  private greedy = false;
  private abandoned = 0;

  constructor(private sim: CatBankSimulation, seed?: number) {
    sim.reset(seed);
    sim.auto = false;
    sim.skill = true;
    sim.speed = 1.75;
  }

  get multiplier(): number {
    return Math.min(MAX_MULT, 1 + Math.floor(this.streak / 2));
  }

  /** 計時從第一枚硬幣開始，看說明不扣時間 */
  onFeed(): void {
    if (this.state === 'ready') this.state = 'running';
  }

  onPoke(r: PokeResult): void {
    if (r === 'pinch') {
      this.pinches++;
      this.streak = 0;
      this.timeLeft = Math.max(0, this.timeLeft - PINCH_PENALTY);
      this.notes.push({ type: 'pinch', seconds: PINCH_PENALTY });
    } else if (r === 'perfect') {
      this.perfects++;
      this.add(PERFECT_BONUS * this.multiplier, (points) => ({ type: 'perfect', points }));
    }
  }

  step(dt: number): void {
    if (this.state === 'ready' || this.state === 'over') return;
    this.sim.speed = 1.75 + 0.55 * (1 - this.timeLeft / ROUND_SECONDS);
    if (this.sim.currentCycle) this.greedy = this.sim.currentCycle.plan.coins === 2;
    for (const kind of this.sim.drainSwallowed()) {
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.add(COIN_VALUE[kind] * this.multiplier * (this.greedy ? GREED_MULT : 1), (points) => ({ type: 'score', points, kind }));
    }
    if (this.state === 'running') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft === 0) {
        this.state = 'last';
        this.sim.cancelQueued();
      }
    }
    // 時間到還卡著又沒人戳：等 3 秒就自己通，這局才結束得了
    if (this.state === 'last' && this.sim.phase === 'stuck') {
      this.abandoned += dt;
      if (this.abandoned > 3) this.sim.releaseJam();
    }
    // 時間到了也讓貓把手上這枚吃完，分數照算
    if (this.state === 'last' && !this.sim.currentCycle) {
      this.state = 'over';
      this.notes.push({ type: 'over' });
    }
  }

  private add(points: number, note: (p: number) => ChallengeNote): void {
    this.score += points;
    this.notes.push(note(points));
  }

  drainNotes(): ChallengeNote[] {
    const n = this.notes;
    this.notes = [];
    return n;
  }

  /** 離開挑戰，把模擬還原成一般模式 */
  dispose(): void {
    this.sim.skill = false;
    this.sim.speed = 1;
    this.sim.reset();
  }
}
