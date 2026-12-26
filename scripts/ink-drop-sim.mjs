import { Highlights, sampleReplay } from '../games/ink-drop/replay.js';
import { retry } from '../games/ink-drop/challenge.js';
import { fits, rotate } from '../games/ink-drop/board.js';
import {
  createPair,
  STEP,
  DURATION,
  tick,
  winner,
} from '../games/ink-drop/duel.js';
import assert from 'node:assert/strict';
const count = Number(process.argv[2] ?? 100);
if (!Number.isSafeInteger(count) || count <= 0)
  throw Error('Expected positive number of pairs');
let attacks = 0,
  counters = 0,
  turns = 0,
  ko = 0,
  short = 0,
  time = 0,
  simultaneous = 0;
const wins = [0, 0, 0];
let puzzles = 0,
  comebacks = 0;
function checkPuzzle(puzzle, seed) {
  const b = retry(puzzle);
  const queue = [{ x: b.x, shape: b.shape, steps: [] }],
    seen = new Set();
  for (const { x, shape, steps } of queue) {
    const key = JSON.stringify([x, shape]);
    if (seen.has(key) || !fits(b.grid, shape, x, 0)) continue;
    seen.add(key);
    if (
      x === puzzle.solution.x &&
      JSON.stringify(shape) === JSON.stringify(puzzle.solution.shape)
    ) {
      for (const dx of steps) assert.ok(dx ? b.move(dx, 0) : b.turn());
      b.hardDrop();
      assert.equal(b.y, puzzle.solution.y, 'wrong landing seed ' + seed);
      assert.equal(b.lock(), puzzle.lines, 'wrong clear seed ' + seed);
      return;
    }
    for (const dx of [-1, 0, 1])
      queue.push({
        x: x + dx,
        shape: dx ? shape : rotate(shape),
        steps: [...steps, dx],
      });
  }
  assert.fail('unreachable puzzle seed ' + seed);
}

for (let r = 0; r < count; r++) {
  const seed = 37 + r;
  const boards = createPair(0, seed),
    mirror = createPair(0, seed, true);
  const history = new Highlights();
  history.record(boards, DURATION, null);
  let leader = 0;
  for (let left = DURATION - STEP; left >= 0; left -= STEP) {
    const events = tick(boards, left, []),
      reverse = tick(mirror, left, []);
    history.record(boards, left, events);
    if (events || reverse) {
      assert.deepEqual(
        events,
        reverse?.reverse(),
        'different lock events at seed ' + seed + ' / ' + left,
      );
      if (events.every(Boolean)) simultaneous++;
      events.forEach((e) => {
        if (e?.sent) attacks++;
        if (e?.blocked) counters++;
      });
      const d = boards[0].score - boards[1].score;
      if (Math.abs(d) >= 100) {
        if (leader * d < 0) turns++;
        leader = Math.sign(d);
      }
      boards.forEach((b, i) =>
        assert.deepEqual(
          b.grid,
          mirror[1 - i].grid,
          'grid mismatch seed ' + seed,
        ),
      );
    }
    const result = winner(boards, left);
    if (result === null) continue;
    assert.equal(winner(mirror, left), result < 0 ? -1 : 1 - result);
    const clip = history.clip(result);
    if (clip) {
      puzzles++;
      const replay = sampleReplay(clip, (clip.from - clip.left) / 0.72 + 0.01);
      assert.equal(replay.impact, true);
      checkPuzzle(clip.puzzle, seed);
      if (clip.weight >= 10000) comebacks++;
    }
    wins[result + 1]++;
    if (boards.some((b) => b.dead)) ko++;
    time += DURATION - left;
    if (DURATION - left < 20000) short++;
    break;
  }
}
console.log({
  count,
  puzzles,
  comebacks,
  attacks,
  counters,
  turns,
  ko,
  simultaneous,
  wins,
  short,
  meanSeconds: time / 1000 / count,
});
