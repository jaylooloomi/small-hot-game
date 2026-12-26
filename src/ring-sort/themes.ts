import { SeededRng } from '../engine/prng';

/** 每關的外觀由亂數抽出：配色 × 環形 × 燈光氛圍 × 桿材 × 底座，讓每一關看起來都不同。 */

export type ShapeId = 'smooth' | 'flower' | 'grid' | 'rim' | 'octagon' | 'bead';

export const SHAPES: ReadonlyArray<{ id: ShapeId; name: string }> = [
  { id: 'smooth', name: '圓潤木環' },
  { id: 'flower', name: '花瓣木環' },
  { id: 'grid', name: '格紋木環' },
  { id: 'rim', name: '雙稜木環' },
  { id: 'octagon', name: '八角木環' },
  { id: 'bead', name: '糖果圓珠' },
];

export interface Paint {
  hex: number;
  /** 0 = 亮漆，1 = 金屬漆 */
  metal: number;
}

const p = (hex: number, metal = 0): Paint => ({ hex, metal });

/** 每組 8 色都刻意拉開色相與明度，避免混淆。 */
export const PALETTES: ReadonlyArray<{ name: string; paints: readonly Paint[] }> = [
  {
    name: '經典漆器',
    paints: [
      p(0xc8141c), p(0x1469d8), p(0x2f9a2c), p(0xf0b400),
      p(0xf26411), p(0x7a1a86), p(0xc4c8ce, 0.85), p(0x17181c),
    ],
  },
  {
    name: '工匠金屬',
    paints: [
      p(0xc99a3c, 0.8), p(0xc3c9d1, 0.9), p(0xb51d20), p(0x1b2f8f),
      p(0x5fae2b), p(0x17181c), p(0x5e2416), p(0x2fb0e8),
    ],
  },
  {
    name: '馬卡龍',
    paints: [
      p(0xf59ab5), p(0x86d3c0), p(0xf7cf4a), p(0x8a6fdc),
      p(0xf6efe2), p(0x4f9fe8), p(0xe8662e), p(0x6b4a3a),
    ],
  },
  {
    name: '霓虹派對',
    paints: [
      p(0xff2a7f), p(0x18d8e8), p(0xb6f01c), p(0x7a2cff),
      p(0xff8a12), p(0xf2f4ff), p(0x1238d8), p(0x16161f),
    ],
  },
  {
    name: '復古玩具',
    paints: [
      p(0xd23b2a), p(0x1f7f86), p(0xe9ae3a), p(0xefe3c6),
      p(0x25406e), p(0x7c9a3c), p(0xe58aa0), p(0x4c2a1c),
    ],
  },
  {
    name: '寶石匣',
    paints: [
      p(0xa80f3a, 0.35), p(0x0e8a5a, 0.35), p(0x1540b8, 0.35), p(0xe8a417, 0.6),
      p(0x6f2bb0, 0.35), p(0xe9ecf2, 0.6), p(0x22b8c9, 0.35), p(0xf07a9c, 0.35),
    ],
  },
];

export interface Mood {
  name: string;
  curtain: number;
  key: number;
  keyPower: number;
  fill: number;
  fillPower: number;
  rimLeft: number;
  rimRight: number;
  rimPower: number;
  table: number;
  bokeh: readonly number[];
  bokehPower: number;
}

