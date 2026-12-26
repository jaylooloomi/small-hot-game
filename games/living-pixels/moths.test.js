import * as T from "three";
import { expect, it } from "vitest";
import { makeMoths } from "./moths.js";

it("reuses the swarm buffer after simultaneous lights and the next night", () => {
  const scene = new T.Scene(),
    animate = makeMoths(scene),
    pos = new T.Vector3();
  const lights = Array.from({ length: 6 }, (_, i) => ({
    x: i,
    z: 5,
    on: false,
  }));
  const swarm = scene.children[0];
  animate(lights, 0, pos);
  expect(swarm.count).toBe(60);
  for (const light of lights) Object.assign(light, { on: true, litAt: 1 });
  animate(lights, 1.3, pos);
  expect(swarm.count).toBe(swarm.instanceMatrix.count);
  expect(swarm.instanceMatrix.array.every(Number.isFinite)).toBe(true);
  animate(lights, 2.5, pos);
  expect(swarm.count).toBe(60);
  animate([], 3, pos);
  expect(swarm.count).toBe(0);
  expect(scene.children).toHaveLength(1);
});
