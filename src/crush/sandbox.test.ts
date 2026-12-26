import { it, expect } from 'vitest';
import { recipes, createProp } from './props';
import { sample } from './import';
import { stroke } from './motion';
it('contains 50 different props', () =>
  expect(new Set(recipes.map((r) => r[0])).size).toBe(50));
recipes.forEach(([name, kind], i) =>
  it(name, () => {
    const g = createProp(i);
    const { points, height } = sample(g);
    expect(points.length).toBeGreaterThan(0);
    expect(points.length).toBeLessThanOrEqual(729);
    expect(g.attributes.position.count).toBe(g.attributes.color.count);
    for (const seed of [0, 0.99]) {
      const frames = Array.from({ length: 481 }, (_, k) =>
        stroke(k / 60, height, kind, seed),
      );
      expect(
        frames.every(
          (f) => f.gap > 0 && f.gap <= 3.351 && f.load >= 0 && f.load <= 1,
        ),
      ).toBeTruthy();
      expect(frames.some((f) => f.broken)).toBe(
        ['juicy', 'brittle', 'hard'].includes(kind),
      );
      expect(frames.at(-1)?.complete).toBe(true);
      expect(frames.at(-1)?.gap).toBeCloseTo(3.35);
    }
  }),
);
