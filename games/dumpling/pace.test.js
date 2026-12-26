import { expect, it } from "vitest";
import { challengeLink, comparePace, readPace } from "./pace.js";

const base =
  "https://example.org/games/dumpling/?quality=low&clean=1#pace=222222222222";
const points = [20, 70, 100, 100, 70, 20, 70, 100, 20, 100, 70, 20];

it("shares twelve step goals without the sender's display settings", () => {
  const link = new URL(challengeLink(base, "R123456", points));
  expect(link.search).toBe("?order=R123456");
  expect(readPace(link.hash)).toEqual(points);
  expect(challengeLink(base, "012345", null)).toBe(
    "https://example.org/games/dumpling/?order=012345",
  );
});

it("ignores incomplete or invalid targets without inventing scores", () => {
  for (const hash of [
    "",
    "#pace=000",
    "#pace=222222222223",
    "#pace=2222222222220",
  ])
    expect(readPace(hash)).toBeNull();
  for (const invalid of [points.slice(1), Array(12).fill(99)])
    expect(new URL(challengeLink(base, "012345", invalid)).hash).toBe("");
});

it("tracks a comeback against the same number of completed steps", () => {
  expect(comparePace(points, 0, 0)).toEqual({ delta: 0, total: 760, next: 20 });
  expect(comparePace(points, 2, 40).delta).toBe(-50);
  expect(comparePace(points, 6, 440).delta).toBe(60);
  expect(comparePace(points, 12, 760)).toEqual({
    delta: 0,
    total: 760,
    next: undefined,
  });
});
