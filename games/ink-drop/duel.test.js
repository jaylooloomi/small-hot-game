import { it, expect } from 'vitest';
import { Board, H } from './board';
import { createPair, resolveLocks, tick, winner } from './duel';
import { Highlights, sampleReplay } from './replay';
function doubleClear() {
  const b = new Board(false, [1, 1, 1]);
  b.grid.slice(-2).forEach((row) => row.fill(1, 2));
  b.x = 0;
  b.hardDrop();
  return b;
}
it('defers both simultaneous attacks until the next lock', () => {
  const pair = [doubleClear(), doubleClear()];
  resolveLocks(pair, [true, true]);
  for (const b of pair) {
    expect([b.pending, b.sent, b.blocked, b.score]).toEqual([1, 1, 0, 405]);
    b.hardDrop();
  }
  resolveLocks(pair, [true, true]);
  for (const b of pair)
    expect(b.grid[H - 1].filter((v) => v === 8)).toHaveLength(8);
});
it('calls simultaneous top-outs a draw, including two hard drops at the buzzer', () => {
  const pair = createPair(2, 456);
  for (const b of pair) {
    b.grid[0][0] = 8;
    b.pending = 1;
  }
  expect(winner(pair, 20)).toBeNull();
  tick(pair, 0, [true, true]);
  expect(pair.every((b) => b.dead)).toBe(true);
  expect(winner(pair, 0)).toBe(-1);
  expect(winner(pair, 20)).toBe(-1);
});
it('plays back actual rows, moves, score reversal and incoming garbage without mutating play', () => {
  const h = new Highlights(),
    pair = [doubleClear(), new Board(false, [1, 1])];
  pair[1].score = 100;
  h.record(pair, 60000, null);
  pair[1].move(1, 0);
  h.record(pair, 59600, null);
  h.record(pair, 58400, resolveLocks(pair, [true, false]));
  h.record(pair, 58000, tick(pair, 58000, [false, true]));
  const clip = h.clip(0);
  expect(clip.title).toBe('反超');
  const before = sampleReplay(clip, 0),
    after = sampleReplay(clip, clip.duration);
  expect(before.boards[0].grid[H - 1][5]).toBe(1);
  expect(before.boards[1].x + 1).toBe(sampleReplay(clip, 800).boards[1].x);
  expect(after.boards[0].score).toBe(405);
  const rows = structuredClone(pair[1].grid);
  pair[1].grid[H - 1].fill(0);
  expect(after.boards[1].grid).toEqual(rows);
  expect(before.impacts).toEqual([]);
  const hit = sampleReplay(clip, 2250);
  expect(hit.impacts).toMatchObject([
    { side: 0, age: 20, event: { rows: [H - 2, H - 1], sent: 1 } },
  ]);
  expect(after.impacts.some((p) => p.side === 0)).toBe(false);
  expect(before.impact).toBe(false);
  expect(after.impact).toBe(true);
  expect(sampleReplay(clip, 0)).toEqual(before);
});
it('does not invent a highlight in a round with no clears', () => {
  const h = new Highlights();
  h.record(createPair(2, 42), 60000, null);
  expect(h.clip(0)).toBeNull();
});
import { starter, retry } from './challenge';
it('solves the introductory puzzle and resets it without changing the source', () => {
  const puzzle = starter();
  const board = retry(puzzle);
  expect(board.turn()).toBe(true);
  for (let i = 0; i < 3; i++) expect(board.move(1, 0)).toBe(true);
  board.hardDrop();
  expect(board.lock()).toBe(3);
  expect(board.grid.flat().some(Boolean)).toBe(false);
  expect(retry(puzzle).grid.flat().filter(Boolean).length).toBe(24);
});
it('restores a recorded board, active piece and original legal solution for a viewer', () => {
  const h = new Highlights(),
    pair = [doubleClear(), new Board(false, [1, 1])];
  h.record(pair, 60000, null);
  h.record(pair, 59000, resolveLocks(pair, [true, false]));
  const { puzzle } = h.clip(0);
  const b = retry(puzzle);
  expect(b.shape).toEqual(puzzle.solution.shape);
  while (b.x > puzzle.solution.x) expect(b.move(-1, 0)).toBe(true);
  b.hardDrop();
  expect(b.y).toBe(puzzle.solution.y);
  expect(b.lock()).toBe(puzzle.lines);
  expect(pair[1].pending).toBe(1);
});

it('records independent hard-drop distances before a simultaneous garbage rise', () => {
  const pair = createPair(2, 67);
  pair[0].move(0, 1);
  pair[0].pending = 2;
  const travel = pair.map((b) => b.dropY() - b.y);
  const events = tick(pair, 50000, [true, true]);
  expect(events.map((e) => e.travel)).toEqual(travel);
  expect(events.map((e) => e.rise)).toEqual([2, 0]);
  expect(events[0].travel).toBe(events[1].travel - 1);
  for (const [i, e] of events.entries()) {
    e.shape.forEach((row, j) =>
      row.forEach((v, k) => {
        if (v) expect(pair[i].grid[e.y + j - e.rise][e.x + k]).toBe(v);
      }),
    );
  }
});
it('records no trail on grounded drops or natural locks', () => {
  const pair = [doubleClear(), doubleClear()];
  pair[0].pending = 1;
  pair[1].grounded = 360;
  const events = tick(pair, 50000, [true, false]);
  expect(events.map((e) => [e.travel, e.rise])).toEqual([
    [0, 0],
    [0, 0],
  ]);
});
