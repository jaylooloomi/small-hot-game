import { expect, it } from 'vitest';
import { SeededRng } from '../engine/prng';
import { Banter, dailySeed } from './banter';
import { GreedChallenge } from './challenge';
import { CatBankSimulation } from './simulation';

it('never repeats the same line twice in a row', () => {
  const rng = new SeededRng(4);
  const b = new Banter(() => rng.next());
  for (let i = 0, prev = ''; i < 300; i++) {
    const line = b.say('late');
    expect(line).toBeTruthy();
    expect(line).not.toBe(prev);
    prev = line;
  }
});

it('daily seed flips at midnight in Taiwan, not UTC', () => {
  expect(dailySeed(new Date('2026-12-26T15:59:00Z')).seed).toBe(20261226);
  expect(dailySeed(new Date('2026-12-26T16:01:00Z'))).toEqual({ seed: 20261227, label: '12/27' });
});

it('daily challenge deals identical piles no matter how each player plays', () => {
  const piles = (coins: 1 | 2): string[] => {
    const sim = new CatBankSimulation(coins * 999);
    new GreedChallenge(sim, 20261227);
    const seen: string[] = [];
    let pile: unknown = null;
    for (let i = 0; i < 60 * 400 && seen.length < 3; i++) {
      if (sim.pile !== pile) {
        pile = sim.pile;
        seen.push(JSON.stringify(sim.pile));
      }
      if (sim.phase === 'stuck' && sim.doorOpenness > 0.6) sim.poke();
      else if (!sim.currentCycle) sim.feed(coins);
      sim.step(1 / 60);
    }
    return seen;
  };
  const a = piles(1);
  expect(a).toHaveLength(3);
  expect(piles(2)).toEqual(a);
});
