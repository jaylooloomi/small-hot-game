import { describe, expect, it } from 'vitest';
import { SeededRng } from '../engine/prng';
import { COIN_VALUE, GreedChallenge } from './challenge';
import { CatBankSimulation } from './simulation';

const DT = 1 / 60;

/** 模擬玩家：greed = 拿兩枚的比例；jitter = 戳的時機誤差（秒） */
function play(seed: number, greed: number, jitter: number) {
  const sim = new CatBankSimulation(seed);
  const game = new GreedChallenge(sim);
  const rng = new SeededRng(seed * 77);
  let think = 0.5;
  let stuckFor = 0;
  let pokeAt = -1;
  let t = 0;
  for (; game.state !== 'over' && t < 120; t += DT) {
    if (sim.phase === 'stuck') {
      if (sim.pinch > 0) {
        stuckFor = 0;
        pokeAt = -1;
      } else {
        const hz = Math.min(1.15, 0.6 + sim.stats.jams * 0.05);
        if (pokeAt < 0) pokeAt = Math.max(0.05, 0.5 / hz + (rng.next() + rng.next() - 1) * jitter);
        stuckFor += DT;
        if (stuckFor >= pokeAt) {
          game.onPoke(sim.poke()!);
          stuckFor = 0;
          pokeAt = -1;
        }
      }
    } else if (!sim.nextPick && sim.settled && (think -= DT) <= 0) {
      think = rng.range(0.3, 0.8);
      const free = sim.pile.filter((p) => sim.isFree(p));
      const pick = free.reduce((a, b) => (COIN_VALUE[b.kind] > COIN_VALUE[a.kind] ? b : a));
      if ((game.state === 'ready' || game.state === 'running') && sim.feed(rng.next() < greed ? 2 : 1, pick)) game.onFeed();
    }
    sim.step(DT);
    game.step(DT);
  }
  return { score: game.score, t, pinches: game.pinches };
}

const median = (greed: number, jitter: number): number =>
  Array.from({ length: 41 }, (_, i) => play(i + 1, greed, jitter).score).sort((a, b) => a - b)[20];

describe('GreedChallenge', () => {
  it('greed is a real gamble: sloppy greed < playing safe < skilled greed', () => {
    const sloppy = median(1, 1.3);
    const safe = median(0, 0);
    const skilled = median(1, 0.15);
    expect(sloppy).toBeLessThan(safe);
    expect(skilled).toBeGreaterThan(safe * 2);
  });

  it('always ends, whatever the player does', () => {
    for (let s = 1; s <= 30; s++) expect(play(s, 0.5, 0.8).t).toBeLessThan(80);
  });

  it('still ends when time runs out mid-jam and the player walks away', () => {
    const sim = new CatBankSimulation(3);
    const game = new GreedChallenge(sim);
    sim.feed(2);
    game.onFeed();
    for (let i = 0; i < 90 * 60; i++) {
      sim.step(DT);
      game.step(DT);
    }
    expect(game.state).toBe('over');
  });

  it('a pinch breaks the streak, costs time, and cannot be mashed through', () => {
    const sim = new CatBankSimulation(3);
    const game = new GreedChallenge(sim);
    sim.feed(2);
    game.onFeed();
    while (sim.phase !== 'stuck') sim.step(DT);
    game.streak = 6;
    const before = game.timeLeft;
    game.onPoke(sim.poke()!);
    expect(game.pinches).toBe(1);
    expect(game.multiplier).toBe(1);
    expect(game.timeLeft).toBe(before - 2);
    expect(sim.poke()).toBeNull();
  });

  it('every refill hides exactly one lucky coin, and buried coins cannot be fed', () => {
    for (let s = 1; s <= 40; s++) {
      const sim = new CatBankSimulation(s);
      expect(sim.pile.filter((p) => p.kind === 'lucky')).toHaveLength(1);
      const buried = sim.pile.find((p) => !sim.isFree(p));
      if (buried) expect(sim.feed(1, buried)).toBe(false);
    }
  });

  it('leaving restores the endless auto show', () => {
    const sim = new CatBankSimulation(9);
    new GreedChallenge(sim).dispose();
    sim.auto = true;
    for (let i = 0; i < 60 * 60; i++) sim.step(DT);
    expect(sim.speed).toBe(1);
    expect(sim.stats.cycles).toBeGreaterThan(4);
  });
});
