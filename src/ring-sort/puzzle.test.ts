import { describe, expect, it } from 'vitest';
import { SeededRng } from '../engine/prng';
import {
  applyMove,
  cloneBoard,
  generateLevel,
  isSolved,
  movableCount,
  solve,
  specForLevel,
  specForShow,
  starsFor,
} from './puzzle';

describe('ring-sort puzzle', () => {
  it('only allows same-colour or empty targets and respects capacity', () => {
    const board = [[0, 1, 1], [0, 0, 1], [], [1, 0]];
    expect(movableCount(board, 4, 0, 1)).toBe(1); // 只剩一格
    expect(movableCount(board, 4, 0, 2)).toBe(2);
    expect(movableCount(board, 4, 0, 3)).toBe(0);
    expect(movableCount(board, 4, 0, 2, 1)).toBe(1); // 神秘環不跟著走
    expect(movableCount(board, 4, 2, 0)).toBe(0);
    expect(movableCount([[2, 2], []], 2, 0, 1)).toBe(0); // 完成的桿鎖住
  });

  it('every generated level is solvable by legally replaying its stored solution', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const rng = new SeededRng(seed);
      const spec = seed % 3 === 0 ? specForShow(rng) : specForLevel(seed % 40, rng);
      const level = generateLevel(spec, rng);
      const { capacity, colors } = level.spec;
      const counts = new Map<number, number>();
      for (const c of level.board.flat()) counts.set(c, (counts.get(c) ?? 0) + 1);
      expect(counts.size).toBe(colors);
      expect([...counts.values()].every((n) => n === capacity)).toBe(true);
      expect(isSolved(level.board, capacity)).toBe(false);

      const board = cloneBoard(level.board);
      for (const m of level.solution) {
        expect(movableCount(board, capacity, m.from, m.to)).toBe(m.count);
        applyMove(board, m);
      }
      expect(isSolved(board, capacity), `seed ${seed}`).toBe(true);
    }
  });

  it('is deterministic per seed and different across seeds', () => {
    const make = (seed: number) => {
      const rng = new SeededRng(seed);
      return JSON.stringify(generateLevel(specForShow(rng), rng).board);
    };
    expect(make(42)).toBe(make(42));
    expect(new Set(Array.from({ length: 50 }, (_, i) => make(i + 1))).size).toBe(50);
  });

  it('proves dead boards are dead', () => {
    expect(solve([[0, 1], [1, 0]], 2).status).toBe('dead');
    expect(solve([[0, 1], [1, 0], []], 2).status).toBe('solved');
  });

  it('keeps top rings visible and grades stars', () => {
    const rng = new SeededRng(7);
    const level = generateLevel({ ...specForShow(rng), mystery: 0.9 }, rng);
    expect(level.par).toBeGreaterThan(level.solution.length);
    level.hidden.forEach((p) => p.length && expect(p[p.length - 1]).toBe(false));
    expect(starsFor(10, 10, false)).toBe(3);
    expect(starsFor(10, 10, true)).toBe(2);
    expect(starsFor(40, 10, false)).toBe(1);
  });
});
