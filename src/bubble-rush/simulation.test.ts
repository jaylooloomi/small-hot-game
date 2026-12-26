import { describe, expect, it } from 'vitest';
import { BUBBLE_COUNT, LevelGenerator, countPresses, signature } from './levels';
import { dailyKey, dailySeed, duelUrl, parseDuel } from './challenge';
import { BOTS, playRun } from './playtest';
import { Tester } from './tester';
import { designLook, freshSeed, lookKey } from './houses';
import { designShell, hueDistance, hueOf, ledFor, trapLedFor } from './shells';
import { BubbleSimulation, SimEvent } from './simulation';

const STEP = 1000 / 60;

function runUntil(sim: BubbleSimulation, stop: () => boolean, maxSteps = 100_000): SimEvent[] {
  const log: SimEvent[] = [];
  for (let i = 0; i < maxSteps && !stop(); i++) {
    sim.update(STEP);
    log.push(...sim.drain());
  }
  expect(stop()).toBe(true);
  return log;
}

describe('bubble-rush level generator', () => {
  it('is reproducible per seed and different across seeds', () => {
    const roll = (seed: number) => {
      const g = new LevelGenerator(seed);
      return Array.from({ length: 30 }, (_, i) => signature(g.next(i + 1)));
    };
    expect(roll(42)).toEqual(roll(42));
    expect(roll(42)).not.toEqual(roll(43));
  });

  it('never repeats the previous level and always stays solvable over 1000 levels', () => {
    const g = new LevelGenerator(7);
    const kinds = new Set<string>();
    let prev = g.next(1);
    for (let lv = 2; lv <= 1000; lv++) {
      const s = g.next(lv);
      expect(signature(s)).not.toBe(signature(prev));
      expect(s.kind).not.toBe(prev.kind);
      for (const w of s.waves) {
        expect(w.need).toHaveLength(BUBBLE_COUNT);
        expect(w.need.some((n) => n > 0)).toBe(true);
        w.trap.forEach((t, i) => expect(t && w.need[i] > 0).toBe(false));
      }
      expect(s.timeMs / countPresses(s)).toBeGreaterThan(95);
      kinds.add(s.kind);
      prev = s;
    }
    expect(kinds.size).toBe(7);
  });
});

describe('bubble-rush shells', () => {
  it('never repeats shape or palette back to back', () => {
    for (let seed = 1; seed < 20; seed++) {
      for (let i = 1; i < 60; i++) {
        const a = designShell(seed, i - 1);
        const b = designShell(seed, i);
        expect(a.shape).not.toBe(b.shape);
        expect(a.body).not.toBe(b.body);
        expect(a.mood).not.toBe(b.mood);
      }
    }
  });

  it('keeps LED, silicone and trap colours clearly apart', () => {
    for (let i = 0; i < 40; i++) {
      const s = designShell(3, i);
      for (const roll of [0, 0.3, 0.6, 0.999]) {
        const led = ledFor(s.silicone, roll, false);
        expect(hueDistance(led.hue, hueOf(s.silicone))).toBeGreaterThanOrEqual(50);
        expect(hueDistance(led.hue, trapLedFor(led).hue)).toBeGreaterThanOrEqual(45);
      }
    }
  });
});

describe('bubble-rush houses', () => {
  it('gives every entry a new house, machine shape and machine colour', () => {
    let n = 1;
    let last = '';
    const houses = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const key = lookKey(freshSeed(() => n++, last));
      key.split('|').forEach((part, k) => expect(part).not.toBe(last.split('|')[k]));
      houses.add(key.split('|')[0]);
      last = key;
    }
    expect(houses.size).toBe(8);
  });

  it('moves house every nine levels and includes multi-coloured machines', () => {
    const looks = Array.from({ length: 60 }, (_, i) => designLook(4, i));
    for (let i = 3; i < 60; i++) {
      if (i % 3 === 0) expect(looks[i].house.id).not.toBe(looks[i - 1].house.id);
      else expect(looks[i].house).toEqual(looks[i - 1].house);
    }
    const multi = looks.filter((l) => l.shell.multi);
    expect(multi.length).toBe(30);
    expect(multi.some((l) => new Set(l.shell.bubbles).size === 10)).toBe(true);
  });
});

