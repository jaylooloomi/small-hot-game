import { describe, expect, it } from 'vitest';
import {
  BOUNCE_VY, CRUMBLE_TIME, FIELD_H, FIELD_W, INTRO_FLOOR, MAX_HP, STAND_TOL, THEME_FLOORS, scrollSpeed, themeOf,
} from './config';
import { EXIT_ROOM, SIDE_GAP, TowerGenerator, airReach, extent, isCalmFloor } from './generator';
import { Simulation, flipClock, initialState } from './simulation';
import type { Dir, Platform, PlatformKind, SimEvent } from './types';

/** 把玩家放到指定平台正上方，方便單獨檢查一種平台 */
function onPlatform(kind: PlatformKind, dx = 0): { sim: Simulation; p: Platform } {
  for (let seed = 1; seed < 80; seed++) {
    const sim = new Simulation(seed);
    sim.tower.ensureFloor(140);
    for (const row of sim.tower.rows) {
      const p = row.platforms.find((q) => q.kind === kind);
      if (!p || row.floor < 1) continue;
      const s = initialState();
      s.x = p.x + dx;
      s.y = p.y - 0.6;
      s.camY = p.y - 7;
      s.floor = s.deepestLanded = s.leaveFloor = p.floor - 1;
      return { sim: new Simulation(seed, sim.tower, s), p };
    }
  }
  throw new Error(`no ${kind}`);
}

const run = (sim: Simulation, sec: number, dir: Dir = 0) => {
  for (let i = 0; i < sec * 120; i++) sim.step(dir);
};
const has = (sim: Simulation, t: SimEvent['type']) => sim.events.some((e) => e.type === t);

describe('決定性', () => {
  it('同種子同輸入得到完全相同的結果', () => {
    const play = () => {
      const sim = new Simulation(4242);
      for (let i = 0; i < 4000; i++) sim.step(((Math.floor(i / 70) % 3) - 1) as Dir);
      return { ...sim.s, crumble: [...sim.s.crumble], taken: [...sim.s.taken] };
    };
    expect(play()).toEqual(play());
  });

  it('預演用的複本不影響本尊', () => {
    const sim = new Simulation(9);
    run(sim, 1);
    const before = JSON.stringify(sim.s);
    run(sim.fork(), 3, 1);
    expect(JSON.stringify(sim.s)).toBe(before);
  });
});

describe('平台行為', () => {
  it('一般：站得住，走出邊緣就落下', () => {
    const { sim, p } = onPlatform('normal');
    run(sim, 0.5);
    expect(sim.s.ground).toBe(p.id);
    const dir: Dir = p.x > 0 ? -1 : 1;
    let left = false;
    for (let i = 0; i < 120 && !left; i++) {
      sim.step(dir);
      left = sim.s.ground !== p.id;
    }
    expect(left).toBe(true);
  });

  it('邊緣寬容：腳懸空一點點仍踩得到，太遠就踩不到', () => {
    const near = onPlatform('normal');
    near.sim.s.x = near.p.x + near.p.w / 2 + 0.2;
    run(near.sim, 0.35);
    expect(near.sim.s.ground).toBe(near.p.id);
    expect(near.sim.s.x).toBeLessThanOrEqual(near.p.x + near.p.w / 2 + STAND_TOL);

    const far = onPlatform('normal');
    far.sim.s.x = far.p.x - Math.sign(far.p.x || 1) * (far.p.w / 2 + 0.4);
    run(far.sim, 0.35);
    expect(far.sim.s.ground).not.toBe(far.p.id);
  });

  it('輸送帶：不按鍵也會被帶往箭頭方向', () => {
    const { sim, p } = onPlatform('conveyor');
    run(sim, 0.4);
    const x = sim.s.x;
    run(sim, 0.2);
    expect(Math.sign(sim.s.x - x)).toBe(p.dir);
  });

  it('尖刺：扣一格並彈開，無敵期間不連續扣血', () => {
    const { sim } = onPlatform('spike');
    run(sim, 0.6);
    expect(sim.s.hp).toBe(MAX_HP - 1);
    expect(sim.s.hits).toEqual([{ cause: 'spike', floor: expect.any(Number) }]);
    run(sim, 0.4);
    expect(sim.s.hp).toBe(MAX_HP - 1);
  });

  it('易碎：踩上後約 0.6 秒碎掉並落下', () => {
    const { sim, p } = onPlatform('crumble');
    let t = 0;
    while (sim.s.ground !== p.id) sim.step(0);
    while (sim.s.ground === p.id) {
      sim.step(0);
      t += 1 / 120;
    }
    expect(t).toBeCloseTo(CRUMBLE_TIME, 1);
    expect(has(sim, 'break')).toBe(true);
    expect(sim.isSolid(p)).toBe(false);
  });

  it('彈跳：立刻反彈，不會站住', () => {
    const { sim } = onPlatform('bounce');
    let min = 0;
    for (let i = 0; i < 60; i++) {
      sim.step(0);
      min = Math.min(min, sim.s.vy);
      expect(sim.s.ground).toBe(-1);
    }
    expect(min).toBe(BOUNCE_VY);
  });

  it('移動：站著不動會跟著平台走', () => {
    const { sim, p } = onPlatform('moving');
    const px = () => p.x + p.amp * Math.sin(2 * Math.PI * (sim.s.time / p.period + p.phase));
    sim.s.x = px();
    while (sim.s.ground !== p.id) sim.step(0);
    run(sim, 0.2);
    const rel = sim.s.x - px();
    run(sim, 0.8);
    expect(Math.abs(sim.s.x - px() - rel)).toBeLessThan(0.05);
  });

  it('活板門：打開時踩不到，合上時踩得到', () => {
    const { sim, p } = onPlatform('flip');
    for (const open of [true, false]) {
      let t = 0;
      while (flipClock(p, t) > 0 !== !open || Math.abs(flipClock(p, t)) < 0.7) t += 0.02;
      expect(sim.isSolid(p, t)).toBe(!open);
    }
  });
});

