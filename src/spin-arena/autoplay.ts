import { ArenaId, ARENAS } from './arenas';
import { Difficulty, DuelAi } from './ai';
import { DT, Duel, HARD_LIMIT } from './duel';
import { TOPS, TopId } from './specs';

/** Runs one AI-vs-AI round to its verdict. Used by balance statistics and tests. */
export function autoDuel(
  arena: ArenaId,
  tops: readonly [TopId, TopId],
  skills: readonly [Difficulty, Difficulty],
  seed: number,
  opts: { holdSpecial?: readonly [boolean, boolean]; onStep?: (d: Duel) => void } = {}
): Duel {
  const duel = new Duel(ARENAS[arena], [TOPS[tops[0]], TOPS[tops[1]]], seed);
  const ai = [0, 1].map((i) => new DuelAi(i, skills[i], seed * 7919 + i * 104729, opts.holdSpecial?.[i]));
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
