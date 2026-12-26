import { expect, it } from 'vitest';
import { QualityGovernor } from './quality';

const run = (cost: (ratio: number) => number): number => {
  const q = new QualityGovernor(2);
  for (let i = 0; i < 2000; i++) q.sample(cost(q.ratio));
  return q.ratio;
};

it('keeps full quality at 60 fps', () => expect(run(() => 1 / 60)).toBe(2));
it('does not blur a device that is merely capped at 30 fps', () => expect(run(() => 1 / 30)).toBe(2));
it('lowers resolution when the GPU is the bottleneck', () => {
  const r = run((x) => Math.max(1 / 60, 0.011 * x * x));
  expect(r).toBeLessThan(1.7);
  expect(r).toBeGreaterThanOrEqual(0.75);
});
