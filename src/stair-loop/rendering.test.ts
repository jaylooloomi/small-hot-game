import { expect, it } from "vitest";
import * as T from "three";
import { batchStage, useDetailedGeometry } from "./rendering";
it("preserves transformed positions, source colours, and dynamic lights when batching static parts", () => {
  const group = new T.Group();
  const lamps = new T.MeshStandardMaterial();
  const cube = new T.BoxGeometry(2, 2, 2);
  for (const [x, color] of [
    [-2, 0xff0000],
    [3, 0x00ff00],
  ]) {
    const box = new T.Mesh(cube, new T.MeshStandardMaterial({ color }));
    box.position.x = x;
    group.add(box);
  }
  const twoSided = new T.MeshStandardMaterial({ side: T.DoubleSide });
  group.add(
    new T.Mesh(cube, lamps),
    new T.Mesh(cube, twoSided),
    new T.Mesh(cube.toNonIndexed(), twoSided),
  );
  batchStage(group, lamps);
  const parts = group.children as T.Mesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >[];
  expect(parts.length).toBe(3);
  expect(parts.every((part) => part.castShadow && part.receiveShadow)).toBe(
    true,
  );
  expect(parts.some((part) => part.material === lamps)).toBe(true);
  const shell = parts.find((part) => part.material.side === T.DoubleSide)!;
  expect(shell.geometry.index!.count).toBe(72);
  const paint = parts.find(
    (part) => part.material !== lamps && part.material.side === T.FrontSide,
  )!;
  paint.geometry.computeBoundingBox();
  expect(paint.geometry.boundingBox!.min.x).toBe(-3);
  expect(paint.geometry.boundingBox!.max.x).toBe(4);
  const rgb = paint.geometry.getAttribute("color");
  expect(rgb.getX(0)).toBe(1);
  expect(rgb.getY(rgb.count - 1)).toBe(1);
  expect(cube.getAttribute("color")).toBeUndefined();
});
it("avoids rapid changes in detail near the zoom threshold", () => {
  expect(useDetailedGeometry(32, true)).toBe(false);
  expect(useDetailedGeometry(42, false)).toBe(false);
  expect(useDetailedGeometry(52, false)).toBe(true);
  expect(useDetailedGeometry(42, true)).toBe(true);
});
