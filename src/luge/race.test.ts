import { it, expect } from "vitest";
import { crossing, finishers } from "./race";
it("applies speed changes only on entry and only in the occupied lane", () => {
  expect(crossing(39, 40, 0, [0], [])).toBe(6);
  expect(crossing(40, 41, 0, [0], [])).toBe(0);
  expect(crossing(79, 80, 0, [0], [2.8])).toBe(0);
  expect(crossing(79, 80, 2.8, [0], [2.8])).toBe(-5);
  expect(crossing(879, 881, 0, [], [])).toBe(0);
});
it("orders close finishes by elapsed time past the line and excludes finished cars", () => {
  const early = { place: 0, s: 900.12, v: 10 },
    late = { place: 0, s: 900.2, v: 20 };
  expect(
    finishers([late, early, { ...late, place: 1 }, { ...early, s: 899 }]),
  ).toEqual([early, late]);
});
