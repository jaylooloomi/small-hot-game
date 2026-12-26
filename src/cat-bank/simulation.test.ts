import { describe, expect, it } from 'vitest';
import { SeededRng } from '../engine/prng';
import { buildCycle, CoinRest, createPlan, JAM_Z, neutralPose, Pose } from './choreography';
import { COIN_H, COIN_R, DECK_Y, DOOR_X, SLOT_W, SLOT_Z } from './layout';
import { CatBankSimulation } from './simulation';

const DT = 1 / 60;
const rest = (x: number): CoinRest => ({ x, y: 0.025, z: 2.4, rx: 0, ry: 0, rz: 0, kind: 'silver' });
const make = (seed: number, coins: 1 | 2) => {
  const rng = new SeededRng(seed);
  return buildCycle(rng, createPlan(rng, coins), coins === 1 ? [rest(1)] : [rest(1), rest(1.2)]);
};

describe('CatBankSimulation', () => {
  it('loops forever unattended: 30 simulated minutes without stalling', () => {
    const sim = new CatBankSimulation(7);
    let sinceCycle = 0;
    let last = 0;
    let longest = 0;
    for (let i = 0; i < 30 * 60 * 60; i++) {
      sim.step(DT);
      sinceCycle = sim.stats.cycles === last ? sinceCycle + DT : 0;
      last = sim.stats.cycles;
      longest = Math.max(longest, sinceCycle);
    }
    expect(longest).toBeLessThan(25);
    expect(sim.stats.cycles).toBeGreaterThan(150);
    expect(sim.stats.jams / sim.stats.cycles).toBeGreaterThan(0.3);
    expect(sim.stats.jams / sim.stats.cycles).toBeLessThan(0.37);
  });

  it('eats exactly every coin it is given', () => {
    const sim = new CatBankSimulation(11);
    while (sim.stats.cycles < 60) sim.step(DT);
    expect(sim.stats.eaten).toBe(sim.stats.cycles + sim.stats.jams);
  });

  it('replays identically for the same seed and differs for another', () => {
    const run = (seed: number): string => {
      const sim = new CatBankSimulation(seed);
      const log: string[] = [];
      for (let i = 0; i < 3000; i++) {
        sim.step(DT);
        if (i % 50 === 0) log.push(JSON.stringify([sim.pose(), sim.coins()]));
      }
      return log.join();
    };
    expect(run(5)).toBe(run(5));
    expect(run(5)).not.toBe(run(6));
  });

  it('coins never pass through each other or the pile, and nothing in the pile floats', () => {
    const bad: string[] = [];
    const flatHit = (a: { x: number; y: number; z: number }, b: typeof a): boolean =>
      Math.hypot(a.x - b.x, a.z - b.z) < COIN_R * 2 - 0.03 && Math.abs(a.y - b.y) < COIN_H * 0.6;
    for (let seed = 1; seed <= 20; seed++) {
      const sim = new CatBankSimulation(seed);
      for (let i = 0; i < 60 * 120; i++) {
        sim.step(DT);
        const held = sim.coins().map((c) => c.pose);
        const at = `seed ${seed} frame ${i}`;
        if (held.length === 2 && held.every((c) => c.y > DECK_Y - 0.05) && flatHit(held[0], held[1])) bad.push(`pair ${at}`);
        for (const c of held) if (sim.pile.some((q) => flatHit(c, q))) bad.push(`pile ${at}`);
        for (const q of sim.pile) {
          const supported = sim.pile.some(
            (r) => Math.abs(q.y - r.y - COIN_H) < 1e-6 && Math.hypot(q.x - r.x, q.z - r.z) < COIN_R * 2
          );
          if (q.y > COIN_H * 0.6 && !supported) bad.push(`floating ${at}`);
        }
      }
    }
    expect(bad.slice(0, 3)).toEqual([]);
  });

  it('manual mode waits for the player when idle and when jammed', () => {
    const sim = new CatBankSimulation(3);
    sim.auto = false;
    for (let i = 0; i < 600; i++) sim.step(DT);
    expect(sim.phase).toBe('idle');
    expect(sim.act(2)).toBe(true);
    let guard = 0;
    while (sim.phase !== 'stuck' && guard++ < 5000) sim.step(DT);
    for (let i = 0; i < 1200; i++) sim.step(DT);
    expect(sim.phase).toBe('stuck');
    expect(sim.stats.eaten).toBe(0);
    guard = 0;
    while (sim.stats.cycles === 0 && guard++ < 9000) {
      if (sim.phase === 'stuck') sim.act();
      sim.step(DT);
    }
    expect(sim.stats).toEqual({ eaten: 2, jams: 1, cycles: 1 });
  });
});

