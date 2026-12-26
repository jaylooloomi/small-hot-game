import { expect, it } from "vitest";
import { PerspectiveCamera } from "three";
import { menu, clearance, exchange } from "./service.js";

it("rotates six fillings without a repeat or consuming the preview", () => {
  const flavors = menu(6, () => 0.999);
  let previous;
  for (let cycle = 0; cycle < 30; cycle++) {
    const batch = [];
    for (let i = 0; i < 6; i++) {
      const preview = flavors.peek();
      expect(flavors.peek()).toBe(preview);
      expect(flavors.take()).toBe(preview);
      expect(preview).not.toBe(previous);
      previous = preview;
      batch.push(preview);
    }
    expect(new Set(batch).size).toBe(6);
  }
});

it("keeps the rails separated and clears the viewport on both ends", () => {
  for (const aspect of [0.46, 1, 16 / 9, 32 / 9]) {
    const camera = new PerspectiveCamera(36, aspect, 0.1, 80);
    const d = Math.max(13, 13.4 / aspect);
    camera.position.set(0, d * 0.84, d * 0.54);
    const distance = clearance(camera, 5.2, 4.7);
    expect(exchange(0, distance).empty).toBeCloseTo(-distance, 10);
    expect(exchange(0.22, distance).full).toBeCloseTo(distance, 10);
    let last = exchange(0, distance);
    for (let i = 0; i <= 22; i++) {
      const current = exchange(i / 100, distance);
      expect(current.full - current.empty).toBeGreaterThan(9.4);
      expect(current.full).toBeGreaterThanOrEqual(last.full);
      expect(current.empty).toBeGreaterThanOrEqual(last.empty);
      last = current;
    }
  }
});
