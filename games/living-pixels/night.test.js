import { describe, expect, it } from "vitest";
import { makeRandom, nextSeed } from "./night.js";
import { createFestival } from "./festival.js";
import * as T from "three";

describe("Glyph Harbor", () => {
  it("replays a night independently of player planting and changes climate every night", () => {
    let seed = 12345;
    const climates = new Set();
    for (let i = 0; i < 500; i++) {
      const first = makeRandom(seed),
        replay = makeRandom(seed);
      expect(Array.from({ length: 20 }, first)).toEqual(
        Array.from({ length: 20 }, replay),
      );
      first();
      const next = nextSeed(seed);
      climates.add(next & 3);
      expect(next & 3).not.toBe(seed & 3);
      seed = next;
    }
    expect(climates.size).toBe(4);
  });
  it("keeps 25 planted trees and each finale inside one instance buffer", () => {
    const scene = new T.Scene(),
      draw = createFestival(scene);
    const trees = Array.from({ length: 25 }, () => new T.Group());
    const batch = scene.children[0];
    for (const kind of [0, 1, 2]) {
      trees.forEach((t) => (t.userData = { kind, born: 0 }));
      for (const win of [0, 1]) {
        draw(trees, 3, win, new T.Vector3(), kind);
        expect(batch.count).toBeGreaterThan(0);
        expect(batch.count).toBeLessThanOrEqual(batch.instanceMatrix.count);
        expect(batch.instanceMatrix.array.every(Number.isFinite)).toBe(true);
      }
    }
    draw([], 4, 0, new T.Vector3(), 0);
    expect(batch.count).toBe(0);
  });
});
