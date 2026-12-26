import { it, expect } from "vitest";
import { Summit, gap, timingZone, arrivalTime, coaching } from "./summit";
it.each([
  [0.28, "10 次偏早"],
  [-0.28, "10 次偏晚"],
  [null, "漏了 10 次"],
  [0.1, "十次全完美"],
] as const)("coaches repeated offsets of %s", (offset, hint) => {
  const game = new Summit();
  for (let i = 1; i <= 10; i++) {
    game.advance(
      arrivalTime(i * gap) -
        game.elapsed -
        (offset ?? -0.55) / (1.45 + 0.12 * (i - 1)),
    );
    const hit = game.judge(offset !== null)!;
    if (offset === null) expect(hit.offset).toBeNull();
    else expect(hit.offset).toBeCloseTo(offset);
  }
  expect(coaching(game.history)).toContain(hint);
});
it("sets a reachable next goal for evenly split errors", () => {
  const game = new Summit();
  for (const offset of [0.4, -0.4, 0, 0, 0, 0, 0, 0, 0, 0]) {
    game.distance = offset;
    game.judge(true);
  }
  expect(coaching(game.history)).toContain("9 次完美");
});
it("keeps scoring aligned to the summit despite tempo changes and early taps", () => {
  const s = new Summit();
  let total = 0;
  for (let i = 0; i < 10; i++) {
    total += s.advance(arrivalTime((i + 1) * gap - 0.1) - s.elapsed);
    expect(total).toBeCloseTo((i + 1) * gap - 0.1);
    expect(s.judge(true)?.points).toBe(100 + i * 10);
  }
  expect(s.score).toBe(1450);
  expect(s.judge(true)).toBeUndefined();
  expect(s.advance(1)).toBe(0);
});
it("breaks streaks, counts skipped birds once and prevents tap spam", () => {
  const s = new Summit();
  s.advance(arrivalTime(gap - 0.3));
  expect(s.judge(true)?.points).toBe(50);
  expect(s.judge(true)).toBeUndefined();
  s.advance(arrivalTime(gap * 2 - 0.65) - s.elapsed);
  expect(s.judge(true)?.points).toBe(0);
  expect(s.streak).toBe(0);
  s.advance(arrivalTime(gap * 3 + 0.51) - s.elapsed);
  expect(s.judge(false)?.points).toBe(0);
  expect(s.judge(false)).toBeUndefined();
  expect(s.attempts).toBe(3);
});
it.each([
  [0.1, true, "完美"],
  [-0.3, true, "命中"],
  [0.6, true, "太早了"],
  [-0.46, true, "太晚了"],
  [-0.55, false, "錯過了"],
] as const)(
  "shows the correct verdict at step offset %s",
  (distance, tap, label) => {
    const s = new Summit();
    s.advance(arrivalTime(gap - distance));
    expect(s.judge(tap)?.label).toBe(label);
  },
);

it("uses identical visual cues and results across the full timing window", () => {
  for (let i = -50; i <= 100; i++) {
    const s = new Summit();
    s.distance = i / 100;
    const cue = timingZone(s.distance);
    const hit = s.judge(true)!;
    expect(hit.zone).toBe(cue);
    expect(hit.symbol).toBe(
      cue === "perfect" ? "★" : cue === "good" ? "中" : i > 0 ? "早" : "晚",
    );
  }
  const s = new Summit();
  s.distance = -0.51;
  expect(s.judge(false)?.symbol).toBe("漏");
});
it("keeps all ten arrivals identical for early players and players who never tap", () => {
  const early = new Summit(),
    idle = new Summit();
  for (let i = 1; i <= 10; i++) {
    const pre = arrivalTime(i * gap - 0.3);
    early.advance(pre - early.elapsed);
    if (i < 10) early.judge(true);
    const time = arrivalTime(i * gap);
    early.advance(time - early.elapsed);
    while (idle.elapsed < time - 0.01) {
      idle.advance(0.01);
      idle.judge(false);
    }
    idle.advance(time - idle.elapsed);
    expect(idle.travel).toBeCloseTo(i * gap, 9);
    expect(early.travel).toBeCloseTo(idle.travel, 9);
  }
  early.judge(true);
  idle.advance(0.4);
  idle.judge(false);
  expect(early.history).toHaveLength(10);
  expect(idle.history.map((item) => item.score)).toEqual(Array(10).fill(0));
  expect(early.history[0]).toMatchObject({ score: 50, zone: "good" });
  expect(early.history[9]).toMatchObject({ score: 1000, zone: "perfect" });
});
