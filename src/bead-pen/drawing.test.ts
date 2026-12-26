import { describe, it, expect } from 'vitest';
import { cell } from './art';
import { strokeCells } from './drawing';
describe('hand drawing', () => {
  it('uses one cell per column for shallow diagonals in either direction', () => {
    const a = { x: -5.1, y: 1.15 },
      b = { x: 1.2, y: 3.94 };
    const forward = [cell(-5, 1), ...strokeCells(a, b)];
    expect(forward.length).toBe(7);
    expect(forward).toEqual([cell(1, 4), ...strokeCells(b, a)].reverse());
  });
  it('keeps vertical strokes continuous and clips out-of-bounds coordinates', () => {
    expect(strokeCells({ x: 15, y: 6 }, { x: 15, y: 11 })).toEqual([
      cell(15, 7),
      cell(15, 8),
      cell(15, 9),
    ]);
    expect(strokeCells({ x: 0, y: 0 }, { x: 0.3, y: 0.2 })).toEqual([]);
  });
});
