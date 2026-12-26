import { resolveLocks } from './duel';
import { expect, it } from 'vitest';
import { Board, H, W, fits, rotate, makeSequence } from './board';

it('clears consecutive rows and queues an attack on the opponent', () => {
  const a = new Board(false, [8, 8, 8]);
  const b = new Board(false, [8, 8]);
  for (let n = 0; n < 2; n++) {
    a.grid[H - 1].fill(1, 2);
    a.x = 0;
    a.y = a.dropY();
    expect(resolveLocks([a, b], [true, false])[0].lines).toBe(1);
  }
  expect(a.score).toBe(260);
  expect(b.pending).toBe(1);
  b.y = b.dropY();
  resolveLocks([b, a], [true, false]);
  expect(b.grid[H - 1].filter(Boolean)).toHaveLength(W - 1);
});

it('keeps automatic placements legal across repeated games', () => {
  for (let i = 0; i < 10; i++) {
    const a = new Board(true, makeSequence(100));
    const b = new Board(false, [0]);
    while (!a.dead && a.index < 100) {
      expect(fits(a.grid, a.shape, a.x, a.y)).toBe(true);
      let ticks = 0;
      while (!a.advance(52, 52)) {
        expect(fits(a.grid, a.shape, a.x, a.y)).toBe(true);
        expect(++ticks).toBeLessThan(40);
      }
      expect(a.move(0, 1)).toBe(false);
      resolveLocks([a, b], [true, false])[0].lines;
      expect(a.grid).toHaveLength(H);
    }
  }
});

it('rejects rotation through the floor', () => {
  const a = new Board(false, [6]);
  expect(fits(a.grid, rotate(a.shape), 0, H - 1)).toBe(false);
});

it('previews the same piece both players receive, even beyond the initial sequence', () => {
  const seq = makeSequence(2);
  const a = new Board(false, seq),
    b = new Board(false, seq);
  for (let i = 0; i < 25; i++) {
    const next = a.next;
    expect(b.next).toEqual(next);
    a.spawn();
    b.spawn();
    expect(a.shape).toEqual(next);
    expect(b.shape).toEqual(next);
  }
});
it('allows 360ms to slide after a soft landing', () => {
  const a = new Board(false, [1]);
  while (a.move(0, 1)) {}
  expect(a.advance(359, 300)).toBe(false);
  expect(a.move(-1, 0)).toBe(true);
  expect(a.advance(1, 300)).toBe(true);
});
it('cancels an incoming attack before sending the remainder', () => {
  const a = new Board(false, [1]),
    b = new Board(false, [1]);
  a.combo = 1;
  a.pending = 1;
  for (const row of a.grid.slice(-2)) row.fill(1, 2);
  a.x = 0;
  a.hardDrop();
  expect(resolveLocks([a, b], [true, false])[0].lines).toBe(2);
  expect([a.blocked, a.sent, a.pending, b.pending]).toEqual([1, 1, 0, 1]);
  expect(a.grid.flat().every((v) => !v)).toBe(true);
});
