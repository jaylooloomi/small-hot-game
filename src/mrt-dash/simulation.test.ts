import { describe, expect, it } from 'vitest';
import {
  CORRIDOR_HALF_W,
  LOSE_LINE_Z,
  MrtDashSimulation,
  formatCommuteClock,
  formatStopwatch,
  getCommuterRank,
} from './simulation';
import { MrtInputState } from './types';

const IDLE: MrtInputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  dragDx: 0,
  dragDz: 0,
};

function makeDeterministicRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('MrtDashSimulation (1:1 neochi-hitsuji crowd-shove mechanics)', () => {
  it('starts in title showcase mode and transitions cleanly into playing', () => {
    const sim = new MrtDashSimulation(makeDeterministicRng());
    expect(sim.status).toBe('title');
    expect(sim.crowds.length).toBeGreaterThan(0);

    sim.start();
    expect(sim.status).toBe('playing');
    expect(sim.elapsed).toBe(0);
    expect(sim.dodgedCount).toBe(0);
    expect(sim.player.facingAngle).toBeCloseTo(Math.PI, 4);
  });

  it('physically shoves player backward on commuter collision and records culprit', () => {
    const sim = new MrtDashSimulation(makeDeterministicRng());
    sim.start();
    sim.crowds = [];

    // Place a giant luggage traveler directly in front of the player
    sim.player.x = 0;
    sim.player.z = 1.0;
    sim.spawnEntity('luggage', 0, 0.25, 1.0);

    const zBefore = sim.player.z;
    const events = sim.update(0.05, IDLE);
    expect(events.some((e) => e.type === 'bump' && e.kind === 'luggage')).toBe(true);
    expect(sim.player.z).toBeGreaterThan(zBefore);
    expect(sim.culpritKind).toBe('luggage');
  });

  it('allows player to recover upstream by holding Up and dodge laterally within rails', () => {
    const sim = new MrtDashSimulation(makeDeterministicRng());
    sim.start();
    sim.crowds = [];
    sim.player.x = 0;
    sim.player.z = 3.2;

    for (let i = 0; i < 20; i++) {
      sim.update(0.05, { ...IDLE, up: true, left: true });
    }
    expect(sim.player.z).toBeLessThan(2.0);
    expect(sim.player.x).toBeLessThan(-1.0);
    expect(Math.abs(sim.player.x)).toBeLessThanOrEqual(CORRIDOR_HALF_W);
  });

  it('triggers game over when pushed past the bottom yellow line', () => {
    const sim = new MrtDashSimulation(makeDeterministicRng());
    sim.start();
    sim.crowds = [];
    sim.player.x = 0;
    sim.player.z = LOSE_LINE_Z - 0.1;
    sim.spawnEntity('phone_dasher', 0, LOSE_LINE_Z - 0.55, 1.2);

    let gameOver = false;
    for (let i = 0; i < 15; i++) {
      const evs = sim.update(0.05, IDLE);
      if (evs.some((e) => e.type === 'gameover')) {
        gameOver = true;
        break;
      }
    }
    expect(gameOver).toBe(true);
    expect(sim.status).toBe('over');
    expect(sim.player.falling).toBe(true);
    expect(sim.culpritKind).toBe('phone_dasher');
  });

  it('counts dodged commuters and escalates commuter ranks accurately', () => {
    const sim = new MrtDashSimulation(makeDeterministicRng());
    sim.start();
    sim.crowds = [];
    sim.player.x = -2.2;
    sim.player.z = 1.0;
    sim.spawnEntity('commuter', 2.0, 0.5, 1.2);

    for (let i = 0; i < 30; i++) {
      sim.update(0.05, { ...IDLE, up: true });
    }
    expect(sim.dodgedCount).toBeGreaterThanOrEqual(1);

    const r0 = getCommuterRank(5);
    expect(r0.rank.title).toBe('佛系目送車尾型');
    expect(r0.nextRank?.title).toBe('黃線邊緣求生型');

    const rMax = getCommuterRank(95);
    expect(rMax.rank.title).toBe('傳說級滑門王者');
    expect(rMax.nextRank).toBeNull();
    expect(formatCommuteClock(13.6)).toBe('上午 08:13');
    expect(formatStopwatch(73)).toBe('1:13');
  });

  it('punches blocking commuters flying off the platform and stuns heavy luggage on first hit', () => {
    const sim = new MrtDashSimulation(makeDeterministicRng());
    sim.start();
    sim.crowds = [];
    sim.player.x = 0;
    sim.player.z = 1.0;

    const c1 = sim.spawnEntity('commuter', -0.4, -0.2, 1.0);
    const lug = sim.spawnEntity('luggage', 0.6, -0.5, 1.0);

    const evs = sim.triggerPunch();
    expect(evs.some((e) => e.type === 'punch_hit' && e.hitCount === 2 && e.koCount === 1)).toBe(true);
    expect(c1.punched).toBe(true);
    expect(c1.falling).toBe(true);
    expect(sim.punchedCount).toBe(1);
    // Heavy luggage takes 2 punches: knocked back & stunned on hit #1
    expect(lug.falling).toBe(false);
    expect(lug.stunTimer).toBeGreaterThan(0);
    // Multi-hit reduces cooldown below normal!
    expect(sim.player.punchCooldown).toBeGreaterThan(0);
    expect(sim.player.punchCooldown).toBeLessThan(1.2);
    // Cannot punch again while on cooldown
    expect(sim.triggerPunch()).toEqual([]);

    // Wait out cooldown and finish off the luggage traveler with punch #2!
    for (let i = 0; i < 25; i++) sim.update(0.05, IDLE);
    lug.x = sim.player.x;
    lug.z = sim.player.z - 1.0;
    const evs2 = sim.triggerPunch();
    expect(evs2.some((e) => e.type === 'punch_hit' && e.koCount === 1)).toBe(true);
    expect(lug.punched).toBe(true);
    expect(sim.punchedCount).toBe(2);
  });
});
