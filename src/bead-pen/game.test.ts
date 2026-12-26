import { describe, it, expect } from 'vitest';
import { cell, columns, rows, names, textPages } from './art';
import { award, rounds, holdAt, beforeReveal, liveDeck } from './quiz';
import { PORTAL_GAMES } from '../portal/gamesCatalog';
describe('magnetic pen', () => {
  it('maps the board corners and rejects off-board touches', () => {
    expect([cell(-15, 9), cell(15, -9), cell(16, 0), cell(0, -10)]).toEqual([
      0,
      columns * rows - 1,
      -1,
      -1,
    ]);
  });
  it('gives five different answers, each among three distinct options', () => {
    for (let i = 0; i < 100; i++) {
      const game = rounds(names.length);
      expect(game).toHaveLength(5);
      expect(new Set(game.map((q) => q.answer)).size).toBe(5);
      for (const q of game) {
        expect(q.choices).toContain(q.answer);
        expect(new Set(q.choices).size).toBe(3);
        expect(q.choices.every((c) => names[c])).toBe(true);
      }
    }
  });
  it('rewards early guesses with bounded scores', () => {
    expect([-1, 0, 0.5, 1, 2].map(award)).toEqual([200, 200, 150, 100, 100]);
  });
  it('keeps actual localized copy in the launcher', () => {
    const game = PORTAL_GAMES.find((g) => g.id === 'bead-pen')!;
    expect(game.copy['zh-TW'].title).toBe('磁力排珠筆');
    expect(JSON.stringify(game.copy)).not.toMatch(/\?\?|�/);
  });
});
import { encodeDrawing, decodeDrawing } from './drawing';
it('round trips a full board in stroke order and rejects malformed links', () => {
  const ids = Array.from({ length: 589 }, (_, i) => 588 - i);
  expect(decodeDrawing(encodeDrawing(ids))).toEqual(ids);
  for (const data of ['', 'b', 'zz', '00ab00', '@!', '00'.repeat(590)])
    expect(decodeDrawing(data)).toBeUndefined();
});

describe('audience mode', () => {
  it('stops at the partial reveal until the host acts', () => {
    let time = 0;
    for (let i = 0; i < 1000; i++) time += beforeReveal(time, 1 / 30);
    expect(time).toBe(holdAt);
    expect(beforeReveal(time, 123)).toBe(0);
  });
  it('uses every shape once and avoids back-to-back repeats across decks', () => {
    let previous = -1;
    for (let i = 0; i < 100; i++) {
      const deck = liveDeck(names.length, previous);
      expect(deck[0].answer).not.toBe(previous);
      expect(new Set(deck.map((q) => q.answer)).size).toBe(names.length);
      previous = deck[deck.length - 1].answer;
    }
  });
  it('splits dense text while keeping short words together', () => {
    expect(textPages('新年快樂')).toEqual(['新年', '快樂']);
    expect(textPages('愛貓咪')).toEqual(['愛貓', '咪']);
    expect(textPages('LOVE')).toEqual(['LOVE']);
    expect(textPages('2027')).toEqual(['2027']);
  });
});
