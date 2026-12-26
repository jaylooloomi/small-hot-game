import { ArenaId, ARENAS } from './arenas';
import { Difficulty, DuelAi } from './ai';
import { DT, Duel, HARD_LIMIT, TopInput } from './duel';
import { Rng } from './rng';
import { TOPS, TopId } from './specs';

/**
 * Stand-in for a first-time player: sees things a third of a second late, steers straight at the
 * opponent, mashes dash, fires the special when close, never dodges and never thinks about exits.
 */
export class Novice {
  private seen: { x: number; z: number }[] = [];
  private out: TopInput = { x: 0, z: 0, dash: false, special: false };
  private rng: Rng;
  constructor(private who: number, seed: number) { this.rng = new Rng(seed ^ 0x2f6e2b1); }
  launchPlan() { return { pull: Math.max(0.3, Math.min(1, 0.82 + this.rng.gauss() * 0.13)), aim: this.rng.gauss() * 0.2 }; }
  step(d: Duel): TopInput {
    const o = d.tops[1 - this.who];
    const me = d.tops[this.who];
    this.seen.push({ x: o.x, z: o.z });
    if (this.seen.length > 40) this.seen.shift();
    this.out.dash = this.out.special = false;
    if (d.tick % 24 === 0) {
      const s = this.seen[0];
      const a = Math.atan2(s.z - me.z, s.x - me.x) + this.rng.gauss() * 0.25;
      const dist = Math.hypot(s.x - me.x, s.z - me.z);
      this.out.x = Math.cos(a); this.out.z = Math.sin(a);
      this.out.dash = dist < 3.4 && this.rng.next() < 0.45;
      this.out.special = me.gauge >= 1 && dist < 3.2 && this.rng.next() < 0.5;
    }
    return this.out;
  }
}

/** Runs one AI-vs-AI round to its verdict. Used by balance statistics and tests. */
export function autoDuel(
  arena: ArenaId,
  tops: readonly [TopId, TopId],
  skills: readonly [Difficulty | 'novice', Difficulty | 'novice'],
  seed: number,
  opts: { items?: boolean; holdSpecial?: readonly [boolean, boolean]; onStep?: (d: Duel) => void } = {}
): Duel {
  const duel = new Duel(ARENAS[arena], [TOPS[tops[0]], TOPS[tops[1]]], seed, opts.items);
  const ai = [0, 1].map((i) => {
    const s = skills[i];
    const own = seed * 7919 + i * 104729;
    return s === 'novice' ? new Novice(i, own) : new DuelAi(i, s, own, opts.holdSpecial?.[i]);
  });
  duel.launch(0, ai[0].launchPlan());
  duel.launch(1, ai[1].launchPlan());
  const max = Math.ceil(HARD_LIMIT / DT) + 10;
  for (let i = 0; i < max && duel.winner < 0; i++) {
    const a = ai[0].step(duel);
    const b = ai[1].step(duel);
    duel.step([a, b]);
    opts.onStep?.(duel);
  }
  return duel;
}
