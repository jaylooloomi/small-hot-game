import { describe, expect, it } from 'vitest';
import { colorDistance } from './color';
import { PALETTES } from './themes';
import { TROPHIES, nextTrophy } from './trophies';

describe('ring-sort readability and goals', () => {
  it('keeps every pair of paints in a palette clearly apart', () => {
    for (const p of PALETTES)
      p.paints.forEach((a, i) =>
        p.paints.slice(i + 1).forEach((b) => {
          const pair = `${p.name} ${a.hex.toString(16)}/${b.hex.toString(16)}`;
          expect(colorDistance(a.hex, b.hex), pair).toBeGreaterThan(0.13);
        })
      );
  });

  it('always offers the next trophy until all are unlocked', () => {
    expect(nextTrophy(0)?.id).toBe('star');
    expect(nextTrophy(12)?.id).toBe('gem');
    expect(nextTrophy(999)).toBeNull();
    for (const t of TROPHIES) expect(t.build().getAttribute('normal').count, t.id).toBeGreaterThan(0);
  });
});
