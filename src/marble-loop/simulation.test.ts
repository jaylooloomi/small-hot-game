import { describe, expect, it } from 'vitest';
import { BALL_R, BOWLS, LIFTS, Lift, RAILS, RAIL_EXITS, RailId, bowlSlope, dist } from './layout';
import { MAX_BALLS, MarbleSimulation } from './simulation';

function run(sim: MarbleSimulation, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += 0.1) {
    sim.advance(0.1);
    each?.();
  }
}

describe('marble loop layout', () => {
  it('every rail always runs downhill and bowls have no resting point', () => {
    for (const rail of Object.values(RAILS)) {
      for (let s = 0; s <= rail.length; s += 0.05) expect(rail.slope(s), rail.id).toBeLessThan(0);
    }
    for (const b of Object.values(BOWLS)) {
      for (let r = b.hole; r <= b.rMax; r += 0.01) expect(bowlSlope(b, r)).toBeGreaterThan(0);
    }
  });

  it('hands marbles over between parts without visible teleports', () => {
    for (const id of Object.keys(RAILS) as RailId[]) {
      const end = RAILS[id].ballPoint(RAILS[id].length, 0);
      const exit = RAIL_EXITS[id];
      if (exit.kind === 'rail') expect(dist(end, RAILS[exit.id].ballPoint(0, 0)), id).toBeLessThan(0.5);
      if (exit.kind === 'lift') {
        const lift = LIFTS[exit.index];
        let bottom = lift.cup(0);
        let top = bottom;
        for (let a = 0; a < 6.283; a += 0.01) {
          const c = lift.cup(a);
          if (c.y < bottom.y) bottom = c;
          if (c.y > top.y) top = c;
        }
        expect(dist(end, bottom), `${id} → cup`).toBeLessThan(0.6);
        expect(end.y).toBeGreaterThan(bottom.y);
        const start = RAILS[lift.next].ballPoint(0, 0);
        expect(dist(start, top), `cup → ${lift.next}`).toBeLessThan(0.6);
        expect(start.y).toBeLessThan(top.y);
      }
    }
  });

  it('catches marbles straight below each bowl hole so they never cut through the neck', () => {
    for (const b of Object.values(BOWLS)) {
      const p = RAILS[b.next].point(0);
      expect(Math.hypot(p.x - b.x, p.z - b.z), b.id).toBeLessThan(0.05);
      expect(p.y).toBeLessThan(b.yHole - 0.5);
    }
  });

  it('keeps the connecting rod rigid through a full turn', () => {
    for (const lift of LIFTS) {
      for (let a = 0; a < 6.283; a += 0.05) {
        const p = lift.pinAngle(a);
        const c = lift.crankAngle(a);
        const dx = Lift.PIN * Math.cos(p) - (Lift.PIN + lift.crank * Math.cos(c));
        const dy = Lift.PIN * Math.sin(p) - (-Lift.ROD + lift.crank * Math.sin(c));
        expect(Math.hypot(dx, dy)).toBeCloseTo(Lift.ROD, 6);
      }
    }
  });
});

describe('marble loop simulation', () => {
  it.each([[1, 9, 0.35], [2, MAX_BALLS, 1], [3, MAX_BALLS, 0], [4, 1, 0.35]])(
    'never stalls (seed %i, %i marbles, randomness %f)',
    (seed, count, randomness) => {
      const sim = new MarbleSimulation(seed, count);
      sim.randomness = randomness;
      let worstOverlap = 0;
      let maxJump = 0;
      run(sim, 600, () => {
        for (const m of sim.marbles) {
          expect(Number.isFinite(m.pos.x + m.pos.y + m.pos.z)).toBe(true);
          maxJump = Math.max(maxJump, dist(m.pos, m.prev));
          expect(sim.time - m.lapStart, `marble ${m.id} stuck`).toBeLessThan(150);
        }
        for (let i = 0; i < sim.marbles.length; i++) {
          for (let j = i + 1; j < sim.marbles.length; j++) {
            worstOverlap = Math.max(worstOverlap, BALL_R * 2 - dist(sim.marbles[i].pos, sim.marbles[j].pos));
          }
        }
        sim.drainEvents();
      });
      expect(sim.marbles).toHaveLength(count);
      expect(sim.totalLaps).toBeGreaterThan(count * 4);
      expect(maxJump).toBeLessThan(0.1);
      expect(worstOverlap).toBeLessThan(BALL_R);
      expect(sim.routeCount.funnel).toBeGreaterThan(0);
      expect(sim.routeCount.dish).toBeGreaterThan(0);
    },
    30_000
  );

  it('is reproducible per seed but different on every lap', () => {
    const a = new MarbleSimulation(7);
    const b = new MarbleSimulation(7);
    const c = new MarbleSimulation(8);
    for (const s of [a, b, c]) run(s, 240);
    expect(a.marbles.map((m) => m.pos)).toEqual(b.marbles.map((m) => m.pos));
    expect(a.marbles.map((m) => m.pos)).not.toEqual(c.marbles.map((m) => m.pos));
    expect(new Set(a.laps.map((l) => l.seconds.toFixed(3))).size).toBeGreaterThan(a.laps.length * 0.8);
  });

  it('adds and removes marbles within limits while running', () => {
    const sim = new MarbleSimulation(5, 3);
    while (sim.addMarble()) run(sim, 0.7);
    expect(sim.marbles).toHaveLength(MAX_BALLS);
    run(sim, 60);
    while (sim.removeMarble()) run(sim, 0.7);
    expect(sim.marbles).toHaveLength(1);
    const laps = sim.totalLaps;
    run(sim, 120);
    expect(sim.totalLaps).toBeGreaterThan(laps);
  });
});
