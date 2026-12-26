import { describe, expect, it } from 'vitest';
import { DEFAULT_NAMES, MAX_RACERS, MarbleRace, RACE_COLORS, RaceEvent, cleanNames, fillNames } from './race';
import { MarbleSimulation } from './simulation';
import { STRINGS } from './strings';
import { channelId, parseChatLine, parseCommand } from './twitch';

function play(seed: number, count: number, laps: number, onTick?: (r: MarbleRace) => void) {
  const sim = new MarbleSimulation(seed);
  sim.randomness = 0.6;
  const race = new MarbleRace(sim, DEFAULT_NAMES.slice(0, count), laps);
  const events: RaceEvent[] = [];
  for (let t = 0; t < 600 && race.phase !== 'done'; t += 0.05) {
    sim.advance(0.05);
    sim.drainEvents();
    events.push(...race.update());
    onTick?.(race);
  }
  return { sim, race, events };
}

describe('marble race', () => {
  it.each([[1, 2, 1], [2, 8, 2], [3, MAX_RACERS, 3]])('finishes with a valid podium (seed %i, %i racers, %i laps)', (seed, n, laps) => {
    const { race, events } = play(seed, n, laps);
    expect(race.phase).toBe('done');
    const finishes = events.filter((e) => e.type === 'finish');
    expect(finishes).toHaveLength(Math.min(3, n));
    expect(race.order.slice(0, finishes.length)).toEqual(finishes.map((e) => e.racer));
    expect(new Set(race.order).size).toBe(n);
    expect(events[0].type).toBe('go');
    expect(events.at(-1)?.type).toBe('done');
  });

  it('does not let one starting slot dominate', () => {
    const wins = new Map<string, number>();
    for (let seed = 1; seed <= 40; seed++) {
      const w = play(seed, 8, 1).race.order[0].name;
      wins.set(w, (wins.get(w) ?? 0) + 1);
    }
    expect(wins.size).toBeGreaterThanOrEqual(5);
    expect(Math.max(...wins.values())).toBeLessThan(16);
  }, 30_000);

  it('gives each racer exactly one boost, applied once the marble touches wood', () => {
    let used = 0;
    const { events } = play(4, 4, 1, (r) => {
      if (r.boost(r.racers[0])) used += 1;
    });
    expect(used).toBe(1);
    expect(events.filter((e) => e.type === 'boost')).toHaveLength(1);
  });

  it('has a colour and a default name for every slot', () => {
    expect(new Set(RACE_COLORS).size).toBe(MAX_RACERS);
    expect(new Set(DEFAULT_NAMES).size).toBe(MAX_RACERS);
  });
});

describe('names and chat', () => {
  it('gives every language 12 usable default names and no leftover Chinese in English', () => {
    for (const s of Object.values(STRINGS)) expect(cleanNames(s.names)).toEqual(s.names);
    const en = Object.values(STRINGS.en).map((v) => (typeof v === 'function' ? (v as (...a: unknown[]) => string)('A', 2) : String(v)));
    expect(en.join()).not.toMatch(/[一-龥ぁ-ヶ가-힣]/);
  });

  it('cleans, dedupes and caps names', () => {
    expect(cleanNames([' 小美 ', '小美', '', '\u202e壞人\u0000', 'a'.repeat(40)])).toEqual(['小美', '壞人', 'a'.repeat(12)]);
    expect(cleanNames(Array.from({ length: 50 }, (_, i) => `n${i}`))).toHaveLength(MAX_RACERS);
    expect(fillNames(['珍珠'], 4)).toEqual(['珍珠', '貢丸', '芋圓', '湯圓']);
  });

  it('parses Twitch lines and commands', () => {
    expect(parseChatLine('@badge-info=;display-name=小美;mod=0 :mei!mei@mei.tmi.twitch.tv PRIVMSG #chan :!join now')).toEqual({ user: '小美', text: '!join now' });
    expect(parseChatLine(':bob!bob@bob.tmi.twitch.tv PRIVMSG #chan :hi :)')).toEqual({ user: 'bob', text: 'hi :)' });
    expect(parseChatLine('PING :tmi.twitch.tv')).toBeNull();
    expect(parseCommand('！推')).toBe('boost');
    expect(parseCommand('!JOIN')).toBe('join');
    expect(parseCommand('join us')).toBeNull();
    expect(channelId('https://www.twitch.tv/Some_One?x=1')).toBe('some_one');
    expect(channelId('bad name\r\nQUIT')).toBe('');
  });
});
