import { describe, expect, it } from 'vitest';
import { ARENA_IDS, ARENA_R, ARENAS } from './arenas';
import { DT, Duel, NO_INPUT, PERFECT_PULL, TopInput, WINDUP, pullQuality } from './duel';
import { BUN_SCALE, BUN_TIME, FIRE_DPS, FIRE_TIME, ItemId } from './items';
import { NAME_MAX, Plates, cleanName, linkedImage, storedImage, withLink } from './plates';
import { COPY, LOCALES } from './i18n';
import { TOPS, TOP_IDS, TopId } from './specs';

const make = (a: TopId, b: TopId, arena: (typeof ARENA_IDS)[number] = 'bowl', seed = 1) => {
  const d = new Duel(ARENAS[arena], [TOPS[a], TOPS[b]], seed);
  d.launch(0, { pull: PERFECT_PULL, aim: 0 });
  d.launch(1, { pull: PERFECT_PULL, aim: 0 });
  return d;
};
const press = (o: Partial<TopInput>): TopInput => ({ ...NO_INPUT, ...o });
const still = (d: Duel, gap: number) => {
  d.tops.forEach((t, i) => { t.x = i ? gap / 2 : -gap / 2; t.z = 0; t.vx = t.vz = t.vy = 0; t.y = d.arena.height(gap / 2); t.leanX = t.leanZ = 0; });
};

describe('launch', () => {
  it('rewards the sweet spot and punishes overshooting more than undershooting', () => {
    expect(pullQuality(PERFECT_PULL)).toBe(1);
    expect(pullQuality(PERFECT_PULL + 0.12)).toBeLessThan(pullQuality(PERFECT_PULL - 0.12));
    expect(pullQuality(0)).toBeGreaterThanOrEqual(0);
  });
  it('ignores steps until both tops are released', () => {
    const d = new Duel(ARENAS.bowl, [TOPS.ember, TOPS.wok], 1);
    d.launch(0, { pull: 0.8, aim: 0 });
    for (let i = 0; i < 200; i++) d.step([NO_INPUT, NO_INPUT]);
    expect(d.time).toBe(0);
    expect(d.winner).toBe(-1);
  });
});

describe('physics', () => {
  it('exchanges momentum both ways, and the rammer deals the bigger hit', () => {
    const d = make('heart', 'heart');
    still(d, 2);
    d.tops[0].vx = 7;
    for (let i = 0; i < 60 && !d.events.some((e) => e.type === 'hit'); i++) d.step([NO_INPUT, NO_INPUT]);
    expect(d.tops[1].vx).toBeGreaterThan(4);
    expect(d.tops[1].armor).toBeLessThan(d.tops[0].armor);
  });
  it('moves a light top further than a heavy one', () => {
    const pushed = (id: TopId) => {
      const d = make('heart', id);
      still(d, 2);
      d.tops[0].vx = 7;
      for (let i = 0; i < 60 && !d.events.some((e) => e.type === 'hit'); i++) d.step([NO_INPUT, NO_INPUT]);
      return d.tops[1].vx;
    };
    expect(pushed('lotus')).toBeGreaterThan(pushed('wok') * 1.25);
  });
  it('rights itself at speed, but wobbles wider and falls once spin is gone', () => {
    const d = make('heart', 'heart', 'gates');
    still(d, 6);
    d.tops[0].leanX = 0.4;
    for (let i = 0; i < 240; i++) d.step([NO_INPUT, NO_INPUT]);
    expect(Math.hypot(d.tops[0].leanX, d.tops[0].leanZ)).toBeLessThan(0.1);
    still(d, 6);
    d.tops[0].spin = 0.12;
    const seen: number[] = [];
    while (d.winner < 0 && d.time < 30) { d.step([NO_INPUT, NO_INPUT]); if (d.tick % 60 === 0) seen.push(Math.hypot(d.tops[0].leanX, d.tops[0].leanZ)); }
    expect(d.winner).toBe(1);
    expect(d.reason).toBe('stop');
    expect(seen.length).toBeGreaterThan(1);
    expect(d.time).toBeLessThan(12);
  });
  it('lets a top leave through a gate but never through the wall', () => {
    const shoot = (angle: number, open = true) => {
      const d = make('ember', 'wok', 'gates');
      d.time = open ? ARENAS.gates.gatesOpenAt : 0;
      still(d, 1.9);
      const t = d.tops[0];
      t.x = Math.cos(angle) * 3; t.z = Math.sin(angle) * 3;
      for (let i = 0; i < 90 && d.winner < 0; i++) { t.vx = Math.cos(angle) * 12; t.vz = Math.sin(angle) * 12; d.step([NO_INPUT, NO_INPUT]); }
      return d;
    };
    expect(shoot(Math.PI / 2).reason).toBe('out');
    expect(shoot(Math.PI / 2, false).reason).not.toBe('out');
    const blocked = shoot(-Math.PI / 2);
    // Grinding a wall flat out may stall the top, but it stays inside.
    expect(blocked.reason).not.toBe('out');
    expect(Math.hypot(blocked.tops[0].x, blocked.tops[0].z)).toBeLessThan(ARENA_R);
  });
  it('leaves room for every top between drum and wall', () => {
    const b = ARENAS.drums.bumpers!;
    const lane = ARENA_R - (b.orbit + b.radius);
    for (const id of TOP_IDS) expect(lane, id).toBeGreaterThan(TOPS[id].radius * 2);
  });
});

