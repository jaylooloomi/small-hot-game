import { expect, it } from 'vitest';
import { Sketch } from './sketch';
import { Sand, SIZE } from './sand';
import { menu, recipe } from './recipes';
import { distance } from './path';

it('fills in a fast stroke, restores multicolor after clearing and discards redo after branching', () => {
  const sand = new Sand(),
    sketch = new Sketch();
  sketch.begin(sand, { x: 15, y: 42 }, 8, 2);
  sketch.move(sand, { x: 454, y: 42 });
  sketch.finish();
  expect(sketch.lines[0].samples.every((p, i, arr) => !i || distance(p, arr[i - 1]) <= 1.01)).toBe(true);
  sketch.begin(sand, { x: 40, y: 300 }, 13, 4);
  sketch.finish();
  expect(sand.tints[42 * SIZE + 123]).toBe(2);
  expect(sand.tints[300 * SIZE + 40]).toBe(4);
  sketch.clear();
  sketch.undo();
  sketch.redraw(sand);
  expect(sand.tints[300 * SIZE + 40]).toBe(4);
  sketch.redo();
  expect(sketch.lines).toHaveLength(0);
  sketch.undo();
  sketch.undo();
  sketch.begin(sand, { x: 35, y: 35 }, 4, 6);
  sketch.finish();
  expect(sketch.canRedo).toBe(false);
});
it('keeps source points unchanged while pressure varies between laps', () => {
  const sketch = new Sketch();
  sketch.commit(recipe(0));
  const a = sketch.playback(() => 0),
    b = sketch.playback(() => 1);
  expect(a[0][0].x).toBe(b[0][0].x);
  expect(a[0][0].r).not.toBe(b[0][0].r);
  expect(sketch.lines[0].samples[0].r).toBe(13);
});
it.each(menu)('leaves room to add strokes to %s', (title) => {
  const sketch = new Sketch();
  sketch.commit(recipe(menu.indexOf(title)));
  expect(sketch.full).toBe(false);
  expect(new Set(sketch.lines.map((l) => l.tint)).size).toBeGreaterThan(2);
  for (const line of sketch.lines)
    expect(line.samples.every((p) => p.x >= 0 && p.x < SIZE && p.y >= 0 && p.y < SIZE)).toBe(true);
});
