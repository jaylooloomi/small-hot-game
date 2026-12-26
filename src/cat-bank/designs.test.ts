import { describe, expect, it } from 'vitest';
import { SeededRng } from '../engine/prng';
import { HOUSE_STYLES, HouseDesign, parseStyle, parseTheme, pickDesign, THEME_NAMES } from './designs';

describe('house designs', () => {
  it('every visit changes both the shape and the colour, and all combinations show up', () => {
    const rng = new SeededRng(1);
    const seen = new Set<string>();
    let prev: HouseDesign | null = null;
    for (let i = 0; i < 2000; i++) {
      const d: HouseDesign = pickDesign(rng, prev);
      if (prev) {
        expect(d.style).not.toBe(prev.style);
        expect(d.theme).not.toBe(prev.theme);
      }
      seen.add(`${d.style}/${d.theme}`);
      prev = d;
    }
    expect(seen.size).toBe(HOUSE_STYLES.length * THEME_NAMES.length);
  });

  it('ignores unknown names from the URL or storage', () => {
    expect(parseStyle('castle')).toBe('castle');
    expect(parseStyle('toString')).toBeUndefined();
    expect(parseTheme('constructor')).toBeUndefined();
    expect(parseTheme(null)).toBeUndefined();
  });
});
