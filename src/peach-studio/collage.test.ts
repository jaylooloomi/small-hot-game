import { describe, expect, it } from 'vitest';
import { Collage, fit } from './collage';

const rabbit = { x: 300, y: 680, r: 76, k: 1, a: 0 };
const heart = { ...rabbit, x: 390, k: 3 };

describe('editable case stickers', () => {
  it('moves a sticker from autoplay as one reversible gesture', () => {
    const c = new Collage();
    c.layers.push(rabbit);
    c.begin({ x: 317, y: 680 }, heart);
    for (let y = 681; y <= 950; y++) c.move({ x: 317, y });
    c.end();
    expect(c.layers).toEqual([{ ...rabbit, y: 950 }]);
    c.undo();
    expect(c.layers).toEqual([rabbit]);
    expect(c.canUndo).toBe(false);
    c.redo();
    expect(c.current.y).toBe(950);
  });
  it('selects the front sticker and can bring another sticker above it', () => {
    const c = new Collage();
    c.begin(rabbit, rabbit);
    c.end();
    c.begin(heart, heart, true);
    c.end();
    const overlap = { x: 350, y: 680 };
    expect(c.layers[c.hit(overlap)]).toEqual(heart);
    c.begin(rabbit, heart);
    c.end();
    c.edit('raise');
    expect(c.layers[c.hit(overlap)]).toEqual(rabbit);
    c.undo();
    expect(c.layers[c.hit(overlap)]).toEqual(heart);
  });
  it('preserves composition across theme changes and their undo history', () => {
    const c = new Collage();
    c.layers.push(rabbit, heart);
    c.recolor(3);
    c.undo();
    expect(c.theme).toBe(0);
    c.redo();
    expect(c.theme).toBe(3);
    expect(c.layers).toEqual([rabbit, heart]);
  });
  it('cancels drags, restores deleted stickers and drops redo on a new edit', () => {
    const c = new Collage();
    c.begin(rabbit, rabbit);
    c.end(true);
    expect(c.layers).toHaveLength(0);
    c.begin(rabbit, rabbit);
    c.end();
    c.edit('rotate');
    c.edit('larger');
    c.edit('remove');
    c.undo();
    expect(c.current).toMatchObject({ r: 94, a: Math.PI / 8 });
    c.edit('smaller');
    expect(c.canRedo).toBe(false);
    expect(c.current.r).toBe(76);
  });
  it('keeps dragged artwork clear of the edges and camera', () => {
    for (const r of [40, 76, 115, 190]) {
      for (const x of [-500, 100, 300, 800])
        for (const y of [-40, 240, 600, 1900]) {
          const d = fit({ ...rabbit, r, x, y });
          expect(Math.min(d.x, 600 - d.x, d.y, 1200 - d.y)).toBeGreaterThan(r);
          expect(d.x - r > 284 || d.y - r > 298).toBe(true);
        }
    }
  });
});
