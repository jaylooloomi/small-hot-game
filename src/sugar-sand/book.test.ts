import { describe, it, expect } from 'vitest';
import { Book, Practice, grade } from './book';

const names = ['心', '福', '吉'];
const image = 'data:image/webp;base64,AA==';
function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
  };
}
describe('personal stamp book', () => {
  it('keeps the better artwork across sessions and recommends missing characters first', () => {
    const store = memory();
    const book = new Book(names, store);
    book.record('心', 95, () => image);
    book.record('心', 70, () => 'worse');
    book.record('福', 83, () => image);
    const fresh = new Book(names, store);
    expect(fresh.entries.get('心')).toEqual({ score: 95, image });
    expect(fresh.mastered).toBe(1);
    expect(fresh.suggest('心')).toBe('吉');
    fresh.record('吉', 91, () => image);
    expect(fresh.suggest('心')).toBe('福');
    expect(grade(94)).toBe('佳作');
    expect(grade(95)).toBe('上品');
  });
  it('preserves score-only saves and ignores invalid records or external image sources', () => {
    const store = memory();
    store.setItem('sugar-sand:best:心', '90');
    store.setItem('sugar-sand:best:心:image', 'https://example.org/image');
    store.setItem('sugar-sand:best:福', '108');
    const book = new Book(names, store);
    expect(book.entries.size).toBe(1);
    expect(book.entries.get('心')?.image).toBeUndefined();
  });
  it('keeps local progress in memory without storage access', () => {
    const book = new Book(names, {
      getItem() {
        throw Error();
      },
      setItem() {
        throw Error();
      },
    });
    book.record('吉', 88, () => image);
    expect(book.persistent).toBe(false);
    expect(book.entries.get('吉')?.score).toBe(88);
  });
  it('replaces only a better attempt and keeps the other strokes intact', () => {
    const practice = new Practice();
    const first = [{ x: 3, y: 4, r: 2 }];
    practice.current = first;
    practice.finish(0, 76);
    for (const i of [1, 2, 3]) practice.finish(i, 100);
    expect(practice.score).toBe(94);
    expect(practice.weakest).toBe(0);
    practice.finish(0, 60);
    expect(practice.attempts[0].samples).toBe(first);
    expect(practice.score).toBe(94);
    expect(practice.finish(0, 100)).toEqual({ previous: 76, improved: true });
    expect(practice.score).toBe(100);
  });
});
