import { expect, it } from 'vitest';
import { poseFor } from './mascot';
const board = { pending: 0, grid: Array.from({ length: 16 }, () => [0]) };
const hit = (side, blocked, sent) => ({
  side,
  event: { blocked, sent, lines: 2 },
});
it('shows both attacks even with simultaneous incoming garbage', () => {
  const impacts = [hit(0, 0, 1), hit(1, 0, 1)];
  for (const side of [0, 1])
    expect(poseFor({ ...board, pending: 1 }, side, null, impacts)).toBe(
      'attack',
    );
});
it('distinguishes defense, counterattack and a normal clear without leaking a prior replay', () => {
  expect(poseFor(board, 0, null, [hit(0, 1, 0)])).toBe('block');
  expect(poseFor(board, 0, null, [hit(0, 1, 1)])).toBe('counter');
  expect(poseFor(board, 0, null, [hit(0, 0, 0)])).toBe('clear');
  expect(poseFor(board, 0, null, [hit(1, 1, 1)])).toBe('idle');
});
it('checks the entire danger zone and prioritizes the official result', () => {
  const danger = { ...board, grid: [[1], [0], [0], [0]] };
  expect(poseFor(danger, 0, null, [])).toBe('danger');
  expect(
    [0, 1, -1].map((result) => poseFor(danger, 0, result, [hit(0, 1, 1)])),
  ).toEqual(['win', 'loss', 'draw']);
});
