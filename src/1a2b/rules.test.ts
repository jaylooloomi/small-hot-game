import { it, expect } from "vitest";
import { codes, narrow, score } from "./rules";
it("supports leading zeros and counts misplaced digits separately", () => {
  expect(codes.length).toBe(5040);
  expect(score("0123", "0214")).toEqual({ a: 1, b: 2 });
});
it("keeps the answer and eliminates every failed guess until solved", () => {
  for (const secret of codes.filter((_, i) => i % 97 === 0)) {
    let pool = codes;
    while (pool[0] !== secret) {
      const guess = pool[0],
        { a, b } = score(secret, guess);
      const next = narrow(pool, guess, a, b);
      expect(next.length).toBeLessThan(pool.length);
      expect(next).toContain(secret);
      pool = next;
    }
  }
});

import { arrangements, nearest } from "./rules";
it("solves bottle rounds using only the visible set and previous clues", () => {
  const set = arrangements("0379");
  expect(set).toHaveLength(24);
  expect(nearest(set.slice(1), set[0])).toHaveLength(6);
  for (const answer of set) {
    let pool = set,
      guess = set[0];
    while (guess !== answer) {
      const { a, b } = score(answer, guess);
      pool = narrow(pool, guess, a, b);
      expect(pool).toContain(answer);
      expect(pool).not.toContain(guess);
      guess = nearest(pool, guess)[0];
    }
  }
});
