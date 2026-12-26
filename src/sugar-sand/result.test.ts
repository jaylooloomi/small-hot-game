import { describe, it, expect } from 'vitest';
import { GuessRun } from './result';

describe('guessing', () => {
  it('rewards early answers and clears the streak when time runs out', () => {
    const run = new GuessRun();
    expect(run.submit(true, 0.2)).toBe(80);
    expect(run.submit(true, 0.75)).toBe(25);
    expect(run.total).toBe(105);
    expect(run.streak).toBe(2);
    expect(run.submit(false, 1)).toBe(0);
    expect(run.total).toBe(0);
    expect(run.streak).toBe(0);
  });
});
