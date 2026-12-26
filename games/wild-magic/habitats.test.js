import { it, expect } from "vitest";
import * as T from "three";
import { habitats, recipes } from "./habitats";
const names = [..."焰泉日星森夢"];
function setup() {
  const scene = new T.Scene();
  const garden = habitats(scene, {
    cone: new T.ConeGeometry(),
    tube: new T.CylinderGeometry(),
    ball: new T.IcosahedronGeometry(),
    gem: new T.OctahedronGeometry(),
  });
  return { garden, scene };
}
it("transforms a single site with all six recipes and keeps discoveries across rounds", () => {
  const { garden, scene } = setup(),
    p = new T.Vector3();
  recipes.forEach(([first, title], i) => {
    garden.cast(names.indexOf(first), p, 10 * i, names);
    garden.cast(i, p, 10 * i + 1, names);
    expect(garden.update(10 * i + 2, p, names)).toContain(title);
    expect(scene.children).toHaveLength(1);
  });
  garden.clear();
  expect(scene.children).toHaveLength(0);
  expect(garden.entries(names).join("")).not.toContain("尚未");
});
it("rejects expired or distant spells and limits active patches", () => {
  const { garden, scene } = setup(),
    p = new T.Vector3();
  garden.cast(3, p, 0, names);
  garden.cast(1, p, 6, names);
  garden.cast(3, new T.Vector3(6, 0, 0), 7, names);
  expect(scene.children).toHaveLength(0);
  for (let j = 1; j <= 14; j++) {
    p.x = j * 7;
    garden.cast(4, p, 10 * j, names);
    garden.cast(0, p, 10 * j + 1, names);
  }
  expect(scene.children).toHaveLength(8);
});
