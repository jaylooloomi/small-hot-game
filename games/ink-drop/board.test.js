import { expect, it } from 'vitest';
import { Board, H, W, fits, rotate } from './board';

it('clears consecutive rows and queues an attack on the opponent', () => {
  const a = new Board(false, [8, 8, 8]);
  const b = new Board(false, [8, 8]);
  for (let n = 0; n < 2; n++) {
    a.grid[H - 1].fill(1, 2);
    a.x = 0;
    a.y = a.dropY();
    expect(a.lock(b)).toBe(1);
  }
  expect(a.score).toBe(260);
  expect(b.pending).toBe(1);
  b.y = b.dropY();
  b.lock(a);
  expect(b.grid[H - 1].filter(Boolean)).toHaveLength(W - 1);
});

it('keeps automatic placements legal across repeated games', () => {
  for (let i = 0; i < 10; i++) {
    const a = new Board(true, Array.from({ length: 100 }, (_, k) => k % 11));
    const b = new Board(false, [0]);
    while (!a.dead && a.index < 100) {
      expect(fits(a.grid, a.shape, a.x, a.y)).toBe(true);
      a.y = a.dropY();
      expect(a.move(0, 1)).toBe(false);
      a.lock(b);
      expect(a.grid).toHaveLength(H);
    }
  }
});

it('rejects rotation through the floor', () => {
  const a = new Board(false, [6]);
  expect(fits(a.grid, rotate(a.shape), 0, H - 1)).toBe(false);
});
