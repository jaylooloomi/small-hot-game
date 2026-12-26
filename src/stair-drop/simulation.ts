import {
  AIR_ACCEL,
  AIR_BRAKE,
  BOTTLE_POINTS,
  BOUNCE_VY,
  CEILING_TEETH,
  CONVEYOR_SPEED,
  CRUMBLE_TIME,
  DIVE_POINTS,
  DT,
  FIELD_H,
  FIELD_W,
  FLIP_OPEN,
  FLIP_WARN,
  FLOOR_POINTS,
  FULL_HEAL_POINTS,
  GRAVITY,
  GRAZE_CEILING_POINTS,
  GRAZE_SPIKE_POINTS,
  GROUND_ACCEL,
  GROUND_BRAKE,
  INVULN,
  LAND_TOL,
  MAX_FALL,
  MAX_HP,
  PLAYER_H,
  PLAYER_HALF,
  REGROW_TIME,
  RUN_SPEED,
  SPIKE_SHRINK,
  STAND_TOL,
  START_DELAY,
  STREAK_CAP,
  STREAK_WINDOW,
  themeOf,
  scrollSpeed,
} from './config';
import { TowerGenerator } from './generator';
import type { Dir, LoseCause, Platform, Row, SimEvent, SimState } from './types';

const TAU = Math.PI * 2;

export function platformX(p: Platform, time: number): number {
  return p.amp === 0 ? p.x : p.x + p.amp * Math.sin(TAU * (time / p.period + p.phase));
}

export function platformVx(p: Platform, time: number): number {
  return p.amp === 0 ? 0 : ((p.amp * TAU) / p.period) * Math.cos(TAU * (time / p.period + p.phase));
}

/** 翻板距離下次打開的秒數；負值表示正在打開，絕對值為剩餘打開時間 */
export function flipClock(p: Platform, time: number): number {
  const t = (((time / p.period + p.phase) % 1) + 1) % 1;
  const sec = t * p.period;
  const openAt = p.period - FLIP_OPEN;
  return sec < openAt ? openAt - sec : -(p.period - sec);
}

export function isFlipWarning(p: Platform, time: number): boolean {
  const c = flipClock(p, time);
  return c > 0 && c <= FLIP_WARN;
}

export function initialState(): SimState {
  return {
    tick: 0,
    time: 0,
    status: 'playing',
    camY: 0,
    camSpeed: 0,
    x: 0,
    y: 2.4,
    vx: 0,
    vy: 0,
    facing: 1,
    ground: -1,
    ghost: -1,
    invuln: 0,
    hp: MAX_HP,
    floor: 0,
    score: 0,
    bonus: 0,
    streak: 0,
    bestStreak: 0,
    lastFreshLand: -99,
    deepestLanded: 0,
    leaveFloor: 0,
    nearCeiling: false,
    grazeCooldown: 0,
    bottles: 0,
    bobas: 0,
    grazes: 0,
    crumble: new Map(),
    taken: new Set(),
    hits: [],
    cause: null,
    lastKind: 'normal',
    lastId: -1,
  };
}

export function cloneState(s: SimState): SimState {
  return { ...s, crumble: new Map(s.crumble), taken: new Set(s.taken), hits: s.hits.slice() };
}

/**
 * 模擬核心：同一種子＋同一串輸入必得同一結果。
 * 塔（TowerGenerator）生成後不可變，可由多個 Simulation 共用，因此預演只需複製 SimState。
 */
export class Simulation {
  s: SimState;
  readonly tower: TowerGenerator;
  readonly events: SimEvent[] = [];
  /** 預演時關掉，避免產生用不到的事件物件 */
  silent = false;
  /** 以下供雙人對戰：誰推進共用的易碎計時、碎板是否重生、鏡頭要跟的領先者 */
  ownsWorld = true;
  regrow = false;
  leadY = -Infinity;
  leadFloor = 0;

  constructor(
    public readonly seed: number,
    tower?: TowerGenerator,
    state?: SimState
  ) {
    this.tower = tower ?? new TowerGenerator(seed);
    this.s = state ?? initialState();
    this.tower.ensureDepth(FIELD_H * 2);
  }

  fork(): Simulation {
    const f = new Simulation(this.seed, this.tower, cloneState(this.s));
    f.silent = true;
    f.regrow = this.regrow;
    f.leadY = this.leadY;
    f.leadFloor = this.leadFloor;
    return f;
  }

  private emit(e: SimEvent): void {
    if (!this.silent) this.events.push(e);
  }

