import { describe, expect, it } from 'vitest';
import { ARENA_IDS, ARENA_R, ARENAS, bumperPositions } from './arenas';
import { autoDuel } from './autoplay';
import { DT, Duel, HARD_LIMIT, NO_INPUT, TopInput } from './duel';
import { ITEM_IDS } from './items';
import { Rng } from './rng';
import { TOPS, TOP_IDS } from './specs';

describe('robustness', () => {
  it('replays identically from the same seed', () => {
    const trace = () => { const out: number[] = []; const d = autoDuel('drums', ['ember', 'lotus'], ['hard', 'normal'], 4242, { onStep: (s) => { if (s.tick % 50 === 0) out.push(s.tops[0].x, s.tops[1].z, s.tops[0].spin); } }); return JSON.stringify([out, d.winner, d.time]); };
    expect(trace()).toBe(trace());
  });

  it('survives random button mashing: no NaN, no escapes, no overlap, always a verdict by 60 s', () => {
    const rng = new Rng(99);
    const eaten = new Set<string>();
    for (let n = 0; n < 240; n++) {
      const arena = ARENA_IDS[n % 3];
      const d = new Duel(ARENAS[arena], [TOPS[rng.pick(TOP_IDS)], TOPS[rng.pick(TOP_IDS)]], n);
      d.launch(0, { pull: rng.next(), aim: rng.range(-1, 1) });
      d.launch(1, { pull: rng.next(), aim: rng.range(-1, 1) });
      const inp: [TopInput, TopInput] = [{ ...NO_INPUT }, { ...NO_INPUT }];
      let overlapped = 0;
      while (d.winner < 0) {
        for (const i of inp) { if (rng.next() < 0.06) { i.x = rng.range(-1, 1); i.z = rng.range(-1, 1); } i.dash = rng.next() < 0.05; i.special = rng.next() < 0.05; }
        d.step(inp);
        for (const e of d.drainEvents()) if (e.type === 'item') eaten.add(e.item);
        const [a, b] = d.tops;
        const bad = d.tops.some((t) => {
          const r = Math.hypot(t.x, t.z);
          return ![t.x, t.y, t.z, t.vx, t.vy, t.vz, t.spin, t.armor, t.leanX, t.leanZ].every(Number.isFinite)
            || t.spin < 0 || t.spin > 1.05 || (!t.falling && (r > ARENA_R + 0.06 || t.y < ARENAS[arena].height(r) - 1e-6))
            || (ARENAS[arena].gaps.length === 0 && r > ARENA_R) || t.y > 7;
        });
        if (bad) throw new Error(`bad state arena=${arena} n=${n} tick=${d.tick} ${JSON.stringify(d.tops.map((t) => ({ ...t, spec: t.spec.id })))}`);
        // The solver may be mid-correction for a tick against a wall or drum, never stuck inside.
        const gap = Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
        overlapped = gap < -0.12 && Math.abs(a.y - b.y) < 0.5 && !a.falling && !b.falling ? overlapped + 1 : 0;
        if (overlapped > 30) throw new Error(`stuck overlap n=${n} tick=${d.tick}`);
        if (d.time > HARD_LIMIT + DT * 2) throw new Error('no verdict');
      }
      expect(d.reason).not.toBeNull();
    }
    expect([...eaten].sort()).toEqual([...ITEM_IDS].sort());
  }, 40_000);

  it('keeps settling calmly after the verdict', () => {
    const d = autoDuel('gates', ['ember', 'wok'], ['hard', 'easy'], 5);
    for (let i = 0; i < 600; i++) d.step([NO_INPUT, NO_INPUT]);
    expect(d.tops.every((t) => Number.isFinite(t.x + t.y + t.leanX))).toBe(true);
  });
  it('moves drums on a fixed orbit', () => {
    for (const p of bumperPositions(ARENAS.drums, 12.3)) expect(Math.hypot(p.x, p.z)).toBeCloseTo(ARENAS.drums.bumpers!.orbit);
  });
});
