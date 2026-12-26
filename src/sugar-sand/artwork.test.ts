import { expect, it } from 'vitest';
import { encode, decode, maxBytes } from './artwork';
import { menu, recipe } from './recipes';

it('preserves every sample in all dessert templates', () => {
  menu.forEach((_, i) => {
    const art = recipe(i);
    expect(decode(encode(art))).toEqual(art);
  });
});

it('rejects corrupt, oversized and out-of-bounds strokes', () => {
  const dot = [1, 4, [1, 1]];
  for (const strokes of [
    [],
    Array(181).fill(dot),
    [dot, [1, 4, Array(48000).fill(1)]],
    [[1, 4, [1]]],
    [[1, 4, [500, 1]]],
    [[1, 4, ['3', 2]]],
    [[7, 4, [1, 1]]],
    [[1, 15, [1, 1]]],
  ]) {
    expect(() => decode(JSON.stringify({ format: 'sugar-sand/1', strokes }))).toThrow();
  }
  expect(() => decode('{}')).toThrow();
  const full = encode([{ tint: 1, samples: Array(24000).fill({ x: Math.PI, y: Math.PI, r: 8 }) }]);
  expect(full.length).toBeLessThan(maxBytes);
  expect(decode(full)[0].samples).toHaveLength(24000);
});
