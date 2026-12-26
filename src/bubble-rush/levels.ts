import { SeededRng } from '../engine/prng';

/** 真機的 3-4-3 泡泡排列；鍵盤 W E R / A S D F / Z X C 剛好是同樣的交錯形狀。 */
export const BUBBLE_COUNT = 10;
const DX = 1.16;
const DY = 1.02;
export const BUBBLE_POS: readonly (readonly [number, number])[] = [
  [-DX, DY], [0, DY], [DX, DY],
  [-1.5 * DX, 0], [-0.5 * DX, 0], [0.5 * DX, 0], [1.5 * DX, 0],
  [-DX, -DY], [0, -DY], [DX, -DY],
];
export const BUBBLE_KEYS = ['KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC'] as const;

/** 追燈下一顆亮起時手已經在動，反應配額比其他玩法少。 */
const CHASE_REACT = 0.5;

export type LevelKind = 'classic' | 'waves' | 'memory' | 'trap' | 'chase' | 'double' | 'boss';

/** need[i]：第 i 顆還要按幾下（0 = 不亮）；trap[i]：地雷燈，按到會扣時間。 */
export interface Wave {
  need: number[];
  trap: boolean[];
}

export interface LevelSpec {
  level: number;
  kind: LevelKind;
  waves: Wave[];
  timeMs: number;
  /** memory 專用：亮燈給玩家記的時間 */
  showMs: number;
  /** 第幾台機器；數字改變時畫面會翻面換機 */
  shellIndex: number;
  /** 視覺亂數：LED 配色、機身擺放角度 */
  ledRoll: number;
  yaw: number;
  tilt: number;
}

export const LEVELS_PER_SHELL = 3;

/** 手工設計的底圖；每次取用時再做鏡射＋少量亂數突變。 */
const PATTERNS: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 6, 7, 8, 9], // 外圈
  [3, 4, 6, 7, 8, 9], // 影片裡出現過的缺角
  [0, 1, 2, 7, 8, 9], // 上下兩排
  [3, 4, 5, 6], // 中排
  [0, 2, 4, 5, 7, 9], // X
  [1, 4, 5, 8], // 菱形
  [0, 4, 8], // 斜線
  [0, 2, 3, 6, 8], // 笑臉
  [1, 3, 6, 7, 9], // 五角
  [1, 4, 5, 7, 8, 9], // 三角
  [0, 1, 2, 4, 5, 8], // 倒三角
  [3, 0, 7, 6, 2, 9], // 左右括號
  [0, 5, 7, 2, 4, 9], // 沙漏
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], // 全亮
];
const MIRROR_X = [2, 1, 0, 6, 5, 4, 3, 9, 8, 7];
const MIRROR_Y = [7, 8, 9, 3, 4, 5, 6, 0, 1, 2];

