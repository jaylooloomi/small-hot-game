/** 各樓層主題的色彩與招牌。背景一律降彩度、降對比，讓平台保持最亮最清楚。 */
export interface ThemeLook {
  sky: string;
  fog: number;
  hemiSky: number;
  hemiGround: number;
  hemi: number;
  sun: number;
  sunI: number;
  wall: number;
  wall2: number;
  column: number;
  columnTrim: number;
}

export const THEMES: ThemeLook[] = [
  { sky: 'linear-gradient(#f0a878,#8d6a94 60%,#4a4672)', fog: 0x9a7590, hemiSky: 0xffe2c4, hemiGround: 0x6a5a86, hemi: 2.3, sun: 0xffc48a, sunI: 1.7, wall: 0xa98791, wall2: 0x8f6f82, column: 0x7c5b6d, columnTrim: 0xc89a86 },
  { sky: 'linear-gradient(#1c2350,#3a2a63 60%,#5b2d5e)', fog: 0x2b2856, hemiSky: 0xc9c4ff, hemiGround: 0x7a3c5a, hemi: 2.2, sun: 0xffc27a, sunI: 1.5, wall: 0x3b386c, wall2: 0x322f5e, column: 0x2a2750, columnTrim: 0xd9654f },
  { sky: 'linear-gradient(#e9cdd2,#c9a3b8 60%,#9b7aa0)', fog: 0xb394ad, hemiSky: 0xffffff, hemiGround: 0xb08aa6, hemi: 2.3, sun: 0xfff0dc, sunI: 1.5, wall: 0xb79ab0, wall2: 0xa78aa3, column: 0x8d7090, columnTrim: 0xd9b15c },
  { sky: 'linear-gradient(#21343d,#2c4a50 60%,#1c2c33)', fog: 0x2c464d, hemiSky: 0xd4f5f0, hemiGround: 0x3d5560, hemi: 2.1, sun: 0xe2fff2, sunI: 1.4, wall: 0x456068, wall2: 0x3b545c, column: 0x2e434a, columnTrim: 0xd9b23a },
  { sky: 'linear-gradient(#5a2436,#7c3a3a 60%,#b5643f)', fog: 0x5e2e3c, hemiSky: 0xffd9b8, hemiGround: 0x8a3a3a, hemi: 2.2, sun: 0xffb070, sunI: 1.7, wall: 0x6f4150, wall2: 0x5f3646, column: 0x4a2a3a, columnTrim: 0xb77a48 },
];

/** 招牌圖集：背景用的趣味招牌，皆為通用詞，無真實店名 */
export interface SignSpec {
  text: string;
  bg: string;
  fg: string;
  vertical?: boolean;
}

export const SIGNS: SignSpec[][] = [
  [
    { text: '修改衣服', bg: '#35634f', fg: '#f6e7c8', vertical: true },
    { text: '房屋出租', bg: '#b8433d', fg: '#fff0c9' },
    { text: '家庭理髮', bg: '#3b5d94', fg: '#f2ecdf', vertical: true },
    { text: '請勿停車', bg: '#e9dfc7', fg: '#a8322d' },
  ],
  [
    { text: '香酥雞排', bg: '#b63a35', fg: '#ffe88a', vertical: true },
    { text: '珍珠奶茶', bg: '#2f7a66', fg: '#fff3c4' },
    { text: '臭豆腐', bg: '#5b3b8c', fg: '#ffd8f0', vertical: true },
    { text: '撈金魚', bg: '#205f9c', fg: '#ffe9a8' },
  ],
  [
    { text: '週年慶', bg: '#b03a55', fg: '#fff1d6', vertical: true },
    { text: '全館五折', bg: '#8e2f4c', fg: '#ffe39a' },
    { text: '美食街', bg: '#6a5a8f', fg: '#fff3df', vertical: true },
    { text: '手扶梯', bg: '#4f7d88', fg: '#f4fbff' },
  ],
  [
    { text: '出口', bg: '#1f7a4e', fg: '#eafff2' },
    { text: '車位已滿', bg: '#8f2d2d', fg: '#ffd9c2' },
    { text: '減速慢行', bg: '#c79a22', fg: '#2c2a22' },
    { text: '機車停車', bg: '#2b5a86', fg: '#eaf6ff', vertical: true },
  ],
  [
    { text: '湯', bg: '#7d2b33', fg: '#ffe6c4' },
    { text: '溫泉蛋', bg: '#a35a2c', fg: '#fff2cf', vertical: true },
    { text: '小心地滑', bg: '#c79a22', fg: '#2c2220' },
    { text: '男湯女湯', bg: '#35506f', fg: '#f5ead8', vertical: true },
  ],
];
