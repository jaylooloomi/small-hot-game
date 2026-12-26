import { SeededRng } from '../engine/prng';
import { BUBBLE_COUNT, LevelGenerator, LevelKind, LevelSpec, Wave, countPresses } from './levels';

export type GameMode = 'challenge' | 'zen' | 'auto';
export type Phase = 'idle' | 'intro' | 'show' | 'play' | 'gap' | 'clear' | 'fail' | 'over';

export type SimEvent =
  | { type: 'level'; spec: LevelSpec; swapShell: boolean; introMs: number }
  | { type: 'go' }
  | { type: 'pop'; index: number; points: number; combo: number; done: boolean }
  | { type: 'miss'; index: number }
  | { type: 'trap'; index: number }
  | { type: 'wave' }
  | { type: 'tier'; mult: number }
  | { type: 'clear'; bonus: number; perfect: boolean; lifeUp: boolean; clutch: boolean }
  | { type: 'timeout'; lives: number }
  | { type: 'over' };

export const MAX_LIVES = 3;
export const INTRO_MS = 380;
export const SWAP_MS = 1200;
/** 這局第一次遇到的玩法，多給一點時間讀說明 */
export /** 魔王登場演出 */
const BOSS_MS = 700;
const LEARN_MS = 800;
/** 剩不到這個比例才過關，算「千鈞一髮」 */
export const CLUTCH_RATIO = 0.12;
const AUTO_PACE_CAP = 22;
const GAP_MS = 110;
const CLEAR_MS = 460;
const CLUTCH_MS = 900;
const FAIL_MS = 950;
const TIERS: readonly (readonly [number, number])[] = [[70, 5], [35, 3], [15, 2], [0, 1]];

export function multiplierFor(combo: number): number {
  return TIERS.find(([c]) => combo >= c)![1];
}

export class BubbleSimulation {
  phase: Phase = 'idle';
  mode: GameMode = 'auto';
  spec!: LevelSpec;
  need: number[] = Array(BUBBLE_COUNT).fill(0);
  trap: boolean[] = Array(BUBBLE_COUNT).fill(false);
  /** memory 關按錯時短暫重新亮燈 */
  revealMs = 0;
  level = 0;
  score = 0;
  combo = 0;
  bestCombo = 0;
  pops = 0;
  lives = MAX_LIVES;
  timeLeft = 0;
  events: SimEvent[] = [];

  private gen!: LevelGenerator;
  private autoRng!: SeededRng;
  private autoTimer = 0;
  private phaseMs = 0;
  waveIdx = 0;
  private attempt = 0;
  private clean = true;
  private lastShell = -1;
  private seen = new Set<LevelKind>();
  /** 最後一次逾時的玩法，結算時告訴玩家輸給誰 */
  lostTo: LevelKind | null = null;
  clutches = 0;

  start(mode: GameMode, seed: number): void {
    this.mode = mode;
    this.gen = new LevelGenerator(seed, mode === 'auto' ? AUTO_PACE_CAP : Infinity);
    this.autoRng = new SeededRng(seed ^ 0x5bd1e995);
    this.level = 1;
    this.score = this.combo = this.bestCombo = this.pops = this.attempt = 0;
    this.lives = MAX_LIVES;
    this.lastShell = -1;
    this.events = [];
    this.seen.clear();
    this.lostTo = null;
    this.clutches = 0;
    this.beginLevel();
  }