describe('cycle choreography', () => {
  it('starts and ends on the same neutral pose so the loop seam is invisible', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const c = make(seed, seed % 2 ? 1 : 2);
      const n = neutralPose();
      const end = c.pose(c.duration);
      for (const k of Object.keys(n) as (keyof Pose)[]) {
        expect(c.pose(0)[k]).toBeCloseTo(n[k], 6);
        expect(end[k], `${seed} ${k}`).toBeCloseTo(n[k], 6);
      }
    }
  });

  it('never teleports: hand, paw and coins move smoothly every frame', () => {
    let hand = 0;
    let paw = 0;
    let coin = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const c = make(seed, seed % 2 ? 1 : 2);
      let p = c.pose(0);
      let q = c.coins(0);
      for (let t = DT; t <= c.duration; t += DT) {
        const p2 = c.pose(t);
        const q2 = c.coins(t);
        hand = Math.max(hand, Math.hypot(p2.hx - p.hx, p2.hy - p.hy, p2.hz - p.hz));
        paw = Math.max(paw, Math.hypot(p2.px - p.px, p2.py - p.py, p2.pz - p.pz));
        q2.forEach((b, i) => {
          coin = Math.max(coin, Math.hypot(b.x - q[i].x, b.y - q[i].y, b.z - q[i].z));
        });
        p = p2;
        q = q2;
      }
    }
    expect(hand).toBeLessThan(0.75);
    expect(paw).toBeLessThan(0.3);
    expect(coin).toBeLessThan(0.35);
  });

  it('one coin fits through the slot, two side by side physically cannot', () => {
    expect(COIN_R * 2).toBeLessThan(SLOT_W);
    expect(COIN_R * 4).toBeGreaterThan(SLOT_W);
    for (let seed = 1; seed <= 100; seed++) {
      const c = make(seed, 2);
      const wedged = c.coins(c.gates[0].t);
      for (const w of wedged) expect(Math.abs(w.z - JAM_Z)).toBeLessThan(0.03);
      expect(Math.abs(wedged[0].x - wedged[1].x) + COIN_R * 2).toBeGreaterThan(SLOT_W);
    }
  });

  it('coins never clip through the guide rails', () => {
    let widest = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const c = make(seed, seed % 2 ? 1 : 2);
      for (let t = 0; t <= c.duration; t += DT) {
        for (const w of c.coins(t)) {
          if (w.z < SLOT_Z && w.y > 0.55 && w.y < 0.75) {
            widest = Math.max(widest, Math.abs(w.x - DOOR_X) + COIN_R);
          }
        }
      }
    }
    expect(widest).toBeLessThan(SLOT_W / 2 + 0.02);
  });

  it('only jams with two coins, and only frees them after a push', () => {
    for (let seed = 1; seed <= 60; seed++) {
      expect(make(seed, 1).gates).toHaveLength(0);
      const c = make(seed, 2);
      expect(c.gates).toHaveLength(c.plan.pokes);
      const lastGate = c.gates[c.gates.length - 1].t;
      expect(c.events.filter((e) => e.name === 'clink').every((e) => e.t > lastGate)).toBe(true);
    }
  });
});
