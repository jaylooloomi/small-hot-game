import { SeededRng } from '../engine/prng';
import { FRUITS, type FruitKind, type Pose } from './catalog';

/** 一個切割步驟；位置在執行當下才依水果實際範圍換算，因此永遠切得到。 */
export type CutStep =
  /** 由右往左逐片切，weights 是每片相對厚度 */
  | { type: 'slice'; weights: number[]; yaws: number[] }
  /** 對半切開 */
  | { type: 'half'; offset: number; yaw: number }
  /** 每塊再各切一刀 */
  | { type: 'each'; yaw: number }
  /** 橫向刀，把整排切成塊 */
  | { type: 'cross'; at: number[]; yaw: number };

export interface RoundPlan {
  kind: FruitKind;
  pose: Pose;
  /** 水果外形與紋理用的種子 */
  seed: number;
  steps: CutStep[];
  tempo: number;
  roll: number;
}

export function shuffle<T>(items: readonly T[], rng: SeededRng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 洗牌袋：每種水果出完一輪才會重複，且同一輪不會連續出現同種。 */
export class FruitBag {
  private queue: FruitKind[] = [];
  constructor(private readonly rng: SeededRng) {}

  next(exclude: ReadonlySet<string> = new Set()): FruitKind {
    if (!this.queue.some((k) => !exclude.has(k.id))) this.queue.push(...shuffle(FRUITS, this.rng));
    const i = Math.max(0, this.queue.findIndex((k) => !exclude.has(k.id)));
    return this.queue.splice(i, 1)[0];
  }
}

const jitter = (rng: SeededRng, amount: number) => rng.range(-amount, amount);

export function planRound(kind: FruitKind, length: (pose: Pose) => number, seed: number): RoundPlan {
  const rng = new SeededRng(seed);
  const [style, pose] = kind.styles[rng.int(0, kind.styles.length - 1)];
  const steps: CutStep[] = [];
  if (style === 'slices' || style === 'chunks') {
    const thickness = kind.slice * rng.range(0.88, 1.2) * (style === 'chunks' ? 1.45 : 1);
    const n = Math.min(11, Math.max(3, Math.round(length(pose) / thickness)));
    const weights = Array.from({ length: n }, (_, i) => (i === 0 || i === n - 1 ? 1.25 : 1) * rng.range(0.86, 1.14));
    steps.push({ type: 'slice', weights, yaws: weights.map(() => jitter(rng, 0.06)) });
    if (style === 'chunks') {
      const at = rng.next() < 0.5 ? [jitter(rng, 0.12)] : [-0.3 + jitter(rng, 0.06), 0.3 + jitter(rng, 0.06)];
      steps.push({ type: 'cross', at, yaw: Math.PI / 2 + jitter(rng, 0.08) });
    }
  } else {
    steps.push({ type: 'half', offset: jitter(rng, 0.03), yaw: jitter(rng, 0.1) });
    if (style === 'quarters') steps.push({ type: 'each', yaw: jitter(rng, 0.35) });
  }
  // 節奏起伏：多數正常，偶爾快刀或慢工細活
  const mood = rng.next();
  const tempo = mood < 0.2 ? rng.range(0.5, 0.62) : mood < 0.32 ? rng.range(1.3, 1.5) : rng.range(0.88, 1.1);
  return { kind, pose, seed, steps, tempo, roll: rng.range(0, Math.PI * 2) };
}
