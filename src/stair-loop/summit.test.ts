import { it, expect } from "vitest";
import { Summit, gap, timingZone } from "./summit";
it("keeps scoring aligned to the summit despite tempo changes and early taps", () => {
  const s = new Summit();
  let total = 0;
  for (let i = 0; i < 10; i++) {
    total += s.advance((s.distance - 0.1) / s.speed);
    expect(total).toBeCloseTo((i + 1) * gap - 0.1);
    expect(s.judge(true)?.points).toBe(100 + i * 10);
  }
  expect(s.score).toBe(1450);
  expect(s.judge(true)).toBeUndefined();
  expect(s.advance(1)).toBe(0);
});
it("breaks streaks, counts skipped birds once and prevents tap spam", () => {
  const s = new Summit();
  s.advance((gap - 0.3) / s.speed);
  expect(s.judge(true)?.points).toBe(50);
  expect(s.judge(true)).toBeUndefined();
  s.advance((s.distance - 0.65) / s.speed);
  expect(s.judge(true)?.points).toBe(0);
  expect(s.streak).toBe(0);
  s.advance((s.distance + 0.51) / s.speed);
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
    s.advance((gap - distance) / s.speed);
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