export const MOODS: readonly Mood[] = [
  {
    name: '黑幕攝影棚', curtain: 0x1d2942, key: 0xfff1dc, keyPower: 520, fill: 0xa9bfe6, fillPower: 0.55,
    rimLeft: 0x9fc4ff, rimRight: 0xffc890, rimPower: 90, table: 0xffffff,
    bokeh: [0x88aaff, 0xffd9a0], bokehPower: 0.12,
  },
  {
    name: '深夜直播間', curtain: 0x2a1550, key: 0xffe6f2, keyPower: 420, fill: 0x8a6cff, fillPower: 0.65,
    rimLeft: 0xff3da5, rimRight: 0x23c8ff, rimPower: 230, table: 0xd8c8ff,
    bokeh: [0xff4fb0, 0x35c8ff, 0x9a6bff], bokehPower: 0.6,
  },
  {
    name: '暖光木工坊', curtain: 0x5a3218, key: 0xffd9a0, keyPower: 560, fill: 0xffcf9a, fillPower: 0.6,
    rimLeft: 0xffa24a, rimRight: 0xffe0b0, rimPower: 120, table: 0xffe2bd,
    bokeh: [0xffb35c, 0xffd98f], bokehPower: 0.5,
  },
  {
    name: '森林舞台', curtain: 0x123c30, key: 0xf6ffe6, keyPower: 500, fill: 0x9fe0c0, fillPower: 0.55,
    rimLeft: 0x8effc0, rimRight: 0xffe28a, rimPower: 120, table: 0xf0ffe6,
    bokeh: [0xc8ff8a, 0x7affc8], bokehPower: 0.4,
  },
  {
    name: '紅絨劇院', curtain: 0x6a0f1c, key: 0xfff0d8, keyPower: 540, fill: 0xffb8a8, fillPower: 0.5,
    rimLeft: 0xffd27a, rimRight: 0xff7a6a, rimPower: 130, table: 0xffe8dc,
    bokeh: [0xffd98a, 0xff9a7a], bokehPower: 0.45,
  },
  {
    name: '清晨陽台', curtain: 0x7d9cb8, key: 0xfffaf0, keyPower: 640, fill: 0xdcecff, fillPower: 1.0,
    rimLeft: 0xffffff, rimRight: 0xffe6c4, rimPower: 80, table: 0xffffff,
    bokeh: [0xffffff, 0xfff0c8], bokehPower: 0.3,
  },
];

export type RodId = 'steel' | 'brass' | 'dowel' | 'iron';
export type BaseId = 'plank' | 'arc' | 'zigzag';

export interface Theme {
  palette: number;
  /** 對應 board 顏色編號的實際漆色 */
  paints: Paint[];
  shape: number;
  /** 每色各自的環形（混搭關卡會不同） */
  shapes: number[];
  mixed: boolean;
  mood: number;
  rod: RodId;
  base: BaseId;
  woodSeed: number;
}

function pickOther(rng: SeededRng, n: number, prev: number | undefined): number {
  const i = rng.int(0, n - (prev === undefined ? 1 : 2));
  return prev !== undefined && i >= prev ? i + 1 : i;
}

/** prev：上一關主題，保證連續兩關的配色、環形、氛圍都不重複。 */
export function rollTheme(rng: SeededRng, colors: number, prev?: Theme): Theme {
  const palette = pickOther(rng, PALETTES.length, prev?.palette);
  const shape = pickOther(rng, SHAPES.length, prev?.shape);
  const mood = pickOther(rng, MOODS.length, prev?.mood);
  const paints = PALETTES[palette].paints.slice();
  for (let i = paints.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [paints[i], paints[j]] = [paints[j], paints[i]];
  }
  const mixed = rng.next() < 0.22;
  const rods: readonly RodId[] = ['steel', 'brass', 'dowel', 'iron'];
  // 桿子多的時候前後錯開會互相遮住，只用直線或弧形
  const bases: readonly BaseId[] = ['plank', 'plank', 'arc', colors <= 5 ? 'zigzag' : 'arc'];
  return {
    palette,
    paints: paints.slice(0, colors),
    shape,
    shapes: Array.from({ length: colors }, (_, i) => (mixed ? (shape + i) % SHAPES.length : shape)),
    mixed,
    mood,
    rod: rods[rng.int(0, rods.length - 1)],
    base: bases[rng.int(0, bases.length - 1)],
    woodSeed: rng.next(),
  };
}

export function themeName(t: Theme): string {
  return `${MOODS[t.mood].name}・${t.mixed ? '混搭木環' : SHAPES[t.shape].name}`;
}
