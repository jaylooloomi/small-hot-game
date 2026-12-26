import { it, expect } from "vitest";
import {
  crossing,
  finishers,
  routes,
  splitAt,
  gap,
  advance,
  seeded,
  tick,
  FinishTape,
} from "./race";
it("applies speed changes only on entry and only in the occupied lane", () => {
  expect(crossing(39, 40, 0, [0], [])).toBe(6);
  expect(crossing(40, 41, 0, [0], [])).toBe(0);
  expect(crossing(79, 80, 0, [0], [2.8])).toBe(0);
  expect(crossing(79, 80, 2.8, [0], [2.8])).toBe(-5);
  expect(crossing(879, 881, 0, [], [])).toBe(0);
});
it("orders close finishes by elapsed time past the line and excludes finished cars", () => {
  const early = { place: 0, s: 900.12, v: 10 },
    late = { place: 0, s: 900.2, v: 20 };
  expect(
    finishers([late, early, { ...late, place: 1 }, { ...early, s: 899 }]),
  ).toEqual([early, late]);
});

it("retains only the most recent 2.5 seconds without mutating finish state", () => {
  const tape = new FinishTape();
  const sample = { steering: 0, s: 0, v: 15, x: 2, place: 0 };
  for (let i = 0; i < 500; i++) {
    sample.s = i;
    sample.place = i >= 490 ? 1 : 0;
    tape.record([sample]);
  }
  expect(tape.sample(0)[0]).toMatchObject({ s: 200, place: 0 });
  expect(tape.sample(2.5)[0]).toMatchObject({ s: 499, place: 1 });
});
it("finishes 100 pairs of seeded races identically with repeatable input", () => {
  function run(seed: number) {
    const random = seeded(seed ^ 0x58a215);
    const forks = routes(seed);
    const riders = [0, 1, 2].map((i) => ({
      i,
      steering: 0,
      x: (i - 1) * 2.8,
      target: (i - 1) * 2.8,
      next: 1,
      s: 0,
      place: 0,
      v: 12 + random(),
    }));
    const layout = seeded(seed);
    const phase = layout() * 6.28,
      amp = 0.7 + layout() * 0.48;
    const center = (s: number) =>
      amp * (17 * Math.sin(s / 42 + phase) + 4 * Math.sin(s / 17));
    const lanes = () =>
      Array.from({ length: 11 }, () => 2.8 * (Math.floor(layout() * 3) - 1));
    const pads = lanes(),
      cones = lanes();
    const finish: number[][] = [];
    for (let i = 1; i < 18000 && finish.length < 3; i++) {
      advance(
        riders,
        i * tick,
        Math.max(riders[0].s, riders[1].s, riders[2].s),
        random,
        center,
        pads,
        cones,
        {
          driver: seed % 2 === 0 ? -1 : 0,
          steer: Math.sign(Math.sin(i / 240)),
          brake: i % 1200 < 55,
          watch: 1,
        },
        forks,
      );
      for (const car of riders) {
        if (splitAt(car.s, forks) && Math.abs(car.x) < 0.86)
          throw Error("crossed median");
        if (!(Math.abs(car.x) <= 4.08 && Number.isFinite(car.s)))
          throw Error("invalid rider position");
      }
      for (const c of finishers(riders)) {
        finish.push([c.i, i * tick - (c.s - 900) / c.v]);
        c.place = finish.length;
      }
    }
    expect(finish).toHaveLength(3);
    return finish;
  }
  for (let seed = 0; seed < 100; seed++) expect(run(seed)).toEqual(run(seed));
}, 30000);

it("keeps teams in their chosen lane through both forks even under opposing steering", () => {
  for (const seed of [0, 1])
    for (const fork of routes(seed))
      for (const side of [-1, 1]) {
        const rider = {
          i: 0,
          x: side * 0.95,
          s: fork.start,
          v: 21,
          target: 0,
          steering: 0,
          next: 1,
          place: 0,
        };
        const forks = [fork];
        expect(gap(fork.start, forks)).toBe(0);
        expect(gap(fork.end, forks)).toBe(0);
        let ticks = 0;
        while (rider.s < fork.end && ticks < 3000) {
          advance(
            [rider],
            ++ticks * tick,
            rider.s,
            () => 0.5,
            () => 0,
            [],
            [],
            { driver: 0, watch: 0, brake: false, steer: -side },
            forks,
          );
          if (rider.x * side < 0.86) throw Error("lane escape");
        }
        expect(rider.s).toBeGreaterThanOrEqual(fork.end);
      }
});
it("rewards accuracy on the orange route and gives the green route a fixed boost", () => {
  for (const seed of [0, 1]) {
    const forks = routes(seed);
    for (const marker of [200, 520, 600]) {
      const side = splitAt(marker, forks)!.fast;
      const cross = (x: number) =>
        crossing(marker - 0.05, marker, side * x, [], [], forks);
      expect(cross(marker === 520 ? 3 : 2)).toBe(8);
      expect(cross(marker === 520 ? 1 : 4)).toBe(-3);
      expect(cross(-3)).toBe(2);
    }
    expect(crossing(119, 120, 0, [0, 0], [], forks)).toBe(0);
  }
});
