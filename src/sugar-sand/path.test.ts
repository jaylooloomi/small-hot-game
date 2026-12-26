import { describe, expect, it } from 'vitest';
import { letters } from './letters';
import { animate, handwriting, Trace } from './path';
import { Sand } from './sand';
describe('guided writing', () => {
  for (const [name, lines] of Object.entries(letters)) {
    it('can finish ' + name + ' with sparse input, without losing sugar', () => {
      const sand = new Sand();
      const strokes = handwriting(lines);
      const timeline = animate(strokes);
      expect(timeline.at(-1)).toEqual(strokes.at(-1)!.at(-1));
      let used = 0;
      for (const stroke of strokes) {
        const trace = new Trace(stroke);
        sand.refill(stroke);
        const initial = sand.load;
        expect(trace.begin(trace.tip)).toBe(true);
        let previous = trace.tip;
        for (let j = 1; j < stroke.length + 8; j += 8) {
          trace.move(stroke[Math.min(j, stroke.length - 1)], (p) => {
            sand.drag(p, previous);
            previous = p;
          });
        }
        expect(trace.done).toBe(true);
        expect(trace.score).toBeGreaterThan(90);
        expect(sand.load).toBeGreaterThan(0);
        used += initial - sand.load;
      }
      expect(sand.height.reduce((a, b) => a + b, 0)).toBeCloseTo(used, 1);
    });
  }
  it('follows both arms of the 福 hairpin when the pointer skips the apex', () => {
    for (const seed of [13, 21, 26]) {
      let state = seed;
      const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
      const stroke = handwriting(letters.福, random)[1];
      const trace = new Trace(stroke);
      trace.begin(trace.tip);
      for (let j = 1; j < stroke.length + 8; j += 8)
        trace.move(stroke[Math.min(j, stroke.length - 1)], () => {});
      expect(trace.misses).toBe(0);
      expect(trace.done).toBe(true);
    }
  });
  it('rejects a distant start and lets a missed stroke recover with a penalty', () => {
    const trace = new Trace(handwriting([[50, 50, 5, 230, 50, 6]], () => 0.5)[0]);
    expect(trace.begin(trace.stroke.at(-1)!)).toBe(false);
    trace.begin(trace.tip);
    trace.move({ x: 50, y: 110 }, () => {});
    expect(trace.last).toBeUndefined();
    expect(trace.index).toBe(0);
    trace.begin(trace.tip);
    trace.move(trace.stroke.at(-1)!, () => {});
    expect(trace.done).toBe(true);
    expect(trace.score).toBeLessThan(100);
  });
});