describe('危險、體力與計分', () => {
  it('不動會被鐵捲門夾到，最後因此結束', () => {
    const sim = new Simulation(3);
    sim.tower.rows.length = 1;
    // 只留一塊加寬的起點，確定是被頂端夾到
    sim.tower.rows[0].platforms[0].w = FIELD_W;
    run(sim, 6);
    expect(sim.s.hits[0].cause).toBe('ceiling');
  });

  it('掉出畫面底部立即結束，原因為 pit', () => {
    const sim = new Simulation(3);
    sim.s.y = sim.s.camY + FIELD_H + 1;
    sim.step(0);
    expect(sim.s.status).toBe('over');
    expect(sim.s.cause).toBe('pit');
    const t = sim.s.tick;
    sim.step(1);
    expect(sim.s.tick).toBe(t);
  });

  it('珍奶補一格；滿血時改給分數', () => {
    for (const hp of [2, MAX_HP]) {
      const sim = new Simulation(5);
      sim.tower.rows[0].items.push({ id: 99999, kind: 'boba', x: 0, y: sim.tower.rows[0].y - 0.6 });
      sim.s.hp = hp;
      run(sim, 0.8);
      expect(sim.s.hp).toBe(Math.min(MAX_HP, hp + 1));
      expect(sim.s.bonus).toBe(hp === MAX_HP ? 20 : 0);
    }
  });

  it('分數等於樓層 ×10 加冒險加分', () => {
    const sim = new Simulation(77);
    for (let i = 0; i < 3000 && sim.s.status === 'playing'; i++) {
      sim.step(((Math.floor(i / 50) % 3) - 1) as Dir);
      expect(sim.s.score).toBe(sim.s.floor * 10 + sim.s.bonus);
    }
    expect(sim.s.floor).toBeGreaterThan(2);
  });

  it('難度與主題隨樓層推進，速度有上限', () => {
    expect(scrollSpeed(0)).toBeLessThan(scrollSpeed(40));
    expect(scrollSpeed(5000)).toBeLessThanOrEqual(4.2);
    expect([1, THEME_FLOORS, THEME_FLOORS + 1, THEME_FLOORS * 5 + 1].map(themeOf)).toEqual([0, 0, 1, 0]);
  });
});

