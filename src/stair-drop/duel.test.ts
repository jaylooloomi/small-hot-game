import { describe, expect, it } from 'vitest';
import { Autopilot, SKILLS } from './autopilot';
import { CRUMBLE_TIME, FIELD_W, PLAYER_HALF, PLAYER_H, REGROW_TIME } from './config';
import { Duel } from './duel';
import type { Dir, Platform } from './types';

const LIM = FIELD_W / 2 - PLAYER_HALF;

/** 兩人站在同一塊一般平台上，各自離中心 dx */
function onSame(dx: number, kind: Platform['kind'] = 'normal'): { d: Duel; p: Platform } {
  for (let seed = 1; seed < 200; seed++) {
    const d = new Duel(seed);
    d.sims[0].tower.ensureFloor(60);
    const p = d.sims[0].tower.rows.slice(3).flatMap((r) => r.platforms).find((q) => q.kind === kind && q.w > 1.8);
    if (!p) continue;
    d.sims.forEach((m, i) => {
      m.s.x = p.x + (i === 0 ? -dx : dx);
      m.s.y = p.y - 0.02;
      m.s.camY = p.y - 7;
      m.s.floor = m.s.deepestLanded = m.s.leaveFloor = p.floor - 1;
    });
    return { d, p };
  }
  throw new Error('no platform');
}
const run = (d: Duel, sec: number, a: Dir = 0, b: Dir = 0) => {
  for (let i = 0; i < sec * 120; i++) d.step(a, b);
};
function playBots(seed: number, each?: (d: Duel) => void): Duel {
  const d = new Duel(seed);
  const a = new Autopilot(seed, SKILLS.demo);
  const b = new Autopilot(seed ^ 0x2f6e2b1, SKILLS.demo);
  for (let i = 0; i < 120 * 600 && !d.over; i++) {
    d.step(a.dir(d.sims[0]), b.dir(d.sims[1]));
    each?.(d);
    d.contacts.length = 0;
    for (const m of d.sims) m.events.length = 0;
  }
  return d;
}

describe('雙人對戰', () => {
  it('同種子同輸入結果相同', () => {
    const play = () => {
      const d = new Duel(31);
      for (let i = 0; i < 3000; i++) d.step(((Math.floor(i / 60) % 3) - 1) as Dir, ((Math.floor(i / 45) % 3) - 1) as Dir);
      return JSON.stringify([d.sims.map((m) => ({ ...m.s, crumble: [...m.s.crumble], taken: [...m.s.taken] })), d.winner, d.stomps]);
    };
    expect(play()).toBe(play());
  });

  it('推得動對方，但推不出牆外，也不會重疊', () => {
    const { d } = onSame(0.6);
    for (let i = 0; i < 60; i++) {
      d.step(1, 0);
      const [a, b] = [d.sims[0].s, d.sims[1].s];
      expect(Math.max(Math.abs(a.x), Math.abs(b.x))).toBeLessThanOrEqual(LIM + 1e-6);
      if (Math.abs(a.y - b.y) < PLAYER_H * 0.5) expect(b.x - a.x).toBeGreaterThan(0.6);
    }
    expect(d.contacts.some((c) => c.type === 'bump' && c.by === 0)).toBe(true);
  });

  it('踩頭：上方彈起、下方被往下壓，只算一次', () => {
    const { d, p } = onSame(0);
    d.sims[0].s.y = p.y - 2.2;
    d.sims[0].s.ground = -1;
    let bounced = false;
    for (let i = 0; i < 60 && !bounced; i++) {
      d.step(0, 0);
      bounced = d.stomps[0] === 1;
    }
    expect(bounced).toBe(true);
    expect(d.sims[0].s.vy).toBeLessThan(-5);
    expect(d.sims[1].s.vy).toBeGreaterThan(0);
    run(d, 0.2);
    expect(d.stomps).toEqual([1, 0]);
    // 被踩的人會穿過腳下的平台往下掉
    expect(d.sims[1].s.y).toBeGreaterThan(p.y + 0.3);
  });

  it('易碎板兩人共用，碎掉後會重生', () => {
    const { d, p } = onSame(0.5, 'crumble');
    run(d, CRUMBLE_TIME + 0.15);
    expect(d.sims[0].s.crumble.get(p.id)).toBeLessThanOrEqual(0);
    expect(d.sims[1].s.crumble).toBe(d.sims[0].s.crumble);
    for (const m of d.sims) expect(m.s.ground).not.toBe(p.id);
    run(d, REGROW_TIME + 0.2);
    expect(d.sims[0].s.crumble.has(p.id)).toBe(false);
  });

  it('不動的人先出局就輸，對手獲勝', () => {
    const d = new Duel(12);
    const bot = new Autopilot(12, SKILLS.expert);
    for (let i = 0; i < 120 * 60 && !d.over; i++) d.step(bot.dir(d.sims[0]), 0);
    expect(d.winner).toBe(0);
    expect(d.sims[1].s.status).toBe('over');
    expect(d.sims[0].s.status).toBe('playing');
  });

  it('同時出局：先比樓層，再比分數，都一樣才平手', () => {
    const end = (fa: number, fb: number, sa: number, sb: number) => {
      const d = new Duel(3);
      d.sims.forEach((m, i) => {
        m.s.status = 'over';
        m.s.floor = [fa, fb][i];
        m.s.score = [sa, sb][i];
      });
      d.step(0, 0);
      return d.winner;
    };
    expect(end(5, 4, 0, 90)).toBe(0);
    expect(end(4, 4, 10, 20)).toBe(1);
    expect(end(4, 4, 10, 10)).toBe('draw');
  });

  it.each(Array.from({ length: Number(process.env.DUEL_SEEDS ?? 8) }, (_, i) => i + 1))('AI 對打 #%i：鏡頭一致、位置合法、分得出勝負', (seed) => {
    let bad = '';
    const d = playBots(seed * 977, (x) => {
      const [a, b] = [x.sims[0].s, x.sims[1].s];
      if (a.camY !== b.camY) bad ||= `camera ${a.camY} ${b.camY}`;
      for (const s of [a, b]) if (!Number.isFinite(s.x + s.y + s.vx + s.vy) || Math.abs(s.x) > LIM + 1e-6) bad ||= `pos ${s.x} ${s.y}`;
    });
    expect(bad).toBe('');
    expect(d.over).toBe(true);
  });
});
