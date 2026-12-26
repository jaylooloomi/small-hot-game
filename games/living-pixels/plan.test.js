import { it, expect } from "vitest";
import { blank, change, slots, validPlan, workshopState } from "./plan.js";
import { bridge } from "./routes.js";
it("keeps plots clear of river crossings and lamp positions", () => {
  expect(slots.length).toBe(24);
  for (const { x, z } of slots) {
    expect(Math.abs(x - bridge(x))).toBeGreaterThan(3.8);
    expect(Math.abs(z)).toBeGreaterThan(2);
  }
});
it("rejects malformed saves and out-of-range edits", () => {
  for (const plan of [null, "1", blank + "1", "9".repeat(24), {}, -1]) {
    expect(validPlan(plan)).toBe(false);
    expect(workshopState({ getItem: () => plan }, plan).plan).toBe(blank);
  }
  expect(change(blank, -1, 1)).toBe(blank);
  expect(change(blank, 22, 7)).toBe(blank);
});
it("persists edits and undo while isolating guest layouts", () => {
  let saved = null;
  const storage = {
    getItem: () => saved,
    setItem: (_, value) => (saved = value),
  };
  const home = workshopState(storage);
  home.place(1, 6);
  home.place(2, 3);
  home.undo();
  const expected = change(blank, 1, 6);
  expect(saved).toBe(expected);
  const guest = workshopState(storage, "2".repeat(24));
  guest.place(1, 0);
  guest.undo();
  guest.place(1, 5);
  expect(saved).toBe(expected);
  guest.leave();
  expect(guest.plan).toBe(expected);
  expect(guest.canUndo).toBe(false);
});
it("keeps editing when browser storage is disabled", () => {
  const state = workshopState(undefined);
  state.place(2, 6);
  expect(state.persisted).toBe(false);
  expect(state.plan[2]).toBe("6");
  state.undo();
  expect(state.plan).toBe(blank);
});
