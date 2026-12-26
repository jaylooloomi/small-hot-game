import { writeFileSync } from 'node:fs';
import {
  createPair,
  tick,
  winner,
  STEP,
  DURATION,
} from '../games/ink-drop/duel.js';
import { Board, shapeFor } from '../games/ink-drop/board.js';
import { puzzleLink, parsePuzzle } from '../games/ink-drop/share.js';

// Freeze real CPU moves so opening a puzzle never simulates a match on the phone.
const stages = [[], [], []];
const count = 16;
for (
  let seed = 1;
  seed <= 300 && stages.some((s) => s.length < count);
  seed++
) {
  const boards = createPair(0, seed);
  const snapshots = boards.map((b) => structuredClone(b.grid));
  for (let left = DURATION - STEP; left >= 0; left -= STEP) {
    const events = tick(boards, left, [false, false]);
    events?.forEach((e, side) => {
      if (!e) return;
      const grid = snapshots[side];
      snapshots[side] = structuredClone(boards[side].grid);
      const stage = stages[e.lines - 1];
      if (!stage || stage.length >= count || grid[5].some(Boolean)) return;
      const { lines, pieceId, x, y, shape } = e;
      const rotated =
        JSON.stringify(shape) !== JSON.stringify(shapeFor(pieceId));
      if ((lines === 1 && rotated) || (lines > 1 && !rotated)) return;
      const board = new Board(false, [pieceId, 0, 1], () => 0);
      board.grid = structuredClone(grid);
      board.hardDrop();
      if (board.lock() >= lines) return;
      const token = new URL(
        puzzleLink(
          { grid, lines, pieceId, solution: { x, y, shape } },
          'https://example.org',
        ),
      ).hash.slice(8);
      if (stage.includes(token) || !parsePuzzle('#move=1.' + token)) return;
      stage.push(token);
    });
    if (winner(boards, left) !== null) break;
  }
}
if (stages.some((s) => s.length < count)) throw Error('Not enough moves');
writeFileSync(
  new URL('../games/ink-drop/moves.json', import.meta.url),
  '[\n' +
    stages
      .map(
        (s) =>
          '  [\n' +
          s.map((t) => '    ' + JSON.stringify(t)).join(',\n') +
          '\n  ]',
      )
      .join(',\n') +
    '\n]\n',
);
