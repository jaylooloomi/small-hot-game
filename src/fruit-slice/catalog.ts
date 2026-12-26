/** 水果目錄：外形、配色與適合的切法。同一個 family 共用一支著色器。 */
export type CutStyle = 'slices' | 'halves' | 'quarters' | 'chunks';
/** lie：果軸橫躺（切面為橫剖面）；away：果軸朝遠方（切面為縱剖面）；stand：直立。 */
export type Pose = 'lie' | 'away' | 'stand';

export interface FruitKind {
  id: string;
  family: string;
  zh: string;
  en: string;
  /** 外皮主色、外皮次色、果肉主色、果肉次色（sRGB hex） */
  colors: readonly [number, number, number, number];
  juice: number;
  styles: readonly (readonly [CutStyle, Pose])[];
  /** 切片厚度（世界單位） */
  slice: number;
}

const WHEEL = [['slices', 'lie'], ['slices', 'lie'], ['halves', 'lie'], ['quarters', 'lie']] as const;
const LONG = [['halves', 'away'], ['quarters', 'away'], ['slices', 'away']] as const;
const BIG = [['slices', 'lie'], ['quarters', 'lie'], ['chunks', 'lie'], ['halves', 'away']] as const;

export const FRUITS: readonly FruitKind[] = [
  { id: 'watermelon', family: 'watermelon', zh: '西瓜', en: 'Watermelon', colors: [0x7fae3c, 0x123d14, 0xf0263a, 0xff5a5f], juice: 0xff3b4a, styles: BIG, slice: 0.34 },
  { id: 'watermelon-gold', family: 'watermelon', zh: '小玉西瓜', en: 'Yellow Watermelon', colors: [0x8cbb45, 0x1d5220, 0xffc21a, 0xffdf55], juice: 0xffd040, styles: BIG, slice: 0.34 },
  { id: 'orange', family: 'citrus', zh: '柳橙', en: 'Orange', colors: [0xff8a0a, 0xf56a00, 0xff9300, 0xffc02e], juice: 0xffa21f, styles: WHEEL, slice: 0.24 },
  { id: 'blood-orange', family: 'citrus', zh: '血橙', en: 'Blood Orange', colors: [0xf7700f, 0xc92a12, 0xb80f22, 0xf0532a], juice: 0xd0182a, styles: WHEEL, slice: 0.24 },
  { id: 'grapefruit', family: 'citrus', zh: '葡萄柚', en: 'Grapefruit', colors: [0xffb52e, 0xf98a3c, 0xf8484c, 0xff8a78], juice: 0xff6a62, styles: WHEEL, slice: 0.27 },
  { id: 'lemon', family: 'citrus', zh: '黃檸檬', en: 'Lemon', colors: [0xffdc1c, 0xf5c400, 0xfbe04a, 0xfff08a], juice: 0xfff07a, styles: WHEEL, slice: 0.21 },
  { id: 'lime', family: 'citrus', zh: '萊姆', en: 'Lime', colors: [0x4f9a1c, 0x2f7412, 0x9fcf3c, 0xcdea78], juice: 0xc4ec6a, styles: WHEEL, slice: 0.2 },
  { id: 'kiwi', family: 'kiwi', zh: '奇異果', en: 'Kiwi', colors: [0x8a6232, 0x5d3f1c, 0x6fb81a, 0xb9df55], juice: 0x9fd63c, styles: WHEEL, slice: 0.2 },
  { id: 'kiwi-gold', family: 'kiwi', zh: '黃金奇異果', en: 'Golden Kiwi', colors: [0xa57a3e, 0x74501f, 0xf7bf15, 0xffe46a], juice: 0xffd640, styles: WHEEL, slice: 0.2 },
  { id: 'dragon-white', family: 'dragon', zh: '白肉火龍果', en: 'Dragon Fruit', colors: [0xf01f73, 0x8fc63e, 0xf6f4f1, 0xffffff], juice: 0xffd3e6, styles: BIG, slice: 0.26 },
  { id: 'dragon-red', family: 'dragon', zh: '紅肉火龍果', en: 'Red Dragon Fruit', colors: [0xe0175f, 0x7fb53a, 0xc80a62, 0xef2f8a], juice: 0xe0157a, styles: BIG, slice: 0.26 },
  { id: 'strawberry', family: 'strawberry', zh: '草莓', en: 'Strawberry', colors: [0xe8101c, 0xff3a2a, 0xf2303a, 0xffd9cf], juice: 0xff3040, styles: [['halves', 'away'], ['slices', 'away'], ['quarters', 'away'], ['slices', 'lie']], slice: 0.24 },
  { id: 'apple-red', family: 'apple', zh: '紅蘋果', en: 'Red Apple', colors: [0xc40f1c, 0xf0b03a, 0xfdf0c4, 0xf4e09a], juice: 0xfff2c0, styles: LONG, slice: 0.26 },
  { id: 'apple-green', family: 'apple', zh: '青蘋果', en: 'Green Apple', colors: [0x86c226, 0xb8dc4c, 0xf8f8d6, 0xe4eea6], juice: 0xf0fac0, styles: LONG, slice: 0.26 },
  { id: 'pear', family: 'apple', zh: '西洋梨', en: 'Pear', colors: [0xc6ca3c, 0xe2d060, 0xfdf6d8, 0xf0e6b0], juice: 0xfaf5cc, styles: LONG, slice: 0.26 },
  { id: 'avocado', family: 'avocado', zh: '酪梨', en: 'Avocado', colors: [0x2f4a1c, 0x18260f, 0xf1e56e, 0x8fbf35], juice: 0xd8e27a, styles: LONG, slice: 0.24 },
  { id: 'mango', family: 'mango', zh: '愛文芒果', en: 'Mango', colors: [0xf9a81c, 0xdb2a2c, 0xffac08, 0xffcc3a], juice: 0xffb52a, styles: [['slices', 'away'], ['chunks', 'away'], ['halves', 'away'], ['slices', 'lie']], slice: 0.27 },
  { id: 'peach', family: 'peach', zh: '水蜜桃', en: 'Peach', colors: [0xffb765, 0xe2384a, 0xffc552, 0xe03a3e], juice: 0xffcf70, styles: LONG, slice: 0.26 },
  { id: 'pineapple', family: 'pineapple', zh: '鳳梨', en: 'Pineapple', colors: [0xd9901c, 0x5c6b1e, 0xffd32a, 0xffe873], juice: 0xffe04a, styles: [['slices', 'lie'], ['slices', 'lie'], ['chunks', 'lie']], slice: 0.3 },
  { id: 'banana', family: 'banana', zh: '香蕉', en: 'Banana', colors: [0xffd52a, 0x6b4416, 0xfdf0bf, 0xf0d98a], juice: 0xfff3c8, styles: [['slices', 'lie']], slice: 0.24 },
  { id: 'papaya', family: 'papaya', zh: '木瓜', en: 'Papaya', colors: [0xf5a623, 0x5f9a2c, 0xff6a1c, 0xff9340], juice: 0xff8a3a, styles: [['halves', 'away'], ['slices', 'lie'], ['quarters', 'away'], ['slices', 'away']], slice: 0.28 },
  { id: 'cantaloupe', family: 'melon', zh: '哈密瓜', en: 'Cantaloupe', colors: [0x9da565, 0xddd2a6, 0xff9a38, 0xffb860], juice: 0xffb45c, styles: BIG, slice: 0.3 },
  { id: 'honeydew', family: 'melon', zh: '綠肉網紋洋香瓜', en: 'Musk Melon', colors: [0x7f9f58, 0xd6dcb4, 0xbfe07a, 0xdcf0a4], juice: 0xdcf0a0, styles: BIG, slice: 0.3 },
  { id: 'pomegranate', family: 'pomegranate', zh: '紅石榴', en: 'Pomegranate', colors: [0xc3222c, 0xe8743c, 0xc70a26, 0xfff0c8], juice: 0xd01030, styles: [['halves', 'away'], ['halves', 'lie'], ['quarters', 'lie']], slice: 0.4 },
  { id: 'fig', family: 'fig', zh: '無花果', en: 'Fig', colors: [0x3f1c46, 0x7f8f4a, 0xd8304a, 0xffc7a0], juice: 0xe85a6a, styles: LONG, slice: 0.22 },
  { id: 'mangosteen', family: 'mangosteen', zh: '山竹', en: 'Mangosteen', colors: [0x4a1230, 0x2c0a1e, 0xfffdf8, 0xe9e4da], juice: 0xf4d8e4, styles: [['halves', 'lie'], ['slices', 'lie']], slice: 0.36 },
  { id: 'guava', family: 'guava', zh: '紅心芭樂', en: 'Pink Guava', colors: [0x9ccc3f, 0xd8df74, 0xfb6f78, 0xffb0a4], juice: 0xff9a9c, styles: WHEEL, slice: 0.24 },
];