function hash(...parts: number[]): number {
  let h = 0x811c9dc5;
  for (const p of parts) {
    h = Math.imul(h ^ (p >>> 0), 0x01000193);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

export function rngFor(...parts: number[]): SeededRng {
  return new SeededRng(hash(...parts));
}

export function shuffled<T>(items: readonly T[], rng: SeededRng): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 底圖 → 鏡射 → 隨機開關幾顆 → 修正到目標顆數範圍。 */
export function rollPattern(rng: SeededRng, min: number, max: number): number[] {
  let base = PATTERNS[rng.int(0, PATTERNS.length - 1)].slice();
  if (rng.next() < 0.5) base = base.map((i) => MIRROR_X[i]);
  if (rng.next() < 0.5) base = base.map((i) => MIRROR_Y[i]);
  const on = new Set(base);
  for (let k = rng.int(0, 2); k > 0; k--) {
    const i = rng.int(0, BUBBLE_COUNT - 1);
    if (!on.delete(i)) on.add(i);
  }
  const order = shuffled([...Array(BUBBLE_COUNT).keys()], rng);
  for (const i of order) {
    if (on.size > max) on.delete(i);
    else if (on.size < min) on.add(i);
  }
  return [...on].sort((a, b) => a - b);
}

function toWave(lit: readonly number[], traps: readonly number[] = [], doubles: readonly number[] = []): Wave {
  const need = Array<number>(BUBBLE_COUNT).fill(0);
  const trap = Array<boolean>(BUBBLE_COUNT).fill(false);
  for (const i of lit) need[i] = doubles.includes(i) ? 2 : 1;
  for (const i of traps) if (!need[i]) trap[i] = true;
  return { need, trap };
}

export function signature(spec: LevelSpec): string {
  return spec.waves.map((w) => w.need.map((n, i) => (w.trap[i] ? 'x' : n)).join('')).join('|');
}

export function countPresses(spec: LevelSpec): number {
  return spec.waves.reduce((s, w) => s + w.need.reduce((a, b) => a + b, 0), 0);
}

/** 無限關卡產生器：同一 seed 可重現，相鄰兩關保證玩法與燈型都不同。 */
export class LevelGenerator {
  private prevKind: LevelKind | null = null;
  private prevSig = '';

  /** paceCap：節奏封頂的關卡，自動播放用，長時間掛台才不會快到看不清楚 */
  constructor(public readonly seed: number, private readonly paceCap = Infinity) {}

  next(level: number, attempt = 0): LevelSpec {
    for (let salt = 0; ; salt++) {
      const spec = this.roll(level, attempt, salt);
      const sig = signature(spec);
      if (sig !== this.prevSig || salt > 20) {
        this.prevKind = spec.kind;
        this.prevSig = sig;
        return spec;
      }
    }
  }

  private pickKind(level: number, rng: SeededRng): LevelKind {
    if (level % 10 === 0) return 'boss';
    if (level === 1) return 'classic';
    const pool: LevelKind[] = ['classic', 'waves'];
    if (level >= 3) pool.push('chase');
    if (level >= 4) pool.push('trap');
    if (level >= 5) pool.push('memory');
    if (level >= 6) pool.push('double');
    const options = pool.filter((k) => k !== this.prevKind);
    return options[rng.int(0, options.length - 1)];
  }

  private roll(level: number, attempt: number, salt: number): LevelSpec {
    const rng = rngFor(this.seed, level, attempt, salt);
    const kind = this.pickKind(level, rng);
    const lo = Math.min(6, 3 + Math.floor(level / 6));
    const hi = Math.min(9, 5 + Math.floor(level / 4));
    const waves: Wave[] = [];
    const trapWave = (maxTraps: number): Wave => {
      const lit = rollPattern(rng, Math.min(lo, 4), Math.min(hi, 7));
      const free = shuffled([...Array(BUBBLE_COUNT).keys()].filter((i) => !lit.includes(i)), rng);
      return toWave(lit, free.slice(0, rng.int(1, maxTraps)));
    };
    const doubleWave = (): Wave => {
      const lit = rollPattern(rng, Math.min(lo, 4), Math.min(hi, 7));
      return toWave(lit, [], shuffled(lit, rng).slice(0, rng.int(2, 3)));
    };

    switch (kind) {
      case 'classic':
        waves.push(toWave(rollPattern(rng, lo, hi)));
        break;
      case 'waves':
        for (let k = Math.min(4, 2 + Math.floor(level / 12)); k > 0; k--) waves.push(toWave(rollPattern(rng, 2, Math.min(hi, 6))));
        break;
      case 'memory':
        waves.push(toWave(rollPattern(rng, 3, Math.min(6, 3 + Math.floor(level / 8)))));
        break;
      case 'trap':
        waves.push(trapWave(3));
        if (level > 14) waves.push(trapWave(3));
        break;
      case 'chase': {
        let last = -1;
        for (let k = Math.min(12, 6 + Math.floor(level / 6)); k > 0; k--) {
          let i = rng.int(0, BUBBLE_COUNT - 2);
          if (i >= last && last >= 0) i++;
          waves.push(toWave([i]));
          last = i;
        }
        break;
      }
      case 'double':
        waves.push(doubleWave());
        break;
      case 'boss':
        waves.push(toWave(rollPattern(rng, 5, 8)), trapWave(3), doubleWave(), toWave([...Array(BUBBLE_COUNT).keys()]));
        break;
    }

    const spec: LevelSpec = {
      level, kind, waves, timeMs: 0,
      showMs: 0,
      shellIndex: Math.floor((level - 1) / LEVELS_PER_SHELL),
      ledRoll: rng.next(),
      yaw: rng.range(-0.1, 0.1),
      tilt: rng.range(0.04, 0.16),
    };
    // 時間＝每波「看懂」的反應時間＋每一下的手速配額，兩者都隨關卡持續收緊。
    // 追燈每顆都要重新反應，所以用同一條公式就不會像固定總秒數那樣特別容易死。
    const lv = Math.min(level, this.paceCap) - 1;
    const react = 190 + 760 * Math.exp(-lv / 13);
    const perPress = 95 + 640 * Math.exp(-lv / 15);
    spec.timeMs = Math.round((250 + waves.length * react * (kind === 'chase' ? CHASE_REACT : 1) + countPresses(spec) * perPress) * rng.range(0.96, 1.06));
    if (kind === 'memory') spec.showMs = Math.round(Math.max(650, 1500 - level * 30));
    return spec;
  }
}
