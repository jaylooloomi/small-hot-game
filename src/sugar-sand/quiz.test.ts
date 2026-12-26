import { it, expect } from 'vitest';
import { quiz, quizFrame, quizLink, readSeed } from './quiz';
it('replays the same six unique glyphs, options and stroke paths from a share link', () => {
  const href = quizLink('https://example.org/games/sugar-sand/?clean=1#x', 452);
  expect(href).toBe('https://example.org/games/sugar-sand/?quiz=452');
  const set = quiz(452);
  expect(quiz(readSeed(new URL(href).searchParams.get('quiz'))!)).toEqual(set);
  expect(new Set(set.map((q) => q.name)).size).toBe(6);
  for (const q of set) {
    expect(new Set(q.choices).size).toBe(6);
    expect(q.choices).toContain(q.name);
  }
  expect(quiz(451).map((q) => q.name)).not.toEqual(set.map((q) => q.name));
});
it('bounds seed parsing', () => {
  for (const s of [null, '', 'x', '-3', '3.9', '4294967296']) expect(readSeed(s)).toBeUndefined();
  expect(readSeed('0')).toBe(0);
});
it('keeps the same answer time for short and long characters and holds the results', () => {
  for (const length of [1200, 3600]) {
    expect(quizFrame(6, length, false)).toEqual({ cursor: length / 2, remaining: 6, sweep: 0 });
    expect(quizFrame(12, length, false).cursor).toBe(length);
    expect(quizFrame(16.5, length, false).sweep).toBe(1);
    expect(quizFrame(16.5, length, true).sweep).toBe(0);
    expect(quizFrame(20, length, true).sweep).toBe(1);
  }
});