describe('specials', () => {
  const armed = (a: TopId, b: TopId, gap: number) => { const d = make(a, b, 'gates'); still(d, gap); d.tops[0].gauge = 1; d.tops[1].dashCd = 0; return d; };
  it('needs a full gauge and shows a windup before anything happens', () => {
    const d = armed('wok', 'heart', 3);
    d.tops[0].gauge = 0.9;
    d.step([press({ special: true }), NO_INPUT]);
    expect(d.tops[0].phase).toBe('none');
    d.tops[0].gauge = 1;
    const before = d.tops[1].spin;
    d.step([press({ special: true }), NO_INPUT]);
    expect(d.tops[0].phase).toBe('windup');
    for (let i = 0; i < (WINDUP / DT) * 0.8; i++) d.step([NO_INPUT, NO_INPUT]);
    expect(before - d.tops[1].spin).toBeLessThan(0.02);
  });
  it('is broken by a dash landing during the windup', () => {
    const d = armed('wok', 'heart', 2.4);
    d.step([press({ special: true }), press({ dash: true, x: -1 })]);
    for (let i = 0; i < 60; i++) d.step([NO_INPUT, NO_INPUT]);
    expect(d.events.some((e) => e.type === 'interrupt')).toBe(true);
    expect(d.events.some((e) => e.type === 'special')).toBe(false);
  });
  it('quake misses a top outside the ring', () => {
    const near = armed('wok', 'heart', 3);
    const far = armed('wok', 'heart', 8);
    for (const d of [near, far]) { d.step([press({ special: true }), NO_INPUT]); for (let i = 0; i < 90; i++) d.step([NO_INPUT, NO_INPUT]); }
    expect(near.tops[1].armor).toBeLessThan(TOPS.heart.armor);
    expect(far.tops[1].armor).toBe(TOPS.heart.armor);
  });
  it('rush can be sidestepped, and missing costs spin', () => {
    const run = (dodge: boolean) => {
      const d = armed('ember', 'heart', 5);
      d.step([press({ special: true }), NO_INPUT]);
      for (let i = 0; i < 160; i++) d.step([NO_INPUT, dodge ? press({ z: -1, dash: d.tops[0].phase === 'active' || d.tops[0].phaseT < 0.1 }) : NO_INPUT]);
      return d;
    };
    expect(run(false).tops[1].armor).toBeLessThan(TOPS.heart.armor);
    const missed = run(true);
    expect(missed.tops[1].armor).toBe(TOPS.heart.armor);
    expect(missed.tops[0].spin).toBeLessThan(run(false).tops[0].spin);
  });
});

