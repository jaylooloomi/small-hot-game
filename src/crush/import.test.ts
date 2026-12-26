import { expect, it } from 'vitest';
import { BoxGeometry, TorusGeometry } from 'three';
import { parse, sample } from './import';

it('normalizes solids and fills the interior within the fragment budget', () => {
  const { height, points } = sample(new BoxGeometry(100, 100, 100));
  expect(height).toBeCloseTo(2.2);
  expect(points).toHaveLength(729);
  expect(points.some((p) => p.length() === 0)).toBe(true);
});

it('retains the opening through a ring', () => {
  const { points } = sample(new TorusGeometry(1, 0.25, 16, 48));
  expect(points.every((p) => Math.hypot(p.x, p.y) > 0.45)).toBe(true);
});

it('rejects oversized files before parsing', async () => {
  await expect(parse({ size: 25000001 } as File)).rejects.toThrow('25 MB');
});

it('samples open OBJ surfaces', async () => {
  const g = await parse(
    new File(['v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3'], 'triangle.obj'),
  );
  expect(sample(g).points.length).toBeGreaterThan(10);
});
