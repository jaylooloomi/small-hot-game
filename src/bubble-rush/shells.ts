import { rngFor, shuffled } from './levels';

export type ShellShape = 'pad' | 'bear' | 'frog' | 'cat' | 'dino' | 'bunny' | 'robot';
export type Mood = 'day' | 'sunset' | 'night';

export interface ShellDesign {
  shape: ShellShape;
  /** 機殼、矽膠（泡泡＋面板＋小按鈕）、配件色 */
  body: number;
  silicone: number;
  accent: number;
  /** 機身比例的小亂數，-1..1 */
  widthJitter: number;
  heightJitter: number;
  mood: Mood;
  cloth: readonly [string, string];
  propSeed: number;
}

export interface LedPair {
  hue: number;
  core: number;
  rim: number;
}

const SHAPES: readonly ShellShape[] = ['pad', 'bear', 'frog', 'cat', 'dino', 'bunny', 'robot'];

/** [body, silicone, accent] */
const PALETTES: readonly (readonly [number, number, number])[] = [
  [0xf3f1f4, 0x7cc62f, 0x74c32a], // 影片同款：白殼綠矽膠
  [0xffe08a, 0xe08a3c, 0xc96f2a], // 影片封面：奶油黃＋焦糖
  [0xa9d8b0, 0xff9aa8, 0x78b98a], // 影片背景：薄荷＋粉紅
  [0xffc4d6, 0xfff0f3, 0xff7fa6],
  [0x9fd3f5, 0xffd34d, 0x4a9fdc],
  [0x3a3f4d, 0x59d0c4, 0xffb13d],
  [0xff8f6b, 0xffe9c9, 0xd9573a],
  [0xcdb8f2, 0x8be0c0, 0x9a7ee0],
  [0xfff3df, 0xe8536b, 0xc93a55],
  [0x5cb8a7, 0xfff0a8, 0x2f8a7b],
];

const CLOTHS: readonly (readonly [string, string])[] = [
  ['#f0ede8', '#9a9a9c'], ['#fbf1e2', '#d9a679'], ['#eef4f2', '#7fa8a1'],
  ['#fdeeee', '#d98f97'], ['#eaf0f7', '#7d97bb'], ['#f5f2e4', '#a9b07a'],
];

const LEDS: readonly LedPair[] = [
  { hue: 12, core: 0xff7a1a, rim: 0xff1e08 },
  { hue: 190, core: 0x35e4ff, rim: 0x0090ff },
  { hue: 320, core: 0xff62c8, rim: 0xff0d86 },
  { hue: 48, core: 0xffdf3a, rim: 0xff9800 },
  { hue: 275, core: 0xb877ff, rim: 0x7420ff },
  { hue: 130, core: 0x5dff6a, rim: 0x00c94a },
];

export function hueOf(hex: number): number {
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (d < 1e-6) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

export function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
}

/** LED 一定挑跟矽膠底色反差夠大的顏色，亮／暗才一眼分得出來。 */
export function ledFor(silicone: number, roll: number, classic: boolean): LedPair {
  if (classic) return LEDS[0];
  const base = hueOf(silicone);
  const options = LEDS.filter((l) => hueDistance(l.hue, base) >= 50);
  return options[Math.min(options.length - 1, Math.floor(roll * options.length))];
}

/** 地雷燈固定用跟 LED 反差最大的藍或紅，另外還有 ✕ 記號（不只靠顏色）。 */
export function trapLedFor(led: LedPair): LedPair {
  return hueDistance(led.hue, 225) >= 90 ? { hue: 225, core: 0x3f7dff, rim: 0x1030ff } : { hue: 0, core: 0xff3b30, rim: 0xd00012 };
}

/** 洗牌袋：每輪用完所有項目才重洗，且跨輪不連續重複。 */
function fromBag<T>(items: readonly T[], seed: number, salt: number, index: number): T {
  const n = items.length;
  const bag = (cycle: number): T[] => shuffled(items, rngFor(seed, salt, cycle));
  const cycle = Math.floor(index / n);
  const cur = bag(cycle);
  // 以「換掉首項」避免跨輪重複；n >= 3 時不會動到尾項，因此可用未修正的前一輪尾項比較
  if (cycle > 0 && bag(cycle - 1)[n - 1] === cur[0]) [cur[0], cur[1]] = [cur[1], cur[0]];
  return cur[index % n];
}

export function designShell(seed: number, index: number, classicFirst: boolean): ShellDesign {
  const rng = rngFor(seed, 77, index);
  if (classicFirst && index === 0) {
    const [body, silicone, accent] = PALETTES[0];
    return { shape: 'pad', body, silicone, accent, widthJitter: 0, heightJitter: 0, mood: 'day', cloth: CLOTHS[0], propSeed: seed };
  }
  const [body, silicone, accent] = fromBag(PALETTES, seed, 1, index);
  return {
    shape: fromBag(SHAPES, seed, 2, index),
    body, silicone, accent,
    widthJitter: rng.range(-1, 1),
    heightJitter: rng.range(-1, 1),
    mood: fromBag(['day', 'sunset', 'night'] as const, seed, 3, index),
    cloth: fromBag(CLOTHS, seed, 4, index),
    propSeed: rng.int(1, 0x7fffffff),
  };
}
