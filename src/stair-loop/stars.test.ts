import { it, expect } from "vitest";
import { StarHunt, names, hatFor, colors } from "./stars";
it("draws all fifteen visible stamps without repeats and resets after a catch", () => {
  const hunt = new StarHunt();
  for (let i = 0; i < 15; i++) {
    hunt.advance(27, 15, () => 0.31);
    expect(hunt.catch(hunt.target)).toBe(true);
    expect(hunt.catch(-1)).toBe(false);
    expect(hunt.album.size).toBe(i + 1);
  }
  expect(new Set(names).size).toBe(15);
  expect(new Set(colors.map((c, i) => [c, hatFor(i)].join())).size).toBe(15);
});
it("keeps the target during pause and retires it when the bird is removed", () => {
  const hunt = new StarHunt();
  hunt.advance(6, 15, () => 0.99);
  expect(hunt.target).toBe(14);
  hunt.advance(0, 15);
  expect(hunt.remaining).toBe(9);
  hunt.advance(0, 1);
  expect(hunt.target).toBe(-1);
  hunt.advance(2, 1);
  expect(hunt.target).toBe(0);
  hunt.advance(10, 1);
  expect(hunt.catch(0)).toBe(false);
});
it("rejects invalid saved ids, duplicates and non-array saves", () => {
  expect([...new StarHunt([0, 0, -1, 2.4, "2", 15, 14]).album]).toEqual([
    0, 14,
  ]);
  expect(new StarHunt({}).album.size).toBe(0);
});
