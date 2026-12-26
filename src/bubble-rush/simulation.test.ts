import { describe, expect, it } from 'vitest';
import { BUBBLE_COUNT, LevelGenerator, countPresses, signature } from './levels';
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
      expect(s.timeMs / countPresses(s)).toBeGreaterThan(360);
      kinds.add(s.kind);
      prev = s;
    }
    expect(kinds.size).toBe(7);
  });
});

describe('bubble-rush shells', () => {
  it('starts with the machine from the video, then never repeats shape or palette back to back', () => {
    expect(designShell(5, 0, true)).toMatchObject({ shape: 'pad', silicone: 0x7cc62f });
    for (let seed = 1; seed < 20; seed++) {
      for (let i = 1; i < 60; i++) {
        const a = designShell(seed, i - 1, false);
        const b = designShell(seed, i, false);
        expect(a.shape).not.toBe(b.shape);
        expect(a.body).not.toBe(b.body);
        expect(a.mood).not.toBe(b.mood);
      }
    }
  });

  it('keeps LED, silicone and trap colours clearly apart', () => {
    for (let i = 0; i < 40; i++) {
      const s = designShell(3, i, false);
      for (const roll of [0, 0.3, 0.6, 0.999]) {
        const led = ledFor(s.silicone, roll, false);
        expect(hueDistance(led.hue, hueOf(s.silicone))).toBeGreaterThanOrEqual(50);
        expect(hueDistance(led.hue, trapLedFor(led).hue)).toBeGreaterThanOrEqual(45);
      }
    }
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
