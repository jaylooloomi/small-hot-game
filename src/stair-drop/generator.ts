import { SeededRng } from '../engine/prng';
import {
  FIELD_W,
  FIRST_ROW_Y,
  INTRO_FLOOR,
  PLAYER_HALF,
  RUN_SPEED,
  STAND_TOL,
  difficulty,
  fallTime,
  themeOf,
} from './config';
import type { Item, ItemKind, Platform, PlatformKind, Row } from './types';

const HALF = FIELD_W / 2;
/** 走出邊緣後身體仍要有空間落下，邊緣與牆之間至少留這麼多 */
export const EXIT_ROOM = PLAYER_HALF * 2 + STAND_TOL + 0.12;
/** 同一層兩塊平台之間的最小間隙 */
export const SIDE_GAP = 1.15;

/** 尖刺首次登場的寬度；平常最寬 2.5 */
const INTRO_SPIKE_W = 3;

type Weights = Partial<Record<PlatformKind, number>>;

/** 各主題的主路線平台偏重 */
const THEME_WEIGHTS: Weights[] = [
  { normal: 5, conveyor: 2, crumble: 1.6, bounce: 0.8, moving: 0.8, flip: 0.6 },
  { normal: 3.6, conveyor: 1.2, crumble: 1.6, bounce: 2.4, moving: 1, flip: 0.6 },
  { normal: 3.2, conveyor: 2.8, crumble: 1, bounce: 1, moving: 1, flip: 1.6 },
  { normal: 3, conveyor: 1.2, crumble: 1.4, bounce: 1, moving: 2.6, flip: 1.2 },
  { normal: 2.8, conveyor: 1.2, crumble: 3, bounce: 1.3, moving: 1.2, flip: 1.2 },
];

const INTRO_KINDS = Object.keys(INTRO_FLOOR) as Exclude<PlatformKind, 'normal'>[];

/** 該層是某種類的首次登場層則回傳種類 */
export function introKindAt(floor: number): Exclude<PlatformKind, 'normal'> | null {
  return INTRO_KINDS.find((k) => INTRO_FLOOR[k] === floor) ?? null;
}

/** 首次登場層的前後兩層：只放一般平台、沒有尖刺 */
export function isCalmFloor(floor: number): boolean {
  return floor <= 3 || INTRO_KINDS.some((k) => Math.abs(INTRO_FLOOR[k] - floor) <= 2);
}

/** 平台左右延伸範圍（移動平台含整段行程） */
export function extent(p: Platform): [number, number] {
  return [p.x - p.w / 2 - p.amp, p.x + p.w / 2 + p.amp];
}

/** 走出邊緣到落在下一層之間，可靠的水平移動量 */
export function airReach(gap: number): number {
  return fallTime(gap) * RUN_SPEED * 0.72;
}

/**
 * 逐層生成。先放主路線平台（永不為尖刺，且出口、落點、空間都算過），
 * 再放旁支、陷阱與道具；旁支不會壓縮主路線的落點。
 */
export class TowerGenerator {
  readonly rows: Row[] = [];
  private rng: SeededRng;
  private nextId = 1;
  private lastRoute: Platform | null = null;
  private lastBobaFloor = 0;
  private lastSide: -1 | 1 = 1;

  constructor(seed: number) {
    this.rng = new SeededRng(seed);
  }

  /** 確保已生成到指定深度；rows[0] 為起點（floor 0） */
  ensureDepth(y: number): void {
    while (this.rows.length === 0 || this.rows[this.rows.length - 1].y < y) this.pushRow();
  }

  ensureFloor(floor: number): void {
    while (this.rows.length <= floor) this.pushRow();
  }

  private make(floor: number, y: number, kind: PlatformKind, x: number, w: number, route: boolean): Platform {
    const r = this.rng;
    const p: Platform = {
      id: this.nextId++,
      floor,
      kind,
      x,
      y,
      w,
      dir: r.next() < 0.5 ? -1 : 1,
      amp: 0,
      period: kind === 'moving' ? r.range(3.4, 4.6) : kind === 'flip' ? r.range(3.1, 3.7) : 0,
      phase: r.next(),
      route,
      intro: false,
    };
    return p;
  }

