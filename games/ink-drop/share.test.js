import { it, expect } from 'vitest';
import { parsePuzzle, puzzleLink } from './share';
import { starter, retry } from './challenge';
import { H, W } from './board';
import { createPair, tick, STEP, DURATION, winner } from './duel';
import { Highlights } from './replay';
const href =
  'https://example.org/vtuber-playbox/games/ink-drop/?clean=1&qr=1&source=value#old';
it('keeps only the game path and puzzle state in a viewer URL', () => {
  const puzzle = starter();
  const url = new URL(puzzleLink(puzzle, href));
  expect(url.pathname).toBe('/vtuber-playbox/games/ink-drop/');
  expect(url.search).toBe('');
  expect(url.hash.startsWith('#move=1.')).toBe(true);
  expect(parsePuzzle(url.hash)).toEqual(puzzle);
});
it('rejects malformed, oversized, unknown or impossible moves', () => {
  for (const hash of [
    '',
    '#move=2.AAAAAAAAA',
    '#move=1.%20',
    '#move=1.' + 'A'.repeat(104),
    '#move=1.AAAAAAAAA',
    '#move=1.________',
  ]) {
    expect(parsePuzzle(hash)).toBeNull();
  }
  const puzzle = starter();
  for (const bad of [
    { lines: 2 },
    { solution: { ...puzzle.solution, x: 8 } },
    { solution: { ...puzzle.solution, y: 1 } },
    { grid: Array.from({ length: H }, () => Array(W).fill(8)) },
  ]) {
    expect(
      parsePuzzle(new URL(puzzleLink({ ...puzzle, ...bad }, href)).hash),
    ).toBeNull();
  }
});
it('recreates real highlights with exact garbage holes and score targets', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const pair = createPair(0, seed);
    const h = new Highlights();
    h.record(pair, DURATION, null);
    for (let left = DURATION - STEP; left >= 0; left -= STEP) {
      const events = tick(pair, left, []);
      h.record(pair, left, events);
      const result = winner(pair, left);
      if (result === null) continue;
      const { puzzle } = h.clip(result);
      const copy = parsePuzzle(new URL(puzzleLink(puzzle, href)).hash);
      expect(copy).toEqual(puzzle);
      const b = retry(copy);
      expect(
        b.move(copy.solution.x - b.x, copy.solution.y, copy.solution.shape),
      ).toBe(true);
      expect(b.lock()).toBe(copy.lines);
      break;
    }
  }
});
it('rejects a target that would require moving through a sealed roof', () => {
  const puzzle = starter();
  puzzle.grid[H - 4] = [0, 1, 1, 1, 1, 1, 1, 1, 1];
  puzzle.grid[H - 5] = [1, 1, 1, 1, 1, 1, 1, 1, 0];
  expect(parsePuzzle(new URL(puzzleLink(puzzle, href)).hash)).toBeNull();
});
