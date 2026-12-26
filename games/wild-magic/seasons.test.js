import { expect, it } from "vitest";
import { stream, seedFrom, label, forecast, following } from "./seasons";
import { weather } from "./weather";
import { Scene, Vector3 } from "three";

it("round trips leading zeroes and rejects malformed codes", () => {
  for (const id of [0, 123, 999999]) expect(seedFrom(label(id))).toBe(id);
  for (const id of ["-00001", "00012", "0001234", "1e1234", null, "abcdef"])
    expect(seedFrom(id)).toBeNull();
});
it("visits every world before repeating", () => {
  let seed = 0;
  const seen = new Uint8Array(1000000);
  for (let i = 0; i < seen.length; i++) {
    if (seen[seed]) throw Error("repeated seed " + seed);
    seen[seed] = 1;
    seed = following(seed);
  }
  expect(seed).toBe(0);
});
it("isolates world generation from decorative draws", () => {
  const a = stream(123, 5),
    b = stream(123, 5),
    fx = stream(123, 4);
  for (let i = 0; i < 100; i++) {
    fx();
    expect(a()).toBe(b());
  }
});
it("cycles through all three weather spells and fades to clear skies", () => {
  for (const seed of [0, 123, 84502, 999999]) {
    const events = [1, 19, 37].map((s) => forecast(seed, s).index);
    expect(new Set(events).size).toBe(3);
    expect(forecast(seed, 17).intensity).toBe(0);
    expect(forecast(seed, 55)).toEqual(forecast(seed, 1));
  }
});
it("only grants the active weather discovery and retains it on reset", () => {
  const scene = new Scene(),
    sky = weather(scene),
    p = new Vector3();
  sky.reset(123);
  const first = sky.update(3, p, false);
  sky.activate((first.spell + 1) % 6, p, 0);
  expect(sky.entries().join("").includes(first.discovery)).toBe(false);
  sky.activate(first.spell, p, 0);
  sky.update(0.6, p, false);
  expect(sky.text).toContain(first.discovery);
  const count = scene.children.length;
  sky.reset(999);
  sky.update(1, p, false);
  expect(sky.entries().join("")).toContain(first.discovery);
  expect(scene.children.length).toBe(count);
});
