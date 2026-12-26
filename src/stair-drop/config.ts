import type { PlatformKind } from './types';

/** 所有手感與難度參數集中在這裡，方便調校。 */
export const DT = 1 / 120;

export const FIELD_W = 9;
export const FIELD_H = 13.5;

export const PLAYER_HALF = 0.34;
export const PLAYER_H = 1.12;

export const RUN_SPEED = 6.3;
export const GROUND_ACCEL = 62;
export const GROUND_BRAKE = 70;
export const AIR_ACCEL = 40;
export const AIR_BRAKE = 24;
export const GRAVITY = 23;
export const MAX_FALL = 10;

/** 站立時腳可懸空的量（只要還有這麼多就不會掉） */
export const STAND_TOL = 0.14;
/** 落地時的寬容：差這麼多仍算踩到，並往內輕推 */
export const LAND_TOL = 0.27;
/** 尖刺判定比看到的窄 */
export const SPIKE_SHRINK = 0.16;

export const BOUNCE_VY = -9.6;
export const CONVEYOR_SPEED = 2.5;
export const CRUMBLE_TIME = 0.6;
/** 雙人對戰時碎板重生所需秒數 */
export const REGROW_TIME = 2;
/** 翻板：週期中最後這段時間是打開的；之前 FLIP_WARN 秒會抖動 */
export const FLIP_OPEN = 0.95;
export const FLIP_WARN = 0.55;

export const CEILING_TEETH = 0.55;
export const MAX_HP = 5;
export const INVULN = 1.2;

export const FLOOR_POINTS = 10;
export const BOTTLE_POINTS = 5;
export const FULL_HEAL_POINTS = 20;
export const STREAK_WINDOW = 1.2;
export const STREAK_CAP = 10;
export const GRAZE_SPIKE_POINTS = 8;
export const GRAZE_CEILING_POINTS = 12;
export const DIVE_POINTS = 6;

export const THEME_FLOORS = 25;
export const THEME_COUNT = 5;
export const FIRST_ROW_Y = 4.6;
export const START_DELAY = 1.0;

export const INTRO_FLOOR: Record<Exclude<PlatformKind, 'normal'>, number> = {
  conveyor: 6,
  spike: 11,
  crumble: 16,
  bounce: 28,
  moving: 38,
  flip: 52,
};

export function difficulty(floor: number): number {
  return 1 - Math.exp(-Math.max(0, floor) / 70);
}

export function scrollSpeed(floor: number): number {
  return 2 + 2.2 * difficulty(floor);
}

/** 由靜止自由落下 h 所需秒數（含終端速度） */
export function fallTime(h: number): number {
  const tCap = MAX_FALL / GRAVITY;
  const hCap = 0.5 * GRAVITY * tCap * tCap;
  return h <= hCap ? Math.sqrt((2 * h) / GRAVITY) : tCap + (h - hCap) / MAX_FALL;
}

export function themeOf(floor: number): number {
  return Math.floor(Math.max(0, floor - 1) / THEME_FLOORS) % THEME_COUNT;
}
