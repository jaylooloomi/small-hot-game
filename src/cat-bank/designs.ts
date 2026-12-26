import type { SeededRng } from '../engine/prng';

export const HOUSE_STYLES = ['cottage', 'castle', 'mushroom', 'cat'] as const;
export type HouseStyle = (typeof HOUSE_STYLES)[number];

export interface HouseTheme {
  /** 屋頂、底座、門 */
  main: number;
  /** 牆面 */
  wall: number;
  /** 窗框、導軌、按鈕 */
  trim: number;
  /** 投幣台貼紙底色與字色 */
  tray: string;
  ink: string;
  /** 房間背景牆 */
  backdrop: number;
}

export const HOUSE_THEMES = {
  lime: { main: 0x6fb80f, wall: 0xf4f1e8, trim: 0xf7f4ec, tray: '#e8501e', ink: '#ffd24a', backdrop: 0xe9c988 },
  pink: { main: 0xee5fa7, wall: 0xf3d9ab, trim: 0xfff4ea, tray: '#c22a78', ink: '#ffe17a', backdrop: 0xe8cf9a },
  sky: { main: 0x2f8fdc, wall: 0xf3f5f7, trim: 0xffffff, tray: '#f2a81d', ink: '#fff6d8', backdrop: 0xf0c9a4 },
  grape: { main: 0x7d55c7, wall: 0xeee6f7, trim: 0xfffaf0, tray: '#f0793a', ink: '#fff0a8', backdrop: 0xe6d3a0 },
  tangerine: { main: 0xef7d1a, wall: 0xfbeed3, trim: 0xfffaf0, tray: '#1f7f8c', ink: '#ffe28a', backdrop: 0xa9cdc9 },
  cherry: { main: 0xcf2f35, wall: 0xf6ead6, trim: 0xfffaf0, tray: '#23624b', ink: '#ffdc7a', backdrop: 0xc4d3b4 },
  mint: { main: 0x2fae8f, wall: 0xfdeeea, trim: 0xffffff, tray: '#e65a6d', ink: '#fff0b0', backdrop: 0xf2c6bb },
  midnight: { main: 0x2c4178, wall: 0xdfe5f0, trim: 0xf2cf6b, tray: '#b8872a', ink: '#fff3c4', backdrop: 0xc3b9d8 },
} as const satisfies Record<string, HouseTheme>;
export type ThemeName = keyof typeof HOUSE_THEMES;
export const THEME_NAMES = Object.keys(HOUSE_THEMES) as ThemeName[];

export interface HouseDesign {
  style: HouseStyle;
  theme: ThemeName;
}

/** 隨機抽一棟；有上一棟時，造型與顏色保證「兩個都不同」。 */
export function pickDesign(rng: SeededRng, previous: HouseDesign | null): HouseDesign {
  const pick = <T,>(all: readonly T[], avoid?: T): T => {
    const pool = all.filter((v) => v !== avoid);
    return pool[rng.int(0, pool.length - 1)];
  };
  return { style: pick(HOUSE_STYLES, previous?.style), theme: pick(THEME_NAMES, previous?.theme) };
}

/** 驗證網址參數或儲存內容；不認得的值回傳 undefined。 */
export function parseStyle(v: string | null | undefined): HouseStyle | undefined {
  return HOUSE_STYLES.find((s) => s === v);
}

export function parseTheme(v: string | null | undefined): ThemeName | undefined {
  return THEME_NAMES.find((s) => s === v);
}
