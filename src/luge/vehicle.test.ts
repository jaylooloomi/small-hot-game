import { it, expect } from "vitest";
import { Vector3 } from "three";
import { Luge, solveElbow } from "./vehicle";
it("keeps both arm segments at rest length within reach and straightens beyond it", () => {
  for (const side of [-1, 1]) {
    const shoulder = new Vector3(0.3 * side, 1, 0.15);
    for (const z of [-0.3, -0.48, -0.55, -0.91]) {
      const grip = new Vector3(0.34 * side, 0.91, z);
      const elbow = solveElbow(shoulder, grip, side);
      const expected = Math.max(0.396, shoulder.distanceTo(grip) / 2);
      expect(elbow.distanceTo(shoulder)).toBeCloseTo(expected);
      expect(elbow.distanceTo(grip)).toBeCloseTo(expected);
    }
  }
});
it("restores the same vehicle pose after cockpit and replay transitions", () => {
  const cart = new Luge("#ffbe22", 3);
  function pose(steering: number, first: boolean) {
    cart.animate(125, 23, 0.013, steering, first);
    cart.updateMatrixWorld(true);
    const transforms: number[] = [];
    cart.traverseVisible((o) => transforms.push(...o.matrixWorld.elements));
    return transforms;
  }
  const before = pose(-1, false);
  expect(pose(1, false)).not.toEqual(before);
  expect(pose(-1, true).length).toBeLessThan(before.length);
  expect(pose(-1, false)).toEqual(before);
});
