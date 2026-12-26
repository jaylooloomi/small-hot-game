import { it, expect } from "vitest";
import {
  summarize,
  advice,
  practiceCode,
  readStamps,
  recipeId,
} from "./review.js";
import { orderFor } from "./order.js";

it("awards exactly one stamp for each distinct perfect dumpling", () => {
  const order = orderFor("123456");
  const attempts = [100, 100, 100, 70, 20, 70, 70, 70, 70, 100, 100, 100].map(
    (points) => ({ points }),
  );
  const first = summarize(order, attempts, new Set());
  expect(first.weakest).toBe(1);
  expect(first.rows.map((row) => row.score)).toEqual([300, 160, 210, 300]);
  expect(first.added).toBe(2);
  const again = summarize(order, attempts, first.stamps);
  expect(again.added).toBe(0);
  expect(again.stamps).toEqual(
    new Set([recipeId(order[0]), recipeId(order[3])]),
  );
});
it("puts every selected recipe first in a replayable order", () => {
  for (let id = 0; id < 18; id++) {
    const code = practiceCode(id, () => 0.23);
    expect(code).toMatch(/^R?\d{6}$/);
    expect(recipeId(orderFor(code)[0])).toBe(id);
  }
});
it("ignores invalid or duplicated stamps", () => {
  expect(readStamps("broken")).toEqual(new Set());
  expect(readStamps("[0,2,2,18,-3,4.3,null]")).toEqual(new Set([0, 2]));
});
it("gives directional advice for the least accurate gesture", () => {
  const steps = [
    { points: 70 },
    { points: 20, gesture: true, delta: -0.3 },
    { points: 100 },
  ];
  expect(advice(steps)).toContain("滑遠");
  steps[1].delta = 0.3;
  expect(advice(steps)).toContain("少滑");
});