  drain(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** 畫面上這顆現在是否該亮（memory 關在作答時是暗的）。 */
  isLit(i: number): boolean {
    if (this.phase === 'show') return this.need[i] > 0;
    if (this.phase !== 'play' && this.phase !== 'fail') return false;
    if (this.spec.kind === 'memory' && this.phase === 'play' && this.revealMs <= 0) return false;
    return this.need[i] > 0 || this.trap[i];
  }

  press(i: number): void {
    if (this.phase !== 'play' || i < 0 || i >= BUBBLE_COUNT) return;
    if (this.need[i] > 0) {
      this.need[i]--;
      this.pops++;
      const before = multiplierFor(this.combo);
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      const mult = multiplierFor(this.combo);
      const points = 10 * mult;
      this.score += points;
      this.events.push({ type: 'pop', index: i, points, combo: this.combo, done: this.need[i] === 0 });
      if (mult > before) this.events.push({ type: 'tier', mult });
      if (this.need.every((n) => n === 0)) this.finishWave();
      return;
    }
    this.combo = 0;
    this.clean = false;
    const isTrap = this.trap[i];
    if (this.mode !== 'zen') this.timeLeft -= isTrap ? 1200 : 400;
    if (this.spec.kind === 'memory') this.revealMs = 420;
    this.events.push({ type: isTrap ? 'trap' : 'miss', index: i });
  }

  update(dtMs: number): void {
    if (this.phase === 'idle' || this.phase === 'over') return;
    if (this.phase === 'play') {
      this.revealMs = Math.max(0, this.revealMs - dtMs);
      if (this.mode === 'auto') this.autoPlay(dtMs);
      if (this.phase !== 'play') return;
      if (this.mode !== 'zen') this.timeLeft -= dtMs;
      if (this.timeLeft <= 0) this.timeout();
      return;
    }
    this.phaseMs -= dtMs;
    if (this.phaseMs > 0) return;
    switch (this.phase) {
      case 'intro':
        this.loadWave(this.spec.waves[0]);
        if (this.spec.showMs > 0) this.enter('show', this.spec.showMs);
        else this.go();
        break;
      case 'show':
        this.go();
        break;
      case 'gap':
        this.loadWave(this.spec.waves[this.waveIdx]);
        this.phase = 'play';
        break;
      case 'clear':
        this.level++;
        this.attempt = 0;
        this.beginLevel();
        break;
      case 'fail':
        if (this.lives <= 0) {
          this.phase = 'over';
          this.events.push({ type: 'over' });
        } else {
          this.attempt++;
          this.beginLevel();
        }
        break;
    }
  }

  private enter(phase: Phase, ms: number): void {
    this.phase = phase;
    this.phaseMs = ms;
  }

  private go(): void {
    this.phase = 'play';
    this.autoTimer = 260;
    this.events.push({ type: 'go' });
  }

  private loadWave(w: Wave): void {
    this.need = w.need.slice();
    this.trap = w.trap.slice();
  }

  private beginLevel(): void {
    this.spec = this.gen.next(this.level, this.attempt);
    this.waveIdx = 0;
    this.clean = true;
    this.revealMs = 0;
    this.timeLeft = this.spec.timeMs;
    this.need.fill(0);
    this.trap.fill(false);
    const swapShell = this.spec.shellIndex !== this.lastShell;
    this.lastShell = this.spec.shellIndex;
    const learn = this.mode !== 'auto' && !this.seen.has(this.spec.kind) ? LEARN_MS : 0;
    this.seen.add(this.spec.kind);
    const introMs = (swapShell ? SWAP_MS : INTRO_MS) + learn + (this.spec.kind === 'boss' ? BOSS_MS : 0);
    this.enter('intro', introMs);
    this.events.push({ type: 'level', spec: this.spec, swapShell, introMs });
  }

  private finishWave(): void {
    this.trap.fill(false);
    this.waveIdx++;
    if (this.waveIdx < this.spec.waves.length) {
      this.events.push({ type: 'wave' });
      this.enter('gap', this.spec.kind === 'chase' ? 40 : GAP_MS);
      return;
    }
    const ratio = Math.max(0, this.timeLeft / this.spec.timeMs);
    const clutch = this.mode === 'challenge' && ratio < CLUTCH_RATIO;
    if (clutch) this.clutches++;
    // 獎金吃連擊倍率：守住連擊才會拉開分數，不再是每關固定兩百多分
    const base = 40 + (this.mode === 'zen' ? 0 : ratio * 60) + (this.clean ? 30 : 0) + (clutch ? 150 : 0);
    const bonus = Math.round(base * multiplierFor(this.combo) * (this.spec.kind === 'boss' ? 3 : 1));
    this.score += bonus;
    const lifeUp = this.mode === 'challenge' && this.spec.kind === 'boss' && this.lives < MAX_LIVES;
    if (lifeUp) this.lives++;
    this.events.push({ type: 'clear', bonus, perfect: this.clean, lifeUp, clutch });
    this.enter('clear', clutch ? CLUTCH_MS : CLEAR_MS);
  }

  private timeout(): void {
    this.timeLeft = 0;
    this.combo = 0;
    this.lostTo = this.spec.kind;
    if (this.mode === 'challenge') this.lives--;
    this.events.push({ type: 'timeout', lives: this.lives });
    this.enter('fail', FAIL_MS);
  }

  /** 自動演示：像影片裡那雙快手，節奏帶一點亂數。 */
  private autoPlay(dtMs: number): void {
    this.autoTimer -= dtMs;
    if (this.autoTimer > 0) return;
    const targets = this.need.flatMap((n, i) => (n > 0 ? [i] : []));
    if (targets.length === 0) return;
    this.press(targets[this.autoRng.int(0, targets.length - 1)]);
    const budget = (this.spec.timeMs / countPresses(this.spec)) * 0.5;
    this.autoTimer = Math.min(budget, 210) * this.autoRng.range(0.6, 1.25);
  }
}