describe('items', () => {
  const feed = (id: ItemId, gap = 5) => {
    const d = make('heart', 'heart', 'gates');
    still(d, gap);
    d.items.push({ id, key: 1, x: d.tops[0].x, z: 0, left: 5 });
    d.step([NO_INPUT, NO_INPUT]);
    expect(d.events.some((e) => e.type === 'item' && e.item === id && e.who === 0)).toBe(true);
    expect(d.items).toHaveLength(0);
    return d;
  };
  const run = (d: Duel, sec: number) => { for (let i = 0; i < sec / DT; i++) d.step([NO_INPUT, NO_INPUT]); };
  it('fire burns both tops steadily for three seconds, and never finishes anyone', () => {
    const d = feed('fire');
    d.tops[1].armor = 5;
    run(d, 1.5);
    const mid = TOPS.heart.armor - d.tops[0].armor;
    run(d, 1.6);
    const total = TOPS.heart.armor - d.tops[0].armor;
    expect(mid).toBeCloseTo(FIRE_DPS * 1.5, 0);
    expect(total).toBeCloseTo(FIRE_DPS * FIRE_TIME, 0);
    expect(d.tops[1].armor).toBeCloseTo(1);
    expect(d.winner).toBe(-1);
    run(d, 1);
    expect(TOPS.heart.armor - d.tops[0].armor).toBeCloseTo(total);
  });
  it('spark ring makes the same clash hurt more', () => {
    const clash = (spark: boolean) => { const d = make('heart', 'heart', 'gates'); still(d, 2); if (spark) d.tops[0].sparkT = 5; d.tops[0].vx = 7; run(d, 0.3); return TOPS.heart.armor - d.tops[1].armor; };
    expect(clash(true)).toBeGreaterThan(clash(false) * 1.3);
  });
  it('charm swallows exactly one hit', () => {
    const d = make('heart', 'heart', 'gates'); still(d, 2); d.tops[1].charmT = 5; d.tops[0].vx = 7; run(d, 0.25);
    expect(d.tops[1].armor).toBe(TOPS.heart.armor);
    expect(d.tops[1].charmT).toBe(0);
  });
  it('tea restores spin, bun grows then wears off, swap trades places, firecracker blasts nearby tops', () => {
    const t = feed('tea'); expect(t.tops[0].spin).toBeGreaterThanOrEqual(1.03);
    const b = feed('bun'); run(b, 1); expect(b.tops[0].r).toBeCloseTo(TOPS.heart.radius * BUN_SCALE); run(b, BUN_TIME); expect(b.tops[0].r).toBe(TOPS.heart.radius);
    const s = feed('swap'); expect(s.tops[0].x).toBeGreaterThan(2); expect(s.tops[1].x).toBeLessThan(-2);
    const c = feed('bang'); run(c, 1.7); expect(c.tops[0].armor).toBeLessThan(TOPS.heart.armor); expect(c.tops[1].armor).toBe(TOPS.heart.armor);
    const i = feed('ice'); expect(i.iceT).toBeGreaterThan(3);
  });
  it('can be switched off', () => {
    const d = new Duel(ARENAS.bowl, [TOPS.wok, TOPS.wok], 3, false);
    d.launch(0, { pull: 1, aim: 0 }); d.launch(1, { pull: 1, aim: 0 });
    run(d, 12);
    expect(d.events.some((e) => e.type === 'itemSpawn')).toBe(false);
  });
});

describe('name plates', () => {
  it('keeps names short, whole and free of control characters', () => {
    expect(cleanName('  星野\u202e\nみお ')).toBe('星野みお');
    expect([...cleanName('🐯'.repeat(30))]).toHaveLength(NAME_MAX);
    expect(cleanName(42)).toBe('');
  });
  it('accepts only its own data images from storage and https links from the address', () => {
    expect(storedImage('data:image/webp;base64,AAAA')).not.toBe('');
    for (const bad of ['javascript:alert(1)', 'data:text/html;base64,AAAA', 'data:image/svg+xml;base64,AAAA', 'https://x.test/a.png', null]) expect(storedImage(bad)).toBe('');
    expect(linkedImage('https://x.test/a.png')).toBe('https://x.test/a.png');
    for (const bad of ['http://x.test/a.png', 'javascript:alert(1)', 'data:image/png;base64,AAAA', 'nonsense', null]) expect(linkedImage(bad)).toBe('');
  });
  it('lets the address override saved plates without touching them', () => {
    const own: Plates = [{ name: '甲', img: '' }, { name: '乙', img: 'data:image/png;base64,AA' }];
    const shown = withLink(own, new URLSearchParams('p1name=Mio&p1img=https://x.test/a.png'));
    expect(shown).toEqual([{ name: 'Mio', img: 'https://x.test/a.png' }, own[1]]);
    expect(own[0].name).toBe('甲');
  });
});

describe('copy', () => {
  it('has the same non-empty shape in every language', () => {
    const shape = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? shape(v).map((s) => `${k}.${s}`) : typeof v === 'function' || v !== '' ? [k] : []));
    for (const l of LOCALES) expect(shape(COPY[l])).toEqual(shape(COPY['zh-TW']));
  });
});
