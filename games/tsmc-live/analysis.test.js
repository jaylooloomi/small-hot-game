import { it, expect } from 'vitest';
import { studies, segments } from './analysis.js';
const data = Array.from({ length: 70 }, (_, i) => ({
  c: i + 10,
  h: i + 11,
  l: i + 9,
}));
it('uses complete trailing windows only', () => {
  expect(studies(data.slice(0, 59)).ma[60]).toBeUndefined();
  expect(studies(data).ma).toEqual({ 5: 77, 10: 74.5, 20: 69.5, 60: 49.5 });
  expect(studies(data).rsi).toBe(100);
  expect(studies(data.map(() => data[0])).rsi).toBe(50);
});
it('draws only finite segments inside the replay window', () => {
  for (let end = 18; end <= 70; end++) {
    const n = Math.min(19, end - 1);
    for (const [, text, line, extra = []] of segments(data.slice(0, end), n)) {
      expect(text).not.toMatch(/NaN|undefined/);
      for (const points of [line, ...extra]) {
        expect(points.length).toBeGreaterThan(1);
        for (const [x, y] of points)
          expect(x >= 0 && x <= n && Number.isFinite(y)).toBe(true);
      }
    }
  }
});
