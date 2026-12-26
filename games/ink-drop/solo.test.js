import { it, expect, vi, afterEach } from 'vitest';
import { Board, suggest } from './board.js';
import { createPair, tick } from './duel.js';
import { verdict, bestScore, saveScore } from './solo.js';

afterEach(() => vi.unstubAllGlobals());
it('recommends only reachable placements without changing the board or consuming random draws', () => {
  const rng = vi.fn(() => 0.5);
  const b = new Board(false, [6, 1], rng);
  b.grid.slice(-4).forEach((row) => row.fill(1, 0, 8));
  b.move(0, 5);
  const state = JSON.stringify(b);
  rng.mockClear();
  const guide = suggest(b);
  expect(guide.lines).toBe(4);
  expect(JSON.stringify(b)).toBe(state);
  expect(rng).not.toHaveBeenCalled();
  for (const step of guide.path)
    expect(step.dx ? b.move(step.dx, 0) : b.turn()).toBe(true);
  b.hardDrop();
  expect([b.x, b.y, b.shape]).toEqual([guide.x, guide.y, guide.shape]);
  expect(b.lock()).toBe(4);
});
it('keeps the same opponent, upcoming pieces and score for identical retry inputs', () => {
  const first = createPair(1, 37),
    second = createPair(1, 37);
  for (let t = 20; t <= 6000; t += 20) {
    suggest(first[0]);
    const drops = [t % 1500 === 0, false];
    expect(tick(first, 60000 - t, drops, 3.4)).toEqual(
      tick(second, 60000 - t, drops, 3.4),
    );
  }
  expect(JSON.stringify(first)).toBe(JSON.stringify(second));
});
it('separates best scores by difficulty and keeps playing if storage is unavailable', () => {
  const storage = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k) => storage.get(k),
    setItem: (k, v) => storage.set(k, v),
  });
  expect(saveScore(0, 165)).toBe(true);
  expect(saveScore(0, 40)).toBe(false);
  expect(bestScore(0)).toBe(165);
  expect(bestScore(1)).toBe(0);
  expect(storage.size).toBe(1);
  vi.stubGlobal('localStorage', {
    getItem() {
      throw Error('disabled');
    },
    setItem() {
      throw Error('disabled');
    },
  });
  expect(saveScore(2, 100)).toBe(true);
  expect(bestScore(2)).toBe(100);
});
it('explains top-out even with a higher score and distinguishes draws from timeouts', () => {
  const a = { score: 165, dead: true },
    b = { score: 135, dead: false };
  expect(verdict([a, b])).toContain('你的方塊堆頂');
  expect(verdict([b, a])).toContain('對手堆頂');
  expect(verdict([a, a])).toContain('同時');
  a.dead = false;
  expect(verdict([a, b])).toContain('領先 30');
  expect(verdict([b, a])).toContain('落後 30');
  expect(verdict([a, a])).toContain('同分');
});
