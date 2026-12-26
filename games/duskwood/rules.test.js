import { it, expect } from 'vitest';
import { create, choose, apply, next, connected, resolve } from './rules.js';
it('replays seeded boards with reachable objectives', () => {
  for (let seed = 0; seed < 150; seed++) {
    const s = create(seed, true);
    expect(s.terrain).toEqual(create(seed, true).terrain);
    expect(connected(s.walls)).toBe(true);
    expect([...s.terrain.values()].filter((t) => t === 7)).toHaveLength(3);
  }
});
it('runs 100 battles without crossing walls or stacking units', () => {
  let victories = 0;
  for (let i = 1; i <= 100; i++) {
    const s = create(i * 50001, false);
    for (let j = 0; j < 240 && !s.win; j++) {
      const a = choose(s);
      if (a) apply(s, a);
      else next(s);
      if (
        s.units.some((u) => s.walls.has(u.p)) ||
        new Set(s.units.map((u) => u.p)).size !== s.units.length
      )
        throw Error('invalid position');
    }
    if (s.win) victories++;
  }
  expect(victories).toBeGreaterThan(95);
});
it('allows exploration after guards fall and requires all shards', () => {
  const s = create(1, true);
  s.units.splice(2);
  s.units[0].p = 8;
  resolve(s);
  expect(s.win).toBe('');
  next(s);
  expect(s.side).toBe(0);
  s.count = 3;
  resolve(s);
  expect(s.win).toBe('探索成功');
});