  /** 平均每層間距約 2.6，從估計位置往前後修正即可，避免每步掃描整座塔 */
  rowIndexAt(y: number): number {
    const rows = this.tower.rows;
    let i = Math.max(0, Math.min(rows.length - 1, Math.floor((y - 4.6) / 2.7)));
    while (i > 0 && rows[i].y > y) i--;
    while (i < rows.length - 1 && rows[i + 1].y <= y) i++;
    return i;
  }

  platformById(id: number, nearY: number, span = 2): Platform | null {
    const rows = this.tower.rows;
    const c = this.rowIndexAt(nearY);
    for (let i = Math.max(0, c - span); i <= Math.min(rows.length - 1, c + span); i++) {
      for (const p of rows[i].platforms) if (p.id === id) return p;
    }
    return null;
  }

  isSolid(p: Platform, time = this.s.time): boolean {
    if (p.kind === 'crumble') {
      const t = this.s.crumble.get(p.id);
      return t === undefined || t > 0;
    }
    if (p.kind === 'flip') return flipClock(p, time) > 0;
    return true;
  }

  step(dir: Dir): void {
    const s = this.s;
    if (s.status !== 'playing') return;
    s.tick++;
    s.time = s.tick * DT;
    this.tower.ensureDepth(s.camY + FIELD_H * 2 + 6);

    if (s.invuln > 0) s.invuln -= DT;
    if (s.grazeCooldown > 0) s.grazeCooldown -= DT;
    if (dir !== 0) s.facing = dir;

    this.stepCrumble();
    this.stepHorizontal(dir);
    this.stepVertical();
    this.stepProgress();
    this.stepItems();
    this.stepCamera();
    this.stepCeiling();
    if (s.status === 'playing' && s.y - PLAYER_H * 0.4 > s.camY + FIELD_H) this.finish('pit');
  }

  private stepCrumble(): void {
    const s = this.s;
    if (!this.ownsWorld) return;
    for (const [id, t] of s.crumble) {
      if (t <= 0) {
        if (!this.regrow) continue;
        if (t - DT <= -REGROW_TIME) s.crumble.delete(id);
        else s.crumble.set(id, t - DT);
        continue;
      }
      const n = t - DT;
      if (n <= 0) {
        s.crumble.set(id, -DT);
        // 雙人時踩碎它的可能是離得很遠的另一位
        const p = this.platformById(id, s.y, 8);
        if (p) this.emit({ type: 'break', id, x: p.x, y: p.y, w: p.w });
        if (s.ground === id) this.leaveGround(p);
      } else s.crumble.set(id, n);
    }
    // 只保留畫面附近的紀錄，長時間遊玩也不會累積
    if (s.crumble.size > 24) {
      const first = s.crumble.keys().next().value as number;
      s.crumble.delete(first);
    }
    if (s.taken.size > 48) s.taken.delete(s.taken.values().next().value as number);
  }

  private stepHorizontal(dir: Dir): void {
    const s = this.s;
    const air = s.ground < 0;
    const target = dir * RUN_SPEED;
    const braking = dir === 0 || Math.sign(s.vx) !== dir;
    const a = air ? (dir === 0 ? AIR_BRAKE : AIR_ACCEL) : braking ? GROUND_BRAKE : GROUND_ACCEL;
    const dv = a * DT;
    s.vx = s.vx < target ? Math.min(target, s.vx + dv) : Math.max(target, s.vx - dv);

    let carry = 0;
    if (!air) {
      const p = this.platformById(s.ground, s.y);
      if (p) {
        if (p.kind === 'conveyor') carry = p.dir * CONVEYOR_SPEED;
        else carry = platformVx(p, s.time);
      }
    }
    s.x += (s.vx + carry) * DT;
    const lim = FIELD_W / 2 - PLAYER_HALF;
    if (s.x > lim || s.x < -lim) {
      s.x = s.x > 0 ? lim : -lim;
      s.vx = 0;
    }
  }

  private leaveGround(p: Platform | null): void {
    const s = this.s;
    if (p) {
      s.leaveFloor = p.floor;
      if (p.kind === 'conveyor') s.vx += p.dir * CONVEYOR_SPEED * 0.5;
    } else {
      // 被壓下去或踩下去：從目前這層重新起算，不能算成自己連跳好幾層
      const from = s.ground >= 0 ? this.platformById(s.ground, s.y) : null;
      s.leaveFloor = from ? from.floor : s.floor;
    }
    s.ground = -1;
  }

