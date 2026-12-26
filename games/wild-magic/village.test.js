import { it, expect } from "vitest";
import { villageLayout } from "./village";
import { Vector3 } from "three";
const { route, collide, towers } = villageLayout();
function follow(start, goal) {
  const pos = start.clone();
  for (const next of route(pos, goal)) {
    for (let i = 0; i < 400 && pos.distanceTo(next) > 0.01; i++) {
      const delta = next.clone().sub(pos).clampLength(0, 0.2);
      pos.add(delta);
      collide(pos);
    }
    expect(pos.distanceTo(next)).toBeLessThan(0.01);
  }
}
it("routes between all ten chambers and back to the meadow", () => {
  for (const a of towers) {
    follow(a.p, new Vector3());
    for (const b of towers) follow(a.p, b.p);
  }
});
it("stops a direct walk through the rear wall but routes around it", () => {
  const pos = new Vector3(0, 0, 26);
  for (let i = 0; i < 50; i++) {
    pos.z += 0.19;
    collide(pos);
  }
  expect(pos.z).toBeLessThan(28.6);
  follow(pos, new Vector3(0, 0, 32));
});
it("never detours through the opposite side of the valley between neighboring doors", () => {
  towers.forEach(({ p }, i) => {
    let current = p,
      length = 0;
    for (const next of route(p, towers[(i + 1) % 10].p)) {
      length += current.distanceTo(next);
      current = next;
    }
    expect(length).toBeLessThan(24);
  });
});
