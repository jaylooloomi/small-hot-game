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

  it('rolls a deep ridge forward without flattening it into a single row', () => {
    const sand = new Sand();
    const at = (row: number) => sand.height[row * SIZE + 100];
    // The untouched tail starts at a stable slope, outside the blade contact area.
    for (let i = 20; i < 80; i++) sand.height[i * SIZE + 100] = Math.min(10, 80 - i);
    for (const row of [40, 80, 125, 481, 499]) {
      sand.sweep(row);
      expect(at(row - 1)).toBe(0);
      expect(at(row)).toBeGreaterThan(0);
      if (row < SIZE - 1) expect(at(row + 1)).toBeGreaterThan(0);
      for (let i = row; i < SIZE - 1; i++) expect(at(i) - at(i + 1)).toBeLessThan(1.221);
      expect(sand.height.reduce((a, b) => a + b, 0)).toBeCloseTo(555, 2);
    }
    sand.clear();
    sand.height[40 * SIZE + 100] = 4;
    sand.sweep(50);
    expect(at(40)).toBe(0);
  });
  it('damps the wrist through a turn and resets it between rounds', () => {
    const sand = new Sand();
    const a = { x: 100, y: 100, r: 6 };
    const b = { ...a, y: 101 };
    sand.refill([a, b]);
    const resting = sand.angle;
    sand.drag(b, a);
    expect(sand.angle).toBeGreaterThan(resting);
    expect(sand.angle - resting).toBeLessThan(0.03);
    expect(sand.lean).toBeGreaterThan(0);
    sand.drag(a, b);
    expect(sand.lean).toBeLessThan(0);
    sand.clear();
    expect(sand.angle).toBe(resting);
    expect(sand.travel).toBe(0);
  });
});
