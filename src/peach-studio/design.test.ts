import { describe, expect, it } from 'vitest';
import {
  bladeTilt,
  brushRadius,
  bubblePosition,
  layout,
  stickerDeck,
  nailWidth,
  touchesNail,
  onSurface,
  pushFilm,
} from './design';

describe('Peach Studio', () => {
  it('keeps touch width stable and gives the pen a bounded pressure range', () => {
    for (const liner of [true, false]) {
      expect(brushRadius(liner)).toBe(liner ? 10 : 56);
      expect(brushRadius(liner, 2)).toBe(brushRadius(liner));
      expect(brushRadius(liner, -1)).toBeGreaterThan(0);
      expect(brushRadius(liner, 0)).toBeLessThan(brushRadius(liner, 0.25));
      expect(brushRadius(liner, 0.25)).toBeLessThan(brushRadius(liner, 1));
    }
  });
  it('deals distinct designs from one pack without back-to-back repeats', () => {
    for (const pack of [0, 1, 2]) {
      const deck = stickerDeck(pack, 24);
      expect(deck).toHaveLength(24);
      expect(new Set(deck.slice(0, 8)).size).toBe(8);
      deck.forEach((kind, i) => {
        expect(Math.floor(kind / 8)).toBe(pack);
        expect(kind).not.toBe(deck[i - 1]);
      });
    }
  });
  it('matches the tapered gel surface and permits edge strokes', () => {
    expect(nailWidth(184)).toBe(0);
    expect(nailWidth(1016)).toBe(0);
    expect(nailWidth(400)).toBeLessThan(nailWidth(700));
    for (const y of [225, 430, 620, 770, 980]) {
      for (const side of [-1, 1]) {
        const edge = { x: 300 + side * (nailWidth(y) + 5), y };
        expect(onSurface(2, edge)).toBe(false);
        expect(touchesNail(edge, 10)).toBe(true);
      }
    }
    expect(touchesNail({ x: 300, y: 154 }, 56)).toBe(true);
    expect(touchesNail({ x: 300, y: 110 }, 56)).toBe(false);
  });
  it('allows uneven pressure without lifting either end of the blade', () => {
    let tilt = 0;
    for (let y = 0; y < 1250; y += 5) {
      const next = bladeTilt(tilt, y, y + 5, y % 200 < 100 ? 0 : 600);
      expect(Math.abs(next - tilt)).toBeLessThanOrEqual(5);
      expect(Math.abs(next)).toBeLessThanOrEqual(56);
      tilt = next;
    }
    expect(1250 - tilt).toBe(1250);
    expect(1250 + tilt).toBe(1250);
  });
  it('keeps untouched bubbles still, compresses on contact and vents to the nearest side', () => {
    for (const x of [90, 510]) {
      const bubble = { x, y: 460, r: 22 };
      expect(bubblePosition(bubble, 200, 25)).toMatchObject(bubble);
      const pushed = bubblePosition(bubble, 500, 0);
      expect(pushed.compression).toBe(1);
      expect(Math.abs(pushed.x - 300)).toBeGreaterThan(210);
      expect(bubblePosition(bubble, 760, -26).r).toBe(0);
    }
    expect(bubblePosition({ x: 300, y: 1130, r: 6 }, 1250, 0).r).toBe(0);
  });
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
