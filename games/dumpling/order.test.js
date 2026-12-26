import { describe, expect, it } from "vitest";
import { orderFor, progressFor, previewTime } from "./order.js";

describe("shared dumpling orders", () => {
  it("replays four different recipes with balanced shapes and reachable targets", () => {
    for (const code of ["000000", "123456", "999999"]) {
      const order = orderFor(code);
      expect(orderFor(code)).toEqual(order);
      expect(new Set(order.map((o) => o.flavor)).size).toBe(4);
      expect(order.filter((o) => o.round)).toHaveLength(2);
      for (const item of order) {
        expect(item.targets).toHaveLength(3);
        expect(item.targets.every((t) => t >= 0.32 && t <= 0.68)).toBe(true);
      }
    }
    expect(orderFor("000000")).not.toEqual(orderFor("000001"));
  });
  it("allows both drag directions, clamps overtravel and keeps preview in the current step", () => {
    for (const dx of [-88, 88])
      expect(progressFor(1, dx, 0, 400, 1)).toBeCloseTo(0.5);
    expect(progressFor(1, 1000, 0, 390, 1)).toBe(1);
    expect(progressFor(2, 0, 1, 800, 4)).toBeGreaterThan(
      progressFor(2, 0, 1, 800, 1),
    );
    expect(progressFor(2, 0, 3, 800, 4)).toBe(1);
    expect(previewTime(1, 1)).toBeLessThan(previewTime(2, 0));
    expect(previewTime(2, 1)).toBeLessThan(0.7);
  });
});
