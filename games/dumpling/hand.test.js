import { describe, expect, it } from "vitest";
import { Scene } from "three";
import { createHand } from "./hand.js";

describe("procedural glove", () => {
  it("bends all five digits without allocating new meshes or moving the cuff", () => {
    const scene = new Scene();
    const hand = createHand(scene, 1);
    hand.userData.pose(0, 0);
    const buffers = hand.children.map((m) => m.geometry.attributes.position);
    const open = buffers.map((p) => p.array.slice());
    for (const [curl, pinch] of [
      [0.4, 1],
      [0.8, -1],
      [1, 0],
    ]) {
      hand.userData.pose(curl, pinch);
      hand.children.forEach((mesh, i) => {
        const { position, normal } = mesh.geometry.attributes;
        expect(position).toBe(buffers[i]);
        expect(position.array.every(Number.isFinite)).toBe(true);
        expect(normal.array.every(Number.isFinite)).toBe(true);
      });
    }
    expect(
      buffers.filter((p, i) => p.array.some((n, j) => n !== open[i][j])),
    ).toHaveLength(5);
    hand.userData.pose(0, 0);
    buffers.forEach((p, i) => expect(p.array).toEqual(open[i]));
  });
});
