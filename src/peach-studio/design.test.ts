import { describe, expect, it } from 'vitest';
import { layout, onSurface, pushFilm } from './design';

describe('Peach Studio', () => {
  it('keeps all three compositions clear of the lens and inside the case', () => {
    // The wreath has one camera-side sticker, a central motif and ten satellites.
    expect([0, 1, 2].map((i) => layout(i).length)).toEqual([13, 12, 7]);
    for (const style of [0, 1, 2])
      for (const { x, y, r } of layout(style)) {
        expect(Math.min(x, 600 - x, y, 1200 - y)).toBeGreaterThan(r);
        expect(x - r > 280 || y - r > 290).toBe(true);
      }
  });
  it('rejects desk and camera hits but accepts the screen under the lens position', () => {
    expect(onSurface(0, { x: 120, y: 120 })).toBe(false);
    expect(onSurface(1, { x: 120, y: 120 })).toBe(true);
    expect(onSurface(1, { x: -20, y: 800 })).toBe(false);
    expect(onSurface(2, { x: 60, y: 220 })).toBe(false);
    expect(onSurface(2, { x: 300, y: 600 })).toBe(true);
  });
  it('moves only for downward strokes on glass and clamps at the edge', () => {
    const start = { x: 300, y: 350 };
    expect(pushFilm(0, start, start)).toBe(0);
    expect(pushFilm(110, start, { x: 300, y: 10 })).toBe(110);
    expect(pushFilm(110, start, { x: 640, y: 500 })).toBe(110);
    expect(pushFilm(110, start, { x: 300, y: 500 })).toBe(260);
    expect(pushFilm(1200, start, { x: 300, y: 500 })).toBe(1250);
  });
});