  private stepVertical(): void {
    const s = this.s;
    if (s.ground >= 0) {
      const p = this.platformById(s.ground, s.y);
      if (p && this.isSolid(p) && Math.abs(s.x - platformX(p, s.time)) <= p.w / 2 + STAND_TOL) {
        s.y = p.y;
        s.vy = 0;
        return;
      }
      this.leaveGround(p);
    }

    const y0 = s.y;
    s.vy = Math.min(MAX_FALL, s.vy + GRAVITY * DT);
    s.y += s.vy * DT;
    if (s.vy <= 0) return;

    const rows = this.tower.rows;
    for (let i = this.rowIndexAt(y0); i < rows.length && rows[i].y <= s.y; i++) {
      const row = rows[i];
      if (row.y <= y0) continue; // 剛離開的那一層不再判定，否則寬容值會把人黏回去
      const p = this.findLanding(row);
      if (p) {
        this.land(p);
        return;
      }
      this.passSpikes(row);
    }
  }

  private findLanding(row: Row): Platform | null {
    const s = this.s;
    let best: Platform | null = null;
    let bestD = Infinity;
    for (const p of row.platforms) {
      if (p.id === s.ghost || !this.isSolid(p)) continue;
      const px = platformX(p, s.time);
      const tol = p.kind === 'spike' ? -SPIKE_SHRINK : LAND_TOL;
      const d = Math.abs(s.x - px) - p.w / 2;
      if (d <= tol && d < bestD) {
        best = p;
        bestD = d;
      }
    }
    return best;
  }

  /** 貼著尖刺邊緣落下：給擦邊分 */
  private passSpikes(row: Row): void {
    const s = this.s;
    if (s.invuln > 0 || s.grazeCooldown > 0) return;
    for (const p of row.platforms) {
      if (p.kind !== 'spike') continue;
      const d = Math.abs(s.x - p.x) - p.w / 2;
      if (d < 0.55) {
        s.grazeCooldown = 0.6;
        s.grazes++;
        this.addBonus(GRAZE_SPIKE_POINTS);
        this.emit({ type: 'graze', what: 'spike', points: GRAZE_SPIKE_POINTS, x: s.x, y: s.y });
      }
    }
  }

  private land(p: Platform): void {
    const s = this.s;
    const impact = s.vy;
    const px = platformX(p, s.time);
    s.y = p.y;
    s.ghost = -1;
    s.lastKind = p.kind;
    s.lastId = p.id;
    const lim = p.w / 2 + STAND_TOL * 0.5;
    if (p.kind !== 'spike') s.x = Math.max(px - lim, Math.min(px + lim, s.x));

    const fresh = p.floor > s.deepestLanded;
    this.emit({ type: 'land', kind: p.kind, id: p.id, x: s.x, y: s.y, impact, fresh });
    if (fresh) this.scoreLanding(p);

    if (p.kind === 'spike') {
      if (s.invuln <= 0) {
        this.hurt('spike', p.floor);
        if (s.status !== 'playing') return;
        s.vy = -5.6;
        s.leaveFloor = p.floor;
        return;
      }
    }
    if (p.kind === 'bounce') {
      s.vy = BOUNCE_VY;
      s.leaveFloor = p.floor;
      this.emit({ type: 'bounce', id: p.id, x: s.x, y: s.y });
      return;
    }
    s.vy = 0;
    s.ground = p.id;
    if (p.kind === 'crumble' && !s.crumble.has(p.id)) {
      s.crumble.set(p.id, CRUMBLE_TIME);
      this.emit({ type: 'crack', id: p.id });
    }
  }

  private scoreLanding(p: Platform): void {
    const s = this.s;
    const dropped = p.floor - s.leaveFloor;
    if (dropped >= 3) {
      const points = DIVE_POINTS * (dropped - 1);
      this.addBonus(points);
      this.emit({ type: 'dive', floors: dropped, points, x: s.x, y: s.y });
    }
    s.deepestLanded = p.floor;
    if (p.kind === 'spike') return;
    if (s.time - s.lastFreshLand <= STREAK_WINDOW) {
      s.streak++;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
      if (s.streak >= 2) {
        const points = Math.min(STREAK_CAP, s.streak);
        this.addBonus(points);
        this.emit({ type: 'streak', count: s.streak, points, x: s.x, y: s.y });
      }
    }
    s.lastFreshLand = s.time;
  }

