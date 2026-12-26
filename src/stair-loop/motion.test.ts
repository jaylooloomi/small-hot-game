import { it, expect } from "vitest";
import { climb, stunt, travelTime } from "./motion";
it("preserves the summit beat, loop seam and zero-variation challenge", () => {
  for (let id = 0; id < 15; id++) {
    for (const t of [0, 10, 20])
      expect(travelTime(t, 1, 1, id, 15)).toBeCloseTo(t);
    for (let i = 0; i < 200; i++) {
      const t = i / 10;
      expect(travelTime(t, 2, 0, id, 15)).toBe(t);
    }
  }
});
it("keeps climbing forward during the fastest cadence changes at minimum speed", () => {
  let minimum = Infinity;
  for (let id = 0; id < 2; id++)
    for (let seed = 0; seed < 6.3; seed += 0.25)
      for (let i = 0; i < 1000; i++) {
        const t = i / 100;
        for (const r of [0.992, 0.008]) {
          const next = travelTime(
            t + (0.01 * 30) / 52,
            seed,
            r === 0.992 ? 1 : 0,
            id,
            10,
          );
          minimum = Math.min(minimum, next - travelTime(t, seed, r, id, 10));
        }
      }
  expect(minimum).toBeGreaterThan(0);
});
it("staggers the default flock without bunching adjacent climbers", () => {
  const phases = [1, 3, 5, 7, 9].map(
    (t, i) => travelTime(t, 0, 0.6, i, 10) - t,
  );
  expect(Math.max(...phases) - Math.min(...phases)).toBeGreaterThan(0.15);
  let closest = Infinity;
  for (let count = 3; count <= 15; count++)
    for (let t = 0; t + 20 / count < 10; t += 0.01) {
      const maxLead = travelTime(t, Math.PI / 2 - t * 0.65, 1, 0, count);
      const u = t + 20 / count;
      const minLead = travelTime(u, -Math.PI / 2 - u * 0.65, 1, 1, count);
      closest = Math.min(
        closest,
        climb(minLead, 0, 1).x - climb(maxLead, 0, 1).x,
      );
    }
  expect(closest).toBeGreaterThanOrEqual(0.799);
});
it("holds each landing through compression and releases without sliding", () => {
  for (let step = 0; step < 10; step++) {
    const start = climb(step, 2, 1);
    for (const dt of [0.04, 0.12, 0.23]) {
      const p = climb(step + dt, 2, 1);
      expect([p.x, p.y, p.z, p.swing]).toEqual([start.x, start.y, start.z, 0]);
      expect(p.squash).toBeGreaterThan(0);
    }
    expect(climb(step + 0.25, 2, 1).flight).toBeGreaterThan(0);
  }
});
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
