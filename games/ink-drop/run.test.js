import { expect, it } from 'vitest';
import { createRun } from './run';
import stages from './moves.json';
import { retry } from './challenge';
import { puzzleLink } from './share';

it('solves 16 distinct three-stage sets using moves available to the player', () => {
  const run = createRun(() => 0),
    unique = new Set();
  for (let round = 0; round < 16; round++) {
    for (let target = 1; target <= 3; target++) {
      const p = run.next();
      expect(p.lines).toBe(target);
      const token = new URL(puzzleLink(p, 'https://example.org')).hash.slice(8);
      unique.add(token);
      expect(token).toBe(stages[target - 1][round]);
      const b = retry(p);
      for (
        let spin = 0;
        spin < 4 &&
        JSON.stringify(b.shape) !== JSON.stringify(p.solution.shape);
        spin++
      )
        expect(b.turn()).toBe(true);
      while (b.x !== p.solution.x)
        expect(b.move(Math.sign(p.solution.x - b.x), 0)).toBe(true);
      b.hardDrop();
      expect(b.lock()).toBe(target);
      run.submit(true);
    }
    expect(run.finished).toBe(true);
    expect(run.clean).toBe(3);
  }
  expect(unique.size).toBe(48);
});
it('does not repeat a shared puzzle, skip failures or count hints and retries as first tries', () => {
  const r = createRun(() => 0);
  expect(r.next(stages[0][0])).not.toEqual(createRun(() => 0).next());
  r.submit(false);
  expect(r.next()).toBeNull();
  r.submit(true);
  r.next();
  r.hint();
  r.submit(true);
  r.next();
  r.submit(true);
  r.submit(true);
  expect(r.clean).toBe(1);
  r.next();
  expect(r.clean).toBe(0);
});
