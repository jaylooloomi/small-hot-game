import { it, expect } from 'vitest';
import { simulate, forecast, parseRows } from './market.js';
import history from './history.json';
it('loads chronological TWSE candles and excludes suspended trades', () => {
  const a = parseRows([
    ...history,
    ['115/12/25', '0', '', '--', '--', '--', '--'],
  ]);
  expect(a.length).toBe(history.length);
  expect(a.every((b, i) => !i || b.date > a[i - 1].date)).toBe(true);
  expect(a.at(-1).c).toBe(2120);
});
it.each([0, 1, 2, 3, 4, 5])('keeps candles valid in regime %i', (style) => {
  const a = simulate(2100, style);
  expect(
    a.every(
      (b) =>
        b.l <= Math.min(b.o, b.c) &&
        b.h >= Math.max(b.o, b.c) &&
        b.l > 0 &&
        b.v > 0,
    ),
  ).toBe(true);
  const p = forecast(a.slice(0, 24));
  expect(p).toBeGreaterThan(0);
  expect(p).toBeLessThan(1);
});
