import { it, expect } from "vitest";
import { climb, stunt } from "./motion";
it("plants both feet at all eleven landings", () => {
  for (let step = 0; step <= 10; step++) {
    const p = climb(step, 2, 1);
    expect(p.x).toBeCloseTo(-4 + step * 0.8);
    expect(p.y).toBeCloseTo(0.32 * step);
    expect(p.swing).toBe(0);
  }
});
it("clears the lip even with minimum lift and the leading foot extended", () => {
  let margin = Infinity;
  for (let step = 0; step < 10; step++)
    for (let k = 0; k < 1000; k++) {
      const t = step + k / 1000;
      const p = climb(t, 1.5 * Math.PI - step, 1);
      if (p.x + 0.29 + 0.09 * p.swing >= -4 + 0.8 * step + 0.4)
        margin = Math.min(margin, p.y - 0.32 * (step + 1));
    }
  expect(margin).toBeGreaterThanOrEqual(0);
});
it("all stunts return to the track facing downhill", () => {
  for (const trick of [0, 1, 2] as const)
    for (const t of [12, 15.6, 19]) {
      const p = stunt(t, trick, 1);
      expect(p.lift).toBeCloseTo(0);
      expect(Math.cos(p.yaw)).toBeCloseTo(1);
      expect(p.roll).toBeCloseTo(0);
      expect(p.pitch).toBeCloseTo(0);
    }
});
