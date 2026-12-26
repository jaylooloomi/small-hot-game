import { it, expect } from "vitest";
import * as T from "three";
import { foxEncounter } from "./fox";
function setup() {
  const scene = new T.Scene();
  const fox = foxEncounter(
    scene,
    (parent, g, m, x, y, z, w, h = w, d = w) => {
      const mesh = new T.Mesh(g, m);
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, d);
      parent.add(mesh);
      return mesh;
    },
    {
      ball: new T.IcosahedronGeometry(),
      cone: new T.ConeGeometry(),
      gem: new T.OctahedronGeometry(),
      ring: new T.TorusGeometry(),
    },
    [1, 2, 3, 4, 5, 6],
    [..."焰泉日星森夢"],
  );
  const p = new T.Vector3();
  fox.start(p, 0, () => 0.22);
  return { scene, p, fox };
}
it("requires the right spell nearby, then follows until reset", () => {
  const { fox, p, scene } = setup();
  expect(fox.cast(1, p)).toBe(false);
  p.copy(fox.point);
  expect(fox.cast(2, p)).toBe(false);
  expect(fox.cast(1, p)).toBe(true);
  p.set(0, 0, 0);
  for (let i = 0; i < 120; i++) fox.update(p, i / 60, 1 / 60);
  expect(fox.point.distanceTo(p)).toBeLessThan(1.8);
  expect(fox.friend).toBe(true);
  fox.clear();
  expect(scene.children[0].visible).toBe(false);
  expect(fox.friend).toBe(false);
});
it("expires without restarting at the next shrine", () => {
  const { fox, p } = setup();
  expect(fox.update(p, 20, 0.02)).toContain("離開");
  fox.start(p, 21);
  expect(fox.active).toBe(false);
  expect(fox.update(p, 24, 0.02)).toBe("");
  fox.clear();
  fox.start(p, 25);
  expect(fox.active).toBe(true);
});
