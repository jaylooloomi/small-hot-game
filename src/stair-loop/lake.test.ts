import { expect, it } from "vitest";
import { lightCycle } from "./lake";
it("holds three lighting presets and blends continuously through dawn", () => {
  for (const [t, index] of [
    [0, 0],
    [36, 1],
    [72, 2],
    [108, 0],
    [10800, 0],
  ]) {
    expect(lightCycle(t)).toMatchObject({ index, weight: 0 });
  }
  for (const t of [36, 72, 108]) {
    const end = lightCycle(t - 0.001);
    expect(end.weight).toBeCloseTo(1);
    expect(end.next).toBe(lightCycle(t).index);
  }
});
