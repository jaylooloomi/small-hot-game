import { describe, it, expect } from "vitest";
import { cursor, judge } from "./timing.js";
describe("dumpling timing", () => {
  it("matches the visible gold, green and outer bands in both directions", () => {
    for (const center of [0.32, 0.5, 0.68])
      for (const side of [-1, 1]) {
        expect(judge(center + side * 0.06, center)).toBe(100);
        expect(judge(center + side * 0.061, center)).toBe(70);
        expect(judge(center + side * 0.14, center)).toBe(70);
        expect(judge(center + side * 0.141, center)).toBe(20);
      }
  });
  it("sweeps both ways and speeds up each round", () => {
    for (let piece = 1; piece <= 4; piece++) {
      const period = 2 / (0.78 + 0.12 * (piece - 1));
      expect(cursor(period / 2, piece)).toBeCloseTo(1);
      expect(cursor(period, piece)).toBeCloseTo(0);
      expect(cursor(period * 0.75, piece)).toBeCloseTo(0.5);
      if (piece > 1)
        expect(cursor(0.5, piece)).toBeGreaterThan(cursor(0.5, piece - 1));
    }
  });
});
