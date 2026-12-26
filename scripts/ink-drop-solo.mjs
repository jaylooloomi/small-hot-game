import {
  createPair,
  DURATION,
  STEP,
  tick,
  winner,
} from '../games/ink-drop/duel.js';
import { suggest } from '../games/ink-drop/board.js';
import assert from 'node:assert/strict';

// Two reproducible input policies, not estimates of human ability.
// The baseline chooses the lowest landing without rotation, using the nearest
// column to break ties. The guided policy presses only the next highlighted key.
function lowest(b) {
  let best = b.x,
    depth = -1;
  for (let x = 0; x <= b.grid[0].length - b.shape[0].length; x++) {
    const copy = Object.assign(Object.create(Object.getPrototypeOf(b)), b);
    while (copy.x !== x && copy.move(Math.sign(x - copy.x), 0)) {}
    if (copy.x !== x) continue;
    const y = copy.dropY();
    if (
      y > depth ||
      (y === depth && Math.abs(x - b.x) < Math.abs(best - b.x))
    ) {
      best = x;
      depth = y;
    }
  }
  return Math.sign(best - b.x) || null;
}
function trial(seed, guided) {
  const pair = createPair(1, seed);
  const b = pair[0];
  let first = 0,
    keys = 0;
  for (let time = STEP; time <= DURATION; time += STEP) {
    let drop = false;
    if ((time - STEP) % 300 === 0) {
      const dx = guided ? suggest(b).path[0]?.dx : lowest(b);
      if (dx == null) drop = true;
      else if (dx === 0) assert.ok(b.turn());
      else assert.ok(b.move(dx, 0));
      keys++;
    }
    tick(pair, DURATION - time, [drop, false], 3.4);
    if (!first && b.cleared) first = time;
    if (winner(pair, DURATION - time) !== null) break;
  }
  return { first, keys, lines: b.cleared, score: b.score, dead: b.dead };
}
for (const guided of [false, true]) {
  const runs = Array.from({ length: 100 }, (_, i) => trial(i + 37, guided));
  const clear = runs.filter((r) => r.first);
  const mean = (rows, k) => rows.reduce((a, r) => a + r[k], 0) / rows.length;
  console.log({
    guided,
    firstClears: clear.length,
    meanFirstMs: mean(clear, 'first'),
    meanLines: mean(runs, 'lines'),
    meanKeys: mean(runs, 'keys'),
    topOuts: runs.filter((r) => r.dead).length,
  });
}
