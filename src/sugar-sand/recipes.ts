import { Sketch } from './sketch';
import { Sand } from './sand';

type XY = [number, number];
const pi = Math.PI;
const arc = (x: number, y: number, rx: number, ry: number, a = 0, b = 2 * pi): XY[] =>
  Array.from({ length: 61 }, (_, i) => {
    const t = a + ((b - a) * i) / 60;
    return [x + rx * Math.cos(t), y + ry * Math.sin(t)];
  });

export const menu = ['草莓蛋糕', '焦糖布丁', '三色糰子', '薄荷甜筒'];
export function recipe(id: number) {
  const sketch = new Sketch(),
    sand = new Sand();
  function line(tint: number, width: number, points: XY[]) {
    const [x, y] = points[0];
    sketch.begin(sand, { x, y }, width, tint);
    for (const [x, y] of points.slice(1)) sketch.move(sand, { x, y });
    sketch.finish();
  }
  const face = (x: number, y: number, size: number) => {
    for (const side of [-1, 1]) {
      line(4, 10 * size, [
        [x + side * 63 * size, y],
        [x + side * 63 * size, y + 6 * size],
      ]);
      line(2, 7 * size, [
        [x + side * 83 * size, y + 21 * size],
        [x + side * 102 * size, y + 21 * size],
      ]);
    }
    line(4, 7 * size, arc(x, y + 3 * size, 21 * size, 16 * size, 0, pi));
  };
  if (id === 0) {
    line(1, 13, [
      [107, 254],
      [146, 408],
      [161, 423],
      [190, 428],
      [311, 428],
      [342, 418],
      [352, 408],
      [391, 254],
    ]);
    for (const x of [-2, -1, 0, 1, 2])
      line(1, 8, [
        [250 + x * 48, 285],
        [250 + x * 38, 400],
      ]);
    line(2, 13, [
      [101, 263],
      [75, 245],
      [72, 216],
      [87, 193],
      [114, 181],
      [116, 156],
      [136, 136],
      [167, 126],
      [182, 105],
      [205, 92],
      [219, 92],
    ]);
    line(2, 13, [
      [290, 95],
      [316, 106],
      [338, 129],
      [363, 142],
      [382, 175],
      [382, 185],
      [407, 194],
      [427, 214],
      [428, 239],
      [409, 260],
    ]);
    line(
      2,
      13,
      Array.from({ length: 121 }, (_, j) => [101 + j * 2.56, 258 + 20 * Math.sin((pi * j) / 20)]),
    );
    line(4, 8, [
      [244, 52],
      [266, 29],
      [295, 23],
    ]);
    line(3, 8, [
      [268, 41],
      [302, 42],
      [330, 66],
      [292, 62],
      [268, 41],
    ]);
    line(2, 13, arc(245, 81, 37, 34));
    face(250, 193, 1);
    line(5, 8, [
      [167, 153],
      [189, 142],
    ]);
    line(6, 8, [
      [291, 135],
      [315, 150],
    ]);
    line(1, 8, [
      [240, 154],
      [257, 143],
    ]);
  } else if (id === 1) {
    line(6, 8, arc(250, 359, 204, 69, -0.75, pi + 0.75));
    line(1, 14, [[147, 147], [94, 337], ...arc(250, 337, 156, 44, pi, 0), [353, 147]]);
    line(4, 13, arc(250, 147, 103, 33));
    line(4, 10, [
      [171, 172],
      [171, 212],
      [183, 216],
      [187, 208],
      [187, 174],
      [282, 180],
      [285, 206],
      [297, 208],
      [301, 178],
    ]);
    line(2, 10, arc(243, 91, 33, 31));
    line(3, 7, [
      [242, 64],
      [265, 40],
      [294, 37],
    ]);
    face(250, 264, 1.05);
  } else if (id === 2) {
    line(1, 10, [
      [250, 405],
      [250, 458],
    ]);
    for (const [y, tint] of [
      [342, 3],
      [216, 5],
      [90, 2],
    ]) {
      line(tint, 13, arc(250, y, 102, 64));
      face(250, y - 4, 0.74);
    }
    for (const [x, y] of [
      [96, 160],
      [397, 286],
    ])
      line(1, 6, [
        [x, y - 26],
        [x + 8, y - 7],
        [x + 24, y],
        [x + 8, y + 6],
        [x, y + 26],
        [x - 8, y + 6],
        [x - 24, y],
        [x - 7, y - 7],
        [x, y - 26],
      ]);
  } else {
    line(1, 12, [
      [114, 216],
      [248, 451],
      [386, 216],
    ]);
    for (const sign of [-1, 1]) {
      for (const y of [276, 336, 396]) {
        const w = (451 - y) * 0.56;
        line(1, 5, [
          [250 - sign * w, y],
          [250 + sign * w * 0.5, y + (451 - y) * 0.5],
        ]);
      }
    }
    line(6, 14, arc(250, 200, 148, 143, pi, 2 * pi));
    line(
      6,
      13,
      Array.from({ length: 121 }, (_, i) => [
        102 + (i * 296) / 120,
        200 + 38 * Math.abs(Math.sin((pi * i) / 30)),
      ]),
    );
    face(250, 151, 0.95);
    for (const [x, y] of [
      [175, 111],
      [230, 91],
      [305, 101],
      [347, 131],
    ])
      line(4, 7, [
        [x - 6, y - 4],
        [x + 6, y + 4],
      ]);
  }
  return sketch.lines;
}
