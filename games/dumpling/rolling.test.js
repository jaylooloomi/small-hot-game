import { it, expect } from "vitest";
import { rollStroke, rollingPose, fitGrip } from "./rolling.js";
import { orderFor } from "./order.js";
import { createPattern, shape, deform } from "./dough.js";
import { createHand } from "./hand.js";
import { Scene, Vector3 } from "three";

it("keeps six-digit challenges unchanged and adds exactly one rolled piece for R codes", () => {
  for (const code of ["000000", "123456", "999999"]) {
    const old = orderFor(code),
      next = orderFor("R" + code);
    expect(next.filter((s) => s.rolled)).toHaveLength(1);
    expect(old.some((s) => s.rolled)).toBe(false);
    expect(next.map((s) => s.flavor)).toEqual(old.map((s) => s.flavor));
    expect(next.filter((s) => !s.rolled)).toEqual(
      old.filter((_, i) => !next[i].rolled),
    );
  }
});
it("requires a reversal and ignores stationary pointer noise", () => {
  const progress = rollStroke(0, 390);
  expect(progress(1)).toBe(0);
  expect(progress(180)).toBe(0.29);
  expect(progress(230)).toBe(0.29);
  expect(progress(0)).toBe(0.58);
  expect(progress(110)).toBeCloseTo(0.87);
  expect(progress(0)).toBe(1);
});
it("returns to the carry pose and closes the top pole", () => {
  const pattern = createPattern(),
    output = pattern.flat.slice();
  shape(pattern, { round: true, rolled: true, seed: 1, count: 12 });
  deform(pattern, output, 1);
  expect(output.every(Number.isFinite)).toBe(true);
  expect(output.at(-1)).toBeCloseTo(0, 6);
  expect(output.at(-3)).toBeCloseTo(0, 6);
  for (const t of [0.5, 0.71, 0.88]) {
    const { contact, turn, slide } = rollingPose(t, 3);
    expect(contact + Math.abs(turn) + Math.abs(slide)).toBeCloseTo(0, 6);
  }
});
it("aligns both gloves to the contact surface", () => {
  for (const sign of [-1, 1]) {
    const hand = createHand(new Scene(), sign);
    hand.userData.pose(0.7, 0.1, 0.5);
    hand.position.set(sign * 0.6, 1, 0);
    const center = new Vector3(0, 0.75, 0),
      size = new Vector3(0.79, 0.75, 0.79);
    fitGrip(hand, sign, center, size, 1);
    hand.updateMatrix();
    const v = new Vector3();
    let nearest = Infinity;
    for (const finger of hand.children.slice(2)) {
      const p = finger.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3)
        nearest = Math.min(
          nearest,
          v
            .fromBufferAttribute(p, i)
            .applyMatrix4(hand.matrix)
            .sub(center)
            .divide(size)
            .length(),
        );
    }
    expect(nearest).toBeCloseTo(1, 4);
  }
});
