import { it, expect } from "vitest";
import { Prediction, pickSeconds } from "./prediction";
import { proximity } from "./sound";
it("locks picks once per race and scores a win only once across replays", () => {
  const p = new Prediction();
  p.choose(2, 1);
  p.choose(0, 2);
  expect(p.pick).toBe(2);
  expect(p.finish(2)).toEqual({ correct: true, streak: 1 });
  expect(p.finish(2)).toBeUndefined();
  p.reset(true);
  expect(p.open(0)).toBe(false);
  p.choose(2, 3);
  expect(p.finish(2)).toBeUndefined();
  p.reset(false);
  p.choose(0, 2);
  expect(p.finish(0)?.streak).toBe(2);
  p.reset(false);
  p.choose(1, 0);
  expect(p.finish(2)).toEqual({ correct: false, streak: 0 });
});
it("ignores picks at the deadline and leaves skipped races unscored", () => {
  const p = new Prediction();
  p.choose(0, pickSeconds);
  expect(p.pick).toBeNull();
  expect(p.finish(0)).toBeUndefined();
});
it("pans passing carts, drops pitch after passing and mutes distant rivals", () => {
  const car = { s: 100, x: 0, v: 24, steering: 0, place: 0 };
  const near = proximity(car, { ...car, s: 99 }, -2);
  const passed = proximity(car, { ...car, s: 101 }, 2);
  expect(near.gain).toBeGreaterThan(0);
  expect(near.pan).toBeLessThan(0);
  expect(passed.pan).toBeGreaterThan(0);
  expect(passed.frequency).toBeLessThan(near.frequency);
  expect(proximity(car, car, 16).gain).toBe(0);
  expect(proximity(car, { ...car, s: 126 }, 1).gain).toBe(0);
});
