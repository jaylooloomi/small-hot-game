import { describe, expect, it } from "vitest";
import {
  createPath,
  routes,
  trackPoint,
  slidePosition,
  stuntWindow,
  waveTiming,
} from "./routes";
import { Vector3 } from "three";

describe.each(routes)("$id track", (route) => {
  const path = createPath(route);
  const points = path.getSpacedPoints(600);
  const timing = route.id === "wave" ? waveTiming(path) : undefined;
  it("joins both landings and leaves room for both rails and the trees", () => {
    expect(points[0].distanceTo(new Vector3(4, 3.2, -1.5))).toBeLessThan(1e-6);
    expect(points.at(-1)!.distanceTo(new Vector3(-4, 0, -1.5))).toBeLessThan(
      1e-6,
    );
    let edge = Infinity,
      tree = Infinity,
      minRadius = Infinity;
    const step = path.getLength() / 600;
    for (let i = 0; i <= 600; i++) {
      for (const side of [-0.51, 0.51]) {
        const p = trackPoint(path, i / 600, side);
        edge = Math.min(edge, 5.9 - Math.abs(p.x), 3.2 - Math.abs(p.z));
      }
      const p = points[i];
      for (const [x, z, h] of route.trees)
        tree = Math.min(tree, Math.hypot(x - p.x, z - p.z) - 0.29 * h);
      if (i > 0)
        minRadius = Math.min(
          minRadius,
          step /
            path
              .getTangentAt(i / 600)
              .angleTo(path.getTangentAt((i - 1) / 600)),
        );
    }
    expect(edge).toBeGreaterThan(0.095);
    expect(tree).toBeGreaterThan(0.6);
    expect(minRadius).toBeGreaterThan(0.62);
  });
  it("keeps centreline crossings clear above hats and out of the stunt zone", () => {
    let clearance = Infinity;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      for (let j = 0; j < i - 1200 / path.getLength(); j++) {
        const q = points[j];
        if (Math.hypot(q.x - p.x, q.z - p.z) < 1.12)
          clearance = Math.min(clearance, Math.abs(q.y - p.y));
      }
    }
    expect(clearance).toBeGreaterThan(1.7);
    const [launch, landing] = stuntWindow(route);
    for (let i = 0; i <= 30; i++) {
      const { u } = slidePosition(
        launch + ((landing - launch) * i) / 30,
        0,
        0,
        timing,
      );
      const p = path.getPointAt(u);
      expect(
        points.some(
          (q) => q.y - p.y > 1 && Math.hypot(p.x - q.x, p.z - q.z) < 1.05,
        ),
      ).toBe(false);
    }
  });
  it("maintains forward travel and separation for a full flock at maximum variation", () => {
    let closest = Infinity;
    function positions(phase: number) {
      return Array.from({ length: 12 }, (_, j) => {
        const seed = j / 2;
        const t =
          phase + 0.14 * Math.sin(seed) * Math.sin((Math.PI * phase) / 10);
        const { u, side } = slidePosition(t, seed, 1, timing);
        return trackPoint(path, u, side);
      });
    }
    for (let i = 0; i <= 130; i++) {
      const a = positions(10 + i / 15),
        b = positions(10 + (i + 20) / 15);
      for (const p of a)
        for (const q of b) closest = Math.min(closest, p.distanceTo(q));
    }
    expect(closest).toBeGreaterThan(0.85);
    for (let j = 0; j < 12; j++) {
      let previous = -1;
      for (let i = 0; i <= 1000; i++) {
        const { u } = slidePosition(10 + i / 100, j / 2, 1, timing);
        if (u <= previous) throw Error("route reverses");
        previous = u;
      }
      expect(previous).toBeCloseTo(1);
    }
  });
});