  private pickKind(floor: number): PlatformKind {
    const weights = THEME_WEIGHTS[themeOf(floor)];
    const d = difficulty(floor);
    const prev = this.lastRoute?.kind ?? 'normal';
    const entries: [PlatformKind, number][] = [];
    for (const [k, w] of Object.entries(weights) as [PlatformKind, number][]) {
      if (k !== 'normal' && floor <= INTRO_FLOOR[k as Exclude<PlatformKind, 'normal'>]) continue;
      // 需要等待的翻板不接在站不住的平台後面，也不連續出現
      if (k === 'flip' && (prev === 'crumble' || prev === 'flip' || prev === 'bounce' || prev === 'moving')) continue;
      if (k === 'bounce' && prev === 'bounce') continue;
      if (k === 'moving' && prev === 'moving') continue;
      if (k === 'crumble' && prev === 'crumble' && d < 0.4) continue;
      entries.push([k, k === 'normal' ? w * (1.5 - d) : w * (0.55 + d)]);
    }
    let t = this.rng.next() * entries.reduce((s, e) => s + e[1], 0);
    for (const [k, w] of entries) {
      t -= w;
      if (t <= 0) return k;
    }
    return 'normal';
  }

  private pushRow(): void {
    const r = this.rng;
    const floor = this.rows.length;
    if (floor === 0) {
      const start = this.make(0, FIRST_ROW_Y, 'normal', 0, 4.5, true);
      this.rows.push({ floor: 0, y: FIRST_ROW_Y, platforms: [start], items: [] });
      this.lastRoute = start;
      return;
    }

    const prevRow = this.rows[floor - 1];
    const prev = this.lastRoute as Platform;
    const d = difficulty(floor);
    const intro = introKindAt(floor);
    const calm = isCalmFloor(floor);
    const gap = 2.4 + 0.55 * d + r.range(-0.18, 0.22);
    const y = prevRow.y + gap;

    // ---- 主路線 ----
    let kind: PlatformKind = calm ? 'normal' : this.pickKind(floor);
    if (intro && intro !== 'spike') kind = intro;
    let w = intro || calm ? 3.5 : 3.3 - 1.05 * d + r.range(-0.25, 0.25);
    if (kind === 'flip') w = Math.max(w, 2.7);
    if (kind === 'bounce' && !intro) w = Math.min(w, 2.7);
    w = Math.round(w * 4) / 4;

    const amp = kind === 'moving' ? (intro ? 0.9 : r.range(0.9, 1.5)) : 0;
    let x = this.placeRoute(prev, w, amp, gap);
    if (intro === 'spike') x = makeRoomForSpike(x, w, prev, this.lastSide);
    const route = this.make(floor, y, kind, x, w, true);
    route.amp = amp;
    route.intro = intro !== null && kind === intro;
    const platforms: Platform[] = [route];

    // ---- 旁支 ----
    const items: Item[] = [];
    const [ra, rb] = extent(route);
    const wantExtra = intro === 'spike' || (!intro && r.next() < (calm ? 0.65 : 0.78 - 0.08 * d));
    if (wantExtra) {
      const left = ra - SIDE_GAP + HALF;
      const right = HALF - (rb + SIDE_GAP);
      const useLeft = left > right;
      const room = Math.max(left, right);
      if (room >= 1.25) {
        const spikeP = floor > INTRO_FLOOR.spike && !calm ? 0.44 + 0.26 * d : 0;
        let ek: PlatformKind = r.next() < spikeP ? 'spike' : calm ? 'normal' : this.pickKind(floor);
        if (intro === 'spike') ek = 'spike';
        if (ek === 'moving' || ek === 'flip') ek = 'normal';
        const ew = intro === 'spike' ? INTRO_SPIKE_W : Math.floor(Math.min(room, ek === 'spike' ? r.range(1.5, 2.6) : r.range(1.75, 2.9)) * 4) / 4;
        const slack = Math.max(0, room - ew);
        const off = slack * r.next();
        const ex = useLeft ? -HALF + off + ew / 2 : HALF - off - ew / 2;
        const extra = this.make(floor, y, ek, ex, ew, false);
        extra.intro = ek === intro;
        platforms.push(extra);
        this.decorate(floor, extra, items);
      }
    }
    // 路線上偶爾也有瓶子，放在落地後要多跑一點的那一側
    if (!calm && route.kind !== 'moving' && r.next() < 0.16) {
      const side = r.next() < 0.5 ? -1 : 1;
      items.push(this.item('bottle', route.x + side * (route.w / 2 - 0.3), y - 0.6));
    }

    this.rows.push({ floor, y, platforms, items });
    this.lastRoute = route;
  }

