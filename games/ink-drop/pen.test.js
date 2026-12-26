import { it, expect } from 'vitest';
import { createDeck, trace } from './pen';
import data from '../../public/ink-drop/duel-strokes.json';

it('cycles through all 25 cheers without repeating a phrase at the boundary', () => {
  const next = createDeck(() => 0.35);
  let previous;
  for (let pass = 0; pass < 10; pass++) {
    const deck = Array.from({ length: 25 }, () => next());
    expect(new Set(deck).size).toBe(25);
    expect(deck[0]).not.toBe(previous);
    previous = deck.at(-1);
    for (const phrase of [...deck, '連擊', '最後衝', '守住']) {
      for (const c of phrase) {
        const glyph = data.glyphs[c];
        expect(glyph.medians).toHaveLength(glyph.strokes.length);
        expect(glyph.medians.every((path) => trace(path).distance > 0)).toBe(
          true,
        );
      }
    }
  }
});
it('accepts game cues and avoids repeating them on consecutive writes', () => {
  const draw = createDeck(() => 0);
  expect(draw('守住')).toBe('守住');
  expect(draw('守住')).not.toBe('守住');
  expect(draw('最後衝')).toBe('最後衝');
});
it('moves the tip by distance even with uneven samples and duplicated points', () => {
  const path = trace([
    [1, 2],
    [1, 2],
    [1, 4],
    [9, 4],
  ]);
  expect(path.distance).toBe(10);
  expect([0, 0.2, 0.5, 1].map(path.point)).toEqual([
    [1, 2],
    [1, 4],
    [4, 4],
    [9, 4],
  ]);
});
