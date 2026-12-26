import { it, expect } from "vitest";
import { seal, attempt, describe, phase } from "./seals";
const names = [..."焰泉日星森夢"];
const create = (kind) => seal(kind, () => 0);
it("requires reversed clues and recovers after two wrong guesses", () => {
  const c = create(0);
  for (let i = 0; i < 2; i++) expect(attempt(c, 0, i)).toBe("miss");
  expect(describe(c, 2, names)).toContain("泉");
  expect(attempt(c, 1, 2)).toBe("next");
  expect(attempt(c, 0, 3)).toBe("solved");
  expect(attempt(c, 0, 4)).toBe("open");
});
it("replays the echo without consuming input while showing the clues", () => {
  const c = create(1);
  expect(attempt(c, 0, 1)).toBe("listen");
  expect(phase(c, 1.3)).toBe(1);
  expect(attempt(c, 0, 3)).toBe("next");
  expect(attempt(c, 1, 7.1)).toBe("listen");
  expect(attempt(c, 1, 10)).toBe("solved");
});
it("pairs twins and resets partial progress on a mismatch", () => {
  const c = create(2);
  expect(attempt(c, 1, 0)).toBe("next");
  expect(attempt(c, 1, 1)).toBe("miss");
  expect(c.step).toBe(0);
  expect(attempt(c, 1, 2)).toBe("next");
  expect(attempt(c, 0, 3)).toBe("solved");
});
it("opens the clock window again for the second spell", () => {
  const c = create(3);
  expect(attempt(c, 0, 1.39)).toBe("early");
  expect(describe(c, 1.5, names)).toContain("現在");
  expect(attempt(c, 0, 1.5)).toBe("next");
  expect(attempt(c, 1, 1.6)).toBe("early");
  expect(attempt(c, 1, 3)).toBe("solved");
});
it("shows only the five other elements in a missing-star clue", () => {
  const c = create(4);
  for (let i = 0; i < 2; i++) {
    const clue = describe(c, i, names);
    expect(names.filter((n) => !clue.includes(n))).toEqual([names[i]]);
    attempt(c, i, i);
  }
  expect(c.step).toBe(2);
});
