import { expect, it } from 'vitest';
import { appendPoint, strokeTarget } from './stroke.js';

it('retains a corner and reversal while coalescing straight motion', () => {
  const path = [];
  for (let x = 0; x <= 100; x++) appendPoint(path, { x: x * 0.01, y: 0 });
  appendPoint(path, { x: 1, y: 2 });
  appendPoint(path, { x: 1, y: 1 });
  expect(path).toEqual([
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 2 },
    { x: 1, y: 1 },
  ]);
});
it('keeps a released short flick until the tips have touched down and completed it', () => {
  const start = { x: 1, y: 1 },
    end = { x: 1.1, y: 1 };
  const drag = { start, path: [start, end], released: true };
  expect(strokeTarget(drag, { ...start, z: 0.7 })).toMatchObject({
    ...start,
    z: 0.05,
  });
  expect(strokeTarget(drag, { ...start, z: 0.05 })).toMatchObject({
    ...end,
    done: false,
  });
  expect(strokeTarget(drag, { ...end, z: 0.05 }).done).toBe(true);
});
it('bounds the backlog during dense pointer input', () => {
  const path = [];
  for (let i = 0; i < 200; i++) appendPoint(path, { x: i % 2, y: i % 3 });
  expect(path.length).toBeLessThanOrEqual(48);
  expect(path.at(-1)).toEqual({ x: 1, y: 1 });
});
