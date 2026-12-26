import { describe, it, expect } from "vitest";
import { createPattern, shape, deform, N, M } from "./dough.js";
import { filling } from "./food.js";
import { Group } from "three";

describe("dough during folding", () => {
  for (const round of [true, false]) {
    it(
      "keeps a continuous circumference and a grounded base for " +
        (round ? "pouches" : "crescents"),
      () => {
        const pattern = createPattern();
        const frame = new Float32Array(pattern.flat.length);
        const at = (i, j) => 3 * (j * (N + 1) + i);
        for (const count of [7, 13]) {
          shape(pattern, {
            round,
            count,
            seed: 2.3,
            fullness: count === 7 ? 0.756 : 1.06,
            height: count === 7 ? 0.808 : 1.04,
          });
          for (const f of [0, 0.18, 0.5, 0.76, 1]) {
            deform(pattern, frame, f);
            expect(frame.every(Number.isFinite)).toBe(true);
            for (let j = 0; j <= M; j++)
              for (let axis = 0; axis < 3; axis++) {
                expect(frame[at(0, j) + axis]).toBeCloseTo(
                  frame[at(N, j) + axis],
                  5,
                );
              }
            const heights = frame.filter((_, i) => i % 3 === 1);
            expect(Math.min(...heights)).toBeGreaterThanOrEqual(0);
            if (f === 1) {
              expect(Math.min(...heights)).toBeLessThan(0.005);
              if (!round)
                for (let i = 0; i <= N / 2; i++)
                  for (let axis = 0; axis < 3; axis++)
                    expect(frame[at(i, M) + axis]).toBeCloseTo(
                      frame[at(N - i, M) + axis],
                      5,
                    );
            }
          }
        }
      },
    );
  }
});
it("reuses the same four instance buffers through repeated recipe changes", () => {
  const batch = filling(new Group(), 305, 0.64);
  const buffers = batch.children.map((m) => m.instanceMatrix);
  for (let i = 0; i < 60; i++) {
    batch.userData.prepare(i % 6);
    const [base, cuts, shrimp, body] = batch.children;
    expect(body.count).toBe(1);
    expect(shrimp.count).toBe(i % 6 === 1 ? 1 : 0);
    expect(base.count + cuts.count).toBe(305);
    expect(shrimp.visible).toBe(i % 6 === 1);
    batch.children.forEach((m, j) => {
      expect(m.instanceMatrix).toBe(buffers[j]);
      expect(m.count).toBeLessThanOrEqual(buffers[j].count);
    });
  }
});

it("restores the kernel geometry after switching detail and recipes", () => {
  const batch = filling(new Group(), 305, 0.64);
  const cuts = batch.children[1];
  batch.userData.prepare(2);
  const kernel = cuts.geometry;
  batch.userData.setDetail(1);
  const simple = cuts.geometry;
  expect(simple.index.count).toBe(36);
  batch.userData.prepare(0);
  batch.userData.prepare(2);
  expect(cuts.geometry).toBe(simple);
  batch.userData.setDetail(0);
  expect(cuts.geometry).toBe(kernel);
  batch.userData.prepare(3);
  expect(cuts.geometry).not.toBe(kernel);
});
