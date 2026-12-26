import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Resistance, residual thickness, rupture strain, lateral expansion.
export const response = {
  juicy: [0.32, 0.08, 0.48, 0.58],
  brittle: [0.74, 0.1, 0.12, 0.08],
  elastic: [0.62, 0.23, 2, 0.56],
  fold: [0.86, 0.14, 2, 0.17],
  soft: [0.38, 0.1, 2, 0.45],
  hard: [0.97, 0.15, 0.24, 0.12],
};
export type Kind = keyof typeof response;
export const categories = ['蔬果', '點心', '運動與玩具', '居家用品', '工坊'];
type Recipe = [string, Kind, number, () => void];
const parts: T.BufferGeometry[] = [];
const red = 0xe92721,
  cream = 0xffebbc,
  white = 0xf6f5ed,
  green = 0x56ac32,
  blue = 0x187ada,
  gold = 0xffb000,
  brown = 0x873e1e,
  black = 0x232531,
  silver = 0xb3bfca,
  pink = 0xfe70a8;
function add(g: T.BufferGeometry, c: number, x = 0, y = 0, z = 0) {
  const a = g.index ? g.toNonIndexed() : g;
  a.deleteAttribute('uv');
  const colors = new T.BufferAttribute(
    new Float32Array(a.attributes.position.count * 3),
    3,
  );
  const color = new T.Color(c);
  for (let i = 0; i < colors.count; i++)
    colors.setXYZ(i, color.r, color.g, color.b);
  a.setAttribute('color', colors);
  a.translate(x, y, z);
  parts.push(a);
  return a;
}
function ball(c: number, w = 1, h = w, d = w, x = 0, y = 0, z = 0) {
  return add(new T.SphereGeometry(1, 28, 20).scale(w, h, d), c, x, y, z);
}
function tube(
  c: number,
  r: number,
  h: number,
  y = 0,
  x = 0,
  z = 0,
  top = r,
  n = 36,
) {
  return add(new T.CylinderGeometry(top, r, h, n, 12), c, x, y, z);
}
function block(
  c: number,
  w: number,
  h: number,
  d: number,
  y = 0,
  x = 0,
  z = 0,
) {
  return add(new RoundedBoxGeometry(w, h, d, 3, 0.06), c, x, y, z);
}
function ring(
  c: number,
  r: number,
  t: number,
  y = 0,
  angle = Math.PI / 2,
  x = 0,
  z = 0,
) {
  return add(new T.TorusGeometry(r, t, 10, 48).rotateX(angle), c, x, y, z);
}
function stack(colors: number[], count: number, w = 1.8, h = 0.16, d = 1.45) {
  for (let i = 0; i < count; i++)
    block(colors[i % colors.length], w, h, d, i * h).rotateY(
      Math.sin(i) * 0.018,
    );
}
function stem(y: number) {
  tube(brown, 0.045, 0.28, y);
  ball(green, 0.25, 0.047, 0.13, 0.19, y + 0.06);
}
function bottle(c: number) {
  tube(c, 0.54, 1.38);
  tube(c, 0.54, 0.4, 0.89, 0, 0, 0.22);
  tube(c, 0.22, 0.36, 1.27);
  tube(gold, 0.25, 0.14, 1.5);
}
function can(c: number) {
  tube(c, 0.66, 1.95);
  for (const y of [-0.98, 0.98]) {
    tube(silver, 0.64, 0.06, y);
    ring(silver, 0.62, 0.035, y);
  }
  ring(white, 0.66, 0.043, 0.54);
  ring(white, 0.66, 0.043, -0.54);
  ball(white, 0.33, 0.33, 0.07, 0, 0, 0.64);
}
function wheel(c: number) {
  ring(black, 0.75, 0.26, 0, 0);
  tube(c, 0.55, 0.4).rotateX(Math.PI / 2);
  tube(black, 0.18, 0.46).rotateX(Math.PI / 2);
}
export const recipes: Recipe[] = [
  [
    '西瓜',
    'juicy',
    0xdf292b,
    () => {
      const skin = add(
        new T.SphereGeometry(1, 128, 40).scale(1, 0.89, 1),
        0x74ac30,
      );
      const { position, color } = skin.attributes;
      for (let i = 0; i < position.count; i++) {
        const angle = Math.atan2(position.getZ(i), position.getX(i));
        const y = position.getY(i);
        const band = Math.cos(
          11 * angle +
            Math.sin(17 * y) * 0.32 +
            Math.sin(angle * 33 + y * 25) * 0.25,
        );
        const tint = new T.Color(
          band > 0.4 ? 0x175528 : band > 0.05 ? 0x39732b : 0x70af36,
        );
        color.setXYZ(i, tint.r, tint.g, tint.b);
      }
    },
  ],
  [
    '紅蘋果',
    'juicy',
    cream,
    () => {
      for (let i = 0; i < 5; i++)
        ball(red, 0.68, 0.8, 0.68, 0.27).rotateY(i * 1.257);
      stem(0.84);
    },
  ],
  [
    '柳橙',
    'juicy',
    0xffaf12,
    () => {
      ball(0xff8000);
      tube(green, 0.13, 0.045, 1);
    },
  ],
  [
    '番茄',
    'juicy',
    red,
    () => {
      for (let i = 0; i < 7; i++) {
        ball(red, 0.6, 0.71, 0.6, 0.38).rotateY(i * 0.898);
        ball(green, 0.26, 0.04, 0.085, 0.18, 0.71).rotateY(i * 0.898);
      }
    },
  ],
  [
    '南瓜',
    'juicy',
    0xfa9d13,
    () => {
      for (let i = 0; i < 10; i++)
        ball(0xf8720c, 0.4, 0.76, 0.54, 0.6).rotateY(i * 0.628);
      tube(0x53672e, 0.14, 0.42, 0.8);
    },
  ],
  [
    '葡萄串',
    'juicy',
    0x912a99,
    () => {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 6; j++)
          ball(0x7931a6, 0.34, 0.36, 0.34, 0.32 + i * 0.09, i * 0.53).rotateY(
            j * 1.047 + i * 0.6,
          );
      stem(1.55);
    },
  ],
  [
    '草莓',
    'juicy',
    red,
    () => {
      tube(red, 0.17, 1.1, 0, 0, 0, 0.76);
      ball(red, 0.76, 0.43, 0.76, 0, 0.54);
      for (let i = 0; i < 18; i++)
        ball(cream, 0.035, 0.06, 0.035, 0.74, 0.49).rotateY(i * 0.349);
      tube(green, 0.35, 0.1, 0.96);
    },
  ],
  [
    '檸檬',
    'juicy',
    0xffe043,
    () => {
      ball(0xffd400, 1, 0.69, 0.7);
      ball(0xffd400, 1.1, 0.22, 0.22);
    },
  ],
  [
    '水梨',
    'juicy',
    cream,
    () => {
      ball(0xc7d52b, 0.83, 0.76, 0.83);
      ball(0xc7d52b, 0.55, 0.77, 0.55, 0, 0.55);
      stem(1.37);
    },
  ],
  [
    '椰子',
    'hard',
    white,
    () => {
      ball(0x77412a);
      for (let i = -1; i <= 1; i++)
        ball(black, 0.09, 0.09, 0.09, i * 0.22, 0.24, 0.93);
    },
  ],
  [
    '彩虹千層蛋糕',
    'soft',
    pink,
    () => {
      stack(
        [
          0xb991ff,
          cream,
          0x55cce7,
          cream,
          green,
          cream,
          gold,
          cream,
          pink,
          white,
        ],
        10,
      );
      for (let i = -1; i <= 1; i++) ball(red, 0.17, 0.17, 0.17, i * 0.48, 1.65);
    },
  ],
  [
    '甜甜圈',
    'soft',
    brown,
    () => {
      ring(0xce762f, 0.67, 0.34);
      ring(pink, 0.67, 0.32, 0.1);
      for (let i = 0; i < 24; i++)
        block(i % 2 ? white : gold, 0.12, 0.04, 0.05, 0.42, 0.66).rotateY(
          i * 0.262,
        );
    },
  ],
  [
    '漢堡',
    'soft',
    gold,
    () => {
      ball(0xdf8923, 1, 0.44, 1, 0, 0.49);
      tube(green, 1, 0.09, 0.21);
      block(gold, 1.62, 0.09, 1.62, 0.11);
      tube(0x562a1f, 1, 0.33, -0.1);
      tube(0xe99038, 0.97, 0.33, -0.43);
    },
  ],
  [
    '巧克力磚',
    'brittle',
    brown,
    () => {
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          block(0x562612, 0.64, 0.42, 0.64, 0, i * 0.66, j * 0.66);
    },
  ],
  ['雞蛋', 'brittle', gold, () => ball(cream, 0.73, 1, 0.73)],
  [
    '布丁',
    'soft',
    gold,
    () => {
      tube(0xffd15c, 0.9, 1, 0, 0, 0, 0.63);
      tube(brown, 0.64, 0.13, 0.56);
    },
  ],
  [
    '棉花糖',
    'elastic',
    white,
    () => {
      for (let i = 0; i < 4; i++)
        tube(i % 2 ? pink : white, 0.41, 0.94, 0, 0.59).rotateY(
          (i * Math.PI) / 2,
        );
    },
  ],
  [
    '馬卡龍',
    'brittle',
    pink,
    () => {
      for (let i = 0; i < 3; i++) {
        tube(cream, 0.72, 0.14, i * 0.64);
        for (const s of [-1, 1])
          ball(
            [green, pink, gold][i],
            0.78,
            0.17,
            0.78,
            0,
            i * 0.64 + s * 0.16,
          );
      }
    },
  ],
  [
    '鬆餅塔',
    'soft',
    cream,
    () => {
      for (let i = 0; i < 7; i++) tube(0xce7932, 0.92, 0.21, i * 0.21);
      block(gold, 0.49, 0.13, 0.43, 1.43);
    },
  ],
  ['冰塊', 'brittle', 0x98e4ff, () => block(0xbcefff, 1, 1, 1)],
  [
    '籃球',
    'elastic',
    0xec7122,
    () => {
      ball(0xe96311);
      for (let i = 0; i < 3; i++)
        ring(black, 1, 0.019, 0, 0).rotateY(i * 1.047);
      ring(black, 1, 0.02);
    },
  ],
  [
    '網球',
    'elastic',
    0xbad62c,
    () => {
      ball(0xbad62c);
      for (const s of [-1, 1]) ring(white, 0.84, 0.035, s * 0.54).rotateZ(0.52);
    },
  ],
  [
    '撞球八號球',
    'brittle',
    black,
    () => {
      ball(black);
      ball(white, 0.4, 0.4, 0.08, 0, 0, 0.96);
      for (const s of [-1, 1]) ring(black, 0.107, 0.03, s * 0.107, 0, 0, 1.04);
    },
  ],
  [
    '浮水圈',
    'elastic',
    red,
    () => {
      ring(red, 0.72, 0.29);
      for (let i = 0; i < 4; i++)
        add(
          new T.TorusGeometry(0.72, 0.3, 12, 8, 0.37).rotateX(1.57),
          white,
        ).rotateY(i * 1.57);
    },
  ],
  [
    '積木',
    'hard',
    red,
    () => {
      block(red, 2, 0.67, 1);
      for (let i = 0; i < 4; i++)
        for (const z of [-0.24, 0.24])
          tube(red, 0.16, 0.16, 0.41, i * 0.49 - 0.735, z);
    },
  ],
  [
    '大骰子',
    'hard',
    white,
    () => {
      block(white, 1, 1, 1);
      ball(red, 0.14, 0.14, 0.02, 0, 0, 0.5);
      for (const s of [-1, 1]) {
        ball(black, 0.075, 0.02, 0.075, 0.22 * s, 0.5, 0.22 * s);
        for (const t of [-1, 1])
          ball(black, 0.02, 0.075, 0.075, 0.5, 0.22 * s, 0.22 * t);
      }
    },
  ],
  [
    '魔術方塊',
    'hard',
    blue,
    () => {
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (let k = -1; k <= 1; k++)
            block(
              [green, red, blue, gold, white, 0xff6811][
                (i * 2 + j * 3 + k + 12) % 6
              ],
              0.6,
              0.6,
              0.6,
              i * 0.62,
              j * 0.62,
              k * 0.62,
            );
    },
  ],
  [
    '小黃鴨',
    'elastic',
    gold,
    () => {
      ball(gold, 1, 0.56, 0.68);
      ball(gold, 0.52, 0.52, 0.52, 0.39, 0.67);
      ball(0xff6000, 0.36, 0.11, 0.29, 0.91, 0.58);
      for (const s of [-1, 1])
        ball(black, 0.07, 0.07, 0.07, 0.61, 0.78, s * 0.46);
    },
  ],
  [
    '玩具車',
    'hard',
    blue,
    () => {
      block(blue, 2, 0.49, 1);
      block(0x405d77, 1.16, 0.46, 0.96, 0.43);
      for (const x of [-0.62, 0.62])
        for (const z of [-0.49, 0.49]) {
          ball(black, 0.32, 0.32, 0.14, x, -0.24, z);
          ball(silver, 0.16, 0.16, 0.15, x, -0.24, z);
        }
    },
  ],
  [
    '彈力球',
    'elastic',
    pink,
    () => {
      ball(pink);
      ring(white, 1, 0.04).rotateZ(0.52);
      ring(white, 1, 0.04).rotateZ(-0.52);
    },
  ],
  ['影印紙堆', 'fold', white, () => stack([white, 0xe2e7ef], 32, 2, 0.055)],
  [
    '洗碗海綿',
    'elastic',
    gold,
    () => {
      block(gold, 2, 0.68, 1.34);
      block(0x007953, 2, 0.18, 1.34, 0.42);
    },
  ],
  ['汽水罐', 'fold', red, () => can(red)],
  ['玻璃瓶', 'brittle', 0x17b892, () => bottle(0x17b892)],
  [
    '馬克杯',
    'brittle',
    white,
    () => {
      tube(white, 0.67, 1.34);
      tube(brown, 0.61, 0.02, 0.675);
      ring(white, 0.4, 0.1, 0, 0, 0.71);
    },
  ],
  [
    '衛生紙捲',
    'fold',
    white,
    () => {
      tube(white, 0.89, 1.46);
      tube(brown, 0.3, 0.02, 0.74);
      tube(black, 0.25, 0.03, 0.74);
    },
  ],
  [
    '精裝書疊',
    'fold',
    cream,
    () => stack([blue, cream, red, cream, green, cream, brown], 7),
  ],
  [
    '肥皂',
    'soft',
    pink,
    () => {
      block(pink, 1.75, 0.68, 1.12);
      ball(white, 0.44, 0.025, 0.23, 0, 0.34);
    },
  ],
  [
    '花盆',
    'brittle',
    0xc96534,
    () => {
      tube(0xc96534, 0.57, 1.25, 0, 0, 0, 0.85);
      tube(0xe28353, 0.93, 0.23, 0.59);
      tube(0x472a1d, 0.8, 0.03, 0.71);
    },
  ],
  [
    '手機',
    'hard',
    black,
    () => {
      block(silver, 1, 1.95, 0.15);
      block(black, 0.96, 1.92, 0.14, 0, 0, 0.025);
      block(blue, 0.87, 1.71, 0.05, 0, 0, 0.087);
      ball(black, 0.12, 0.04, 0.02, 0, 0.8, 0.113);
    },
  ],
  ['輪胎', 'elastic', black, () => wheel(silver)],
  [
    '紅磚',
    'brittle',
    0xb74225,
    () => {
      block(0xbc4c32, 2, 0.74, 1);
      for (let i = -1; i <= 1; i++) tube(0x481f17, 0.24, 0.02, 0.37, i * 0.61);
    },
  ],
  [
    '六角螺帽',
    'hard',
    silver,
    () => {
      tube(silver, 1, 0.93, 0, 0, 0, 1, 6);
      tube(black, 0.46, 0.02, 0.47);
    },
  ],
  [
    '木箱',
    'fold',
    brown,
    () => {
      block(0xbf7737, 1.65, 1.65, 1.65);
      for (let i = 0; i < 4; i++) {
        block(brown, 1.66, 0.14, 0.12, 0.75, 0, 0.84).rotateZ(i * 1.57);
      }
      block(brown, 2, 0.16, 0.1, 0, 0, 0.84).rotateZ(0.785);
    },
  ],
  [
    '彈簧',
    'elastic',
    silver,
    () => {
      const path = Array.from(
        { length: 180 },
        (_, i) =>
          new T.Vector3(
            0.65 * Math.cos(i * 0.25),
            i * 0.011,
            0.65 * Math.sin(i * 0.25),
          ),
      );
      add(
        new T.TubeGeometry(new T.CatmullRomCurve3(path), 180, 0.067, 8),
        silver,
      );
    },
  ],
  [
    '油桶',
    'fold',
    blue,
    () => {
      tube(blue, 0.77, 2);
      for (const y of [-1, -0.42, 0.42, 1]) ring(silver, 0.77, 0.055, y);
    },
  ],
  [
    '陶瓷磚疊',
    'brittle',
    white,
    () => stack([white, 0x94acc9], 8, 1.9, 0.11, 1.9),
  ],
  [
    '交通錐',
    'elastic',
    0xff6011,
    () => {
      block(black, 1.7, 0.16, 1.7, -0.98);
      tube(0xff6011, 0.72, 1.94, 0, 0, 0, 0.1);
      tube(white, 0.39, 0.32, 0.26, 0, 0, 0.29);
    },
  ],
  ['金屬水管', 'fold', silver, () => ring(silver, 0.66, 0.29, 0, 0)],
  [
    '螺栓',
    'hard',
    silver,
    () => {
      tube(silver, 0.33, 1.62);
      tube(silver, 0.61, 0.41, 0.98, 0, 0, 0.61, 6);
      for (let i = 0; i < 10; i++) ring(silver, 0.33, 0.05, i * 0.14 - 0.75);
    },
  ],
];
export function createProp(index: number) {
  parts.length = 0;
  recipes[index][3]();
  const geometry = mergeGeometries(parts)!;
  parts.length = 0;
  return geometry;
}