describe('生成規則（1,000 組種子 × 300 層）', () => {
  it('主路線永遠安全可達、同層不重疊、首次登場處境安全', async () => {
    let rows = 0;
    const problems: string[] = [];
    for (let seed = 1; seed <= 1000; seed++) {
      if (seed % 50 === 0) await new Promise((r) => setTimeout(r, 0));
      const t = new TowerGenerator(seed);
      t.ensureFloor(300);
      const first = new Set<PlatformKind>();
      let prev: Platform | null = null;
      for (const row of t.rows) {
        rows++;
        const bad = (m: string) => problems.push(`seed ${seed} floor ${row.floor}: ${m}`);
        const route = row.platforms.filter((p) => p.route);
        if (route.length !== 1) bad('主路線數量不對');
        const r = route[0];
        if (r.kind === 'spike') bad('主路線是尖刺');
        const [a, b] = extent(r);
        if (a < -FIELD_W / 2 - 0.006 || b > FIELD_W / 2 + 0.006) bad('超出牆面');
        for (const p of row.platforms) {
          if (p === r) continue;
          const [c, d] = extent(p);
          if (Math.max(c - b, a - d) < SIDE_GAP - 0.02) bad('同層間隙太窄');
        }
        if (prev) {
          const gap = r.y - prev.y;
          const right = prev.x + prev.w / 2;
          const left = prev.x - prev.w / 2;
          const reach = airReach(gap);
          const ok = [
            right + prev.amp + EXIT_ROOM <= FIELD_W / 2 + 0.02 ? right : null,
            left - prev.amp - EXIT_ROOM >= -FIELD_W / 2 - 0.02 ? left : null,
          ].some((e) => e !== null && Math.min(r.x + r.w / 2, e + reach) - Math.max(r.x - r.w / 2, e - reach) >= 0.45);
          if (!ok) bad('從上一層走不到');
          if (prev.kind === 'crumble' && r.kind === 'flip') bad('易碎後接翻板');
        }
        for (const p of row.platforms) {
          if (p.kind === 'normal' || first.has(p.kind)) continue;
          first.add(p.kind);
          if (row.floor !== INTRO_FLOOR[p.kind]) bad(`${p.kind} 首次登場樓層不對`);
          if (!p.intro) bad(`${p.kind} 首次登場未標示`);
        }
        if (isCalmFloor(row.floor) && row.platforms.some((p) => p.kind !== 'normal' && !p.intro)) bad('平靜層出現其他種類');
        prev = r;
      }
      if (first.size !== 6) problems.push(`seed ${seed}: 種類不齊`);
    }
    expect(problems.slice(0, 5)).toEqual([]);
    expect(rows).toBe(301000);
  }, 60_000);
});

describe('首次登場的平台加寬', () => {
  it('六種平台首次登場都比之後任何一塊同類更寬，且前後兩層平靜', () => {
    const first: Partial<Record<PlatformKind, number>> = {};
    const later: Partial<Record<PlatformKind, number>> = {};
    for (let seed = 1; seed <= 400; seed++) {
      const t = new TowerGenerator(seed);
      t.ensureFloor(150);
      for (const p of t.rows.flatMap((r) => r.platforms)) {
        if (p.kind === 'normal') continue;
        if (p.intro) first[p.kind] = Math.min(first[p.kind] ?? 99, p.w);
        else later[p.kind] = Math.max(later[p.kind] ?? 0, p.w);
      }
    }
    const narrow = (Object.keys(INTRO_FLOOR) as Exclude<PlatformKind, 'normal'>[]).filter((k) => !((first[k] ?? 0) > (later[k] ?? 99)));
    expect(narrow, JSON.stringify({ first, later })).toEqual([]);
  });
});

describe('連跳加分', () => {
  it('站著不動被鐵捲門一路壓下去，不能拿到連跳加分', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const sim = new Simulation(seed);
      // 落地事件先於連跳事件，因此要記住再前一次落地的樓層
      let at = 0;
      let before = 0;
      for (let i = 0; i < 120 * 60 && sim.s.status === 'playing'; i++) {
        sim.step(0);
        for (const e of sim.events) {
          if (e.type === 'land') {
            before = at;
            at = sim.s.floor;
          } else if (e.type === 'dive') expect(e.floors, `seed ${seed}`).toBeLessThanOrEqual(at - before);
        }
        sim.events.length = 0;
      }
    }
  });
});
