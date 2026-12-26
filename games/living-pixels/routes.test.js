import { describe, it, expect } from "vitest";
import { Vector3 } from "three";
import { sites, bridge, mission, waypoint } from "./routes.js";

describe("harbor navigation", () => {
  it("offers all eight cross-river rescues", () => {
    const pairs = new Set();
    for (let seed = 0; seed < 512; seed++) {
      const { from, to } = mission(seed);
      expect(sites[from].z * sites[to].z).toBeLessThan(0);
      pairs.add(from + "-" + to);
    }
    expect(pairs.size).toBe(8);
  });
  it("reaches landmarks and bridge decks at different frame rates without walking on water", () => {
    const points = [
      ...sites,
      { x: -4, z: -4 },
      { x: 7, z: 3 },
      { x: 0, z: 0 },
      { x: -28, z: 1 },
      { x: 28, z: 0 },
    ];
    for (const fps of [12.5, 30, 60])
      for (const a of points)
        for (const b of points) {
          const pos = new Vector3(a.x, 0, a.z),
            goal = new Vector3(b.x, 0, b.z);
          for (let i = 0; i < fps * 30 && pos.distanceTo(goal) > 0.001; i++) {
            const d = waypoint(pos, goal).sub(pos);
            const step = Math.min(d.length(), 4 / fps);
            pos.addScaledVector(d.normalize(), step);
            if (Math.abs(pos.z) < 2 && Math.abs(bridge(pos.x) - pos.x) > 1.85)
              throw new Error("off bridge");
          }
          expect(
            pos.distanceTo(goal),
            JSON.stringify({ fps, a, b }),
          ).toBeLessThan(0.001);
        }
  });
});
