import { describe, it, expect } from 'vitest';
import { Sand, SIZE } from './sand';
describe('sugar grains', () => {
  it('conserves volume while pushing, settling and sweeping', () => {
    const sand = new Sand();
    const mass = () => sand.height.reduce((a, b) => a + b, 0);
    const a = { x: 249, y: 200, r: 12 },
      b = { ...a, x: 250 };
    sand.refill([a, b]);
    sand.drag(b, a);
    const initial = mass();
    expect(initial).toBeGreaterThan(0);
    sand.push(250, 200, 7, 0);
    expect(sand.height[200 * SIZE + 250]).toBe(0);
    for (let i = 0; i < 12; i++) sand.relax();
    expect(mass()).toBeCloseTo(initial, 2);
    sand.sweep(350);
    expect(sand.height.slice(0, 350 * SIZE).some(Boolean)).toBe(false);
    expect(mass()).toBeCloseTo(initial, 2);
    sand.clear();
    expect(mass()).toBe(0);
  });
});
