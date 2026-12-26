import { describe, expect, it } from 'vitest';
import { VoteRound, cleanChannel, parseIrc, parseVote } from './chat';

describe('ring-sort chat voting', () => {
  it('parses common ways viewers type a move', () => {
    for (const s of ['2到5', '2 5', '2>5', '2->5', '25', '２到５', '!2 5', ' 2號到5號 ', '2-5', '2 to 5'])
      expect(parseVote(s, 8), s).toEqual({ from: 1, to: 4 });
    expect(parseVote('10到3', 10)).toEqual({ from: 9, to: 2 });
  });

  it('ignores normal chatter and impossible pegs', () => {
    for (const s of ['哈哈 2 5 啦', '2', '2到2', '2到9', '0 3', '777', '2024', '晚安', ''])
      expect(parseVote(s, 8), s).toBeNull();
  });

  it('counts one vote per viewer, starts timing on the first vote, and resets', () => {
    const r = new VoteRound(6);
    expect(r.tick(100)).toBeNull();
    r.cast('a', { from: 0, to: 1 });
    r.cast('b', { from: 2, to: 3 });
    r.cast('c', { from: 2, to: 3 });
    r.cast('a', { from: 2, to: 3 });
    expect(r.voters).toBe(3);
    expect(r.tick(5)).toBeNull();
    expect(r.tick(1.1)).toMatchObject({ from: 2, to: 3, votes: 3, leader: 'b' });
    expect(r.active).toBe(false);
  });

  it('reads IRC lines and channel names', () => {
    expect(parseIrc(':amy!amy@amy.tmi.twitch.tv PRIVMSG #ch :2到5')).toEqual({ user: 'amy', text: '2到5' });
    expect(parseIrc(':tmi.twitch.tv 001 justinfan1 :Welcome')).toBeNull();
    expect(cleanChannel('https://www.twitch.tv/Some_One?x=1')).toBe('some_one');
    expect(cleanChannel('不是頻道')).toBeNull();
  });
});