  private item(kind: ItemKind, x: number, y: number): Item {
    return { id: this.nextId++, kind, x, y };
  }

  private decorate(floor: number, extra: Platform, items: Item[]): void {
    const r = this.rng;
    if (extra.kind === 'spike') {
      // 尖刺旁的瓶子：貼邊落下才拿得到，順便拿擦邊分
      if (r.next() < 0.3) {
        const side = extra.x > 0 ? -1 : 1;
        items.push(this.item('bottle', extra.x + side * (extra.w / 2 + 0.5), extra.y - 0.7));
      }
      return;
    }
    if (floor - this.lastBobaFloor >= 12 && floor >= 9) {
      this.lastBobaFloor = floor;
      items.push(this.item('boba', extra.x, extra.y - 0.62));
    } else if (r.next() < 0.3) {
      items.push(this.item('bottle', extra.x, extra.y - 0.6));
    }
  }

  /** 選一個從 prev 走出去必定到得了的位置 */
  private placeRoute(prev: Platform, w: number, amp: number, gap: number): number {
    const r = this.rng;
    const [pa, pb] = [prev.x - prev.w / 2, prev.x + prev.w / 2];
    const canRight = pb + prev.amp + EXIT_ROOM <= HALF;
    const canLeft = pa - prev.amp - EXIT_ROOM >= -HALF;
    let side: -1 | 1;
    if (canLeft && canRight) side = r.next() < 0.62 ? (-this.lastSide as -1 | 1) : this.lastSide;
    else side = canRight ? 1 : -1;
    this.lastSide = side;

    const exit = side > 0 ? pb + STAND_TOL : pa - STAND_TOL;
    const reach = airReach(gap) - prev.amp * 0.5 - amp * 0.5;
    // 下一塊中心的偏移：從「在出口正下方」到「要認真橫移」；至少留 0.55 的落點餘裕
    const maxOff = Math.max(0.2, reach + w / 2 - 0.55);
    const off = r.range(-0.45, 0.95) * Math.min(maxOff, 2.9);
    const lim = HALF - w / 2 - amp;
    let x = clamp(exit + side * off, -lim, lim);

    // 下一塊自己也要至少有一側能走出去
    const need = w / 2 + amp + EXIT_ROOM;
    if (x + need > HALF && x - need < -HALF) x = clamp(x, -(HALF - need), HALF - need);
    return Math.round(x * 100) / 100;
  }
}

/**
 * 首次登場的尖刺要夠寬，主路線得靠向一側讓出空間；
 * 選離上一層出口較近的那側，玩家直直落下就踩得到主路線。
 */
function makeRoomForSpike(x: number, w: number, prev: Platform, side: -1 | 1): number {
  const min = INTRO_SPIKE_W + SIDE_GAP + w / 2 - HALF + 0.01;
  const exit = prev.x + side * (prev.w / 2 + STAND_TOL);
  const miss = (c: number) => Math.max(0, Math.abs(exit - c) - w / 2);
  const [a, b] = [Math.min(x, -min), Math.max(x, min)];
  const d = miss(a) - miss(b) || Math.abs(a - x) - Math.abs(b - x);
  return Math.round((d <= 0 ? a : b) * 100) / 100;
}

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}