describe('bubble-rush simulation', () => {
  it('auto mode loops through 300 levels without ever failing', () => {
    const sim = new BubbleSimulation();
    sim.start('auto', 99);
    const log = runUntil(sim, () => sim.level > 300, 2_000_000);
    expect(log.some((e) => e.type === 'timeout' || e.type === 'miss' || e.type === 'trap')).toBe(false);
  });

  it('challenge ends after three timeouts and can restart cleanly', () => {
    const sim = new BubbleSimulation();
    sim.start('challenge', 1);
    const log = runUntil(sim, () => sim.phase === 'over');
    expect(log.filter((e) => e.type === 'timeout')).toHaveLength(3);
    sim.start('challenge', 2);
    expect(sim).toMatchObject({ level: 1, lives: 3, score: 0, phase: 'intro' });
  });

  it('zen mode never times out', () => {
    const sim = new BubbleSimulation();
    sim.start('zen', 1);
    for (let i = 0; i < 60 * 120; i++) sim.update(STEP);
    expect(sim.phase).toBe('play');
  });

  it('wrong presses break the combo and cost time; right ones score', () => {
    const sim = new BubbleSimulation();
    sim.start('challenge', 3);
    runUntil(sim, () => sim.phase === 'play');
    const good = sim.need.findIndex((n) => n > 0);
    const bad = sim.need.findIndex((n) => n === 0);
    sim.press(good);
    expect(sim).toMatchObject({ combo: 1, score: 10 });
    const before = sim.timeLeft;
    sim.press(bad);
    expect(sim.combo).toBe(0);
    expect(sim.timeLeft).toBe(before - 400);
  });

  it('hides lights while answering a memory level and reveals them after a mistake', () => {
    const sim = new BubbleSimulation();
    sim.start('auto', 11);
    runUntil(sim, () => sim.spec.kind === 'memory' && sim.phase === 'show', 200_000);
    const target = sim.need.findIndex((n) => n > 0);
    expect(sim.isLit(target)).toBe(true);
    runUntil(sim, () => sim.phase === 'play');
    expect(sim.isLit(target)).toBe(false);
    sim.press(sim.need.findIndex((n) => n === 0));
    expect(sim.isLit(target)).toBe(true);
  });
});

describe('bubble-rush balance (simulated players)', () => {
  // 目標：新手一分鐘左右就有完整一局，高手也會在幾分鐘內被逼到極限
  const median = (bot: (typeof BOTS)[number]) => {
    const secs = Array.from({ length: 60 }, (_, i) => playRun(i + 1, bot).seconds).sort((a, b) => a - b);
    return secs[30];
  };
  it('keeps every skill level inside a stream-friendly run length', () => {
    const [novice, average, expert] = BOTS.map(median);
    expect(novice).toBeGreaterThan(45);
    expect(novice).toBeLessThan(average);
    expect(average).toBeLessThan(expert);
    expect(expert).toBeLessThan(240);
  });
  it('rewards last-moment clears', () => {
    const sim = new BubbleSimulation();
    sim.start('challenge', 5);
    runUntil(sim, () => sim.phase === 'play');
    sim.timeLeft = sim.spec.timeMs * 0.05;
    sim.need.forEach((n, i) => n && sim.press(i));
    expect(sim.drain().find((e) => e.type === 'clear')).toMatchObject({ clutch: true });
  });
});

describe('bubble-rush shared challenges', () => {
  it('uses the Taiwan date and one seed per day', () => {
    expect(dailyKey(new Date('2026-12-26T16:30:00Z'))).toBe('2026-12-27');
    expect(dailySeed('2026-12-27')).toBe(dailySeed('2026-12-27'));
    expect(dailySeed('2026-12-27')).not.toBe(dailySeed('2026-12-28'));
  });
  it('round-trips a duel link and ignores broken ones', () => {
    const url = duelUrl('https://example.com/games/bubble-rush/?debug=1#x', { seed: 4294967295, level: 17 });
    expect(parseDuel(new URL(url).search)).toEqual({ seed: 4294967295, level: 17 });
    for (const bad of ['', '?duel=5', '?duel=abc&beat=3', '?duel=0&beat=3', '?duel=5&beat=1.5', '?duel=5&beat=99999']) expect(parseDuel(bad)).toBeNull();
  });
});

describe('bubble-rush human playtest log', () => {
  it('records first press, misses and how fast the player retries', () => {
    const t = new Tester();
    t.begin(1000);
    t.pop(3500);
    t.pop(9000);
    t.miss('trap');
    t.end(61000, { level: 7, score: 900, clutches: 1, lostTo: 'trap' });
    t.begin(64000);
    t.end(70000, { level: 1, score: 0, clutches: 0, lostTo: 'classic' });
    expect(t.runs[0]).toMatchObject({ firstPop: 2.5, seconds: 60, misses: { trap: 1 }, retryAfter: null, lostTo: 'trap' });
    expect(t.runs[1]).toMatchObject({ firstPop: null, retryAfter: 3, quit: false });
    t.begin(71000);
    t.end(75000, { level: 2, score: 50, clutches: 0, lostTo: null }, true);
    t.end(76000, { level: 2, score: 50, clutches: 0, lostTo: null }, true);
    expect(t.runs).toHaveLength(3);
    expect(t.runs[2]).toMatchObject({ quit: true, seconds: 4 });
  });
});