  private stepProgress(): void {
    const s = this.s;
    const row = this.tower.rows[this.rowIndexAt(s.y + 0.01)];
    if (row.floor > s.floor && s.y >= row.y - 0.01) {
      const before = themeOf(s.floor);
      s.floor = row.floor;
      s.score = s.floor * FLOOR_POINTS + s.bonus;
      const now = themeOf(s.floor);
      if (now !== before) this.emit({ type: 'theme', index: now, floor: s.floor });
    }
    if (s.streak > 0 && s.time - s.lastFreshLand > STREAK_WINDOW) this.endStreak();
  }

  private endStreak(): void {
    const s = this.s;
    if (s.streak >= 2) this.emit({ type: 'streakEnd', count: s.streak });
    s.streak = 0;
  }

  private addBonus(n: number): void {
    this.s.bonus += n;
    this.s.score = this.s.floor * FLOOR_POINTS + this.s.bonus;
  }

  private stepItems(): void {
    const s = this.s;
    const rows = this.tower.rows;
    const c = this.rowIndexAt(s.y);
    for (let i = c; i <= Math.min(rows.length - 1, c + 1); i++) {
      for (const it of rows[i].items) {
        if (s.taken.has(it.id)) continue;
        if (Math.abs(it.x - s.x) > 0.68 || Math.abs(it.y - (s.y - PLAYER_H / 2)) > 0.85) continue;
        s.taken.add(it.id);
        if (it.kind === 'boba') {
          const full = s.hp >= MAX_HP;
          s.bobas++;
          if (full) this.addBonus(FULL_HEAL_POINTS);
          else s.hp++;
          this.emit({ type: 'heal', x: it.x, y: it.y, full, itemId: it.id });
        } else {
          s.bottles++;
          this.addBonus(BOTTLE_POINTS);
          this.emit({ type: 'bottle', x: it.x, y: it.y, itemId: it.id });
        }
      }
    }
  }

  private stepCamera(): void {
    const s = this.s;
    const base = s.time < START_DELAY ? 0 : scrollSpeed(Math.max(s.floor, this.leadFloor));
    const over = Math.max(s.y, this.leadY) - s.camY - FIELD_H * 0.56;
    const target = base + (over > 0 ? Math.min(2.3, over * 1.1) : 0);
    s.camSpeed += (target - s.camSpeed) * Math.min(1, DT * 7);
    s.camY += s.camSpeed * DT;
  }

  private stepCeiling(): void {
    const s = this.s;
    if (s.status !== 'playing') return;
    const clearance = s.y - PLAYER_H - (s.camY + CEILING_TEETH);
    if (clearance <= 0) {
      if (s.invuln <= 0) {
        this.hurt('ceiling', s.floor);
        s.nearCeiling = false;
        if (s.status !== 'playing') return;
        // 壓穿腳下的平台往下掉，給玩家脫身的機會
        s.ghost = s.ground;
        this.leaveGround(null);
        s.vy = Math.max(s.vy, 6);
      } else {
        s.vy = Math.max(s.vy, 2);
        if (s.ground >= 0) {
          s.ghost = s.ground;
          this.leaveGround(null);
        }
      }
    } else if (clearance < 0.5) {
      if (s.invuln <= 0) s.nearCeiling = true;
    } else if (clearance > 1.7 && s.nearCeiling) {
      s.nearCeiling = false;
      s.grazes++;
      this.addBonus(GRAZE_CEILING_POINTS);
      this.emit({ type: 'graze', what: 'ceiling', points: GRAZE_CEILING_POINTS, x: s.x, y: s.y - PLAYER_H });
    }
  }

  /** 踩到對手頭上而彈起 */
  launch(vy: number): void {
    this.leaveGround(null);
    this.s.ghost = -1;
    this.s.vy = vy;
  }

  /** 被踩：穿過腳下的平台往下掉 */
  pushDown(vy: number): void {
    const s = this.s;
    if (s.ground >= 0) s.ghost = s.ground;
    this.leaveGround(null);
    s.vy = Math.max(s.vy, vy);
  }

  private hurt(cause: 'ceiling' | 'spike', floor: number): void {
    const s = this.s;
    s.hp--;
    s.invuln = INVULN;
    s.hits.push({ cause, floor });
    this.endStreak();
    this.emit({ type: 'hurt', cause, x: s.x, y: s.y, hp: s.hp });
    if (s.hp <= 0) this.finish(cause);
  }

  private finish(cause: LoseCause): void {
    const s = this.s;
    s.status = 'over';
    s.cause = cause;
    this.emit({ type: 'over', cause, x: s.x, y: s.y });
  }
}
