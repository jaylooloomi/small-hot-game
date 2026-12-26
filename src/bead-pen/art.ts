const digits = [
  'M4 0C-1 0 -1 12 4 12S9 0 4 0',
  'M1 3L4 0V12M1 12H7',
  'M0 3C0 -2 9 -1 8 3Q8 5 0 12H8',
  'M0 1Q8 -2 8 3Q8 6 3 6Q8 6 8 9Q8 14 0 11',
  'M6 12V0L0 8H8',
  'M8 0H1L0 6C10 2 11 15 0 11',
  'M7 0Q0 1 0 8C0 14 8 13 8 8Q8 3 0 6',
  'M0 0H8L2 12',
  'M4 6C-1 5 -1 0 4 0S9 5 4 6C-1 7 -1 12 4 12S9 7 4 6',
  'M1 12Q8 11 8 4C8 -2 0 -1 0 4Q0 9 8 6',
];
// Single-line capitals share the digits' 8 by 12 writing box.
const capitals: Record<string, string> = {
  A: 'M0 12L4 0L8 12M2 7H6',
  B: 'M0 0V12M0 0H4C9 0 9 6 4 6H0M4 6C10 6 9 12 4 12H0',
  C: 'M8 2C6 -2 0 0 0 6S6 14 8 10',
  D: 'M0 0V12M0 0H2C10 0 10 12 2 12H0',
  E: 'M8 0H0V12H8M0 6H6',
  F: 'M8 0H0V12M0 6H6',
  G: 'M8 2C6 -2 0 0 0 6S6 14 8 10V6H4',
  H: 'M0 0V12M0 6H8M8 0V12',
  I: 'M0 0H8M4 0V12M0 12H8',
  J: 'M2 0H8M6 0V9C6 13 0 13 0 9',
  K: 'M0 0V12M8 0L0 7M3 5L8 12',
  L: 'M0 0V12H8',
  M: 'M0 12V0L4 6L8 0V12',
  N: 'M0 12V0L8 12V0',
  O: 'M4 0C-1 0 -1 12 4 12S9 0 4 0',
  P: 'M0 12V0H4C9 0 9 6 4 6H0',
  Q: 'M4 0C-1 0 -1 11 4 11S9 0 4 0M4 8L8 12',
  R: 'M0 12V0H4C9 0 9 6 4 6H0M4 6L8 12',
  S: 'M8 2C6 -2 0 0 0 3S8 5 8 9S2 13 0 10',
  T: 'M0 0H8M4 0V12',
  U: 'M0 0V8C0 14 8 14 8 8V0',
  V: 'M0 0L4 12L8 0',
  W: 'M0 0V9L2 12L4 6L6 12L8 9V0',
  X: 'M0 0L8 12M8 0L0 12',
  Y: 'M0 0L4 6L8 0M4 6V12',
  Z: 'M0 0H8L0 12H8',
};
const paths = [
  'M0 8C-24 -6 -6 -12 0 -5C6 -12 24 -6 0 8Z',
  'M-10 -2L-10 -8L-5 -5Q0 -6 5 -5L10 -8V1C10 11 -10 11 -10 1ZM-5 0V1M5 0V1M-2 3Q0 5 2 3M-7 3L-13 2M7 3L13 2',
  'M0 -8L3 -2H10L5 2L7 8L0 5L-7 8L-5 2L-10 -2H-3Z',
  'M0 0C-17 -21 -17 21 0 0S17 21 0 0',
  'M-12 5Q0 -20 12 5M-9 5Q0 -13 9 5M-6 5Q0 -6 6 5',
  'M-12 0H-7L-4 -5L0 8L4 -8L7 0H12',

  'M-12 0Q-4 -12 7 -3L13 -7V7L7 3Q-4 12 -12 0ZM-7 -1H-6',
  'M-10 7V-1L0 -8L10 -1V7H-10M-13 1L0 -8L13 1M-2 7V1H2V7',
  'M-12 0Q0 -16 12 0Q9 -3 6 0Q3 -3 0 0Q-3 -3 -6 0Q-9 -3 -12 0M0 -8V6Q-1 10 -4 6',
  'M-12 6L-2 -7L3 0L7 -4L14 6ZM-7 0L-4 1L-2 -1L1 1',
  'M-11 7V-3L-6 2L0 -6L6 2L11 -3V7ZM-11 4H11',
  'M-12 1H12L7 7H-8ZM0 1V-8L9 -1H0M-2 -6L-9 -1H-2Z',
  'M-2 -2Q-13 -12 -12 -3V3Q-12 7 -2 1V-2H2V1H-2M2 -2Q13 -12 12 -3V3Q12 7 2 1M-2 1L-7 8L-3 7L0 2L3 7L7 8L2 1',
  'M0 -8C12 -8 12 8 0 8S-12 -8 0 -8M-4 -3V-1M4 -3V-1M-4 2Q0 7 4 2',
  'M-13 -4Q-8 -8 -2 -4L0 -2L2 -4Q8 -8 13 -4L10 7Q5 4 0 7Q-5 4 -10 7ZM0 -2V7',
  'M-12 7L-6 -7L1 7ZM-6 -7L7 -7L13 7H1M-9 7L-6 1L-3 7',
];
export const names = [
  '愛心',
  '貓咪',
  '星星',
  '無限',
  '彩虹',
  '心跳',
  '小魚',
  '房子',
  '雨傘',
  '山峰',
  '皇冠',
  '帆船',
  '蝴蝶結',
  '笑臉',
  '書本',
  '帳篷',
];
export const columns = 31,
  rows = 19;
export function cell(x: number, y: number) {
  return Math.abs(x) <= 15 && Math.abs(y) <= 9
    ? (9 - y) * columns + x + 15
    : -1;
}
const letters: Record<string, string> = {
  HI: 'M-9 -6V6M-9 0H-1M-1 -6V6M4 -6H10M7 -6V6M4 6H10',
  LOVE: 'M-13 -5V5H-9M-5 -5C-9 -5 -9 5 -5 5S-1 -5 -5 -5M0 -5L3 5L6 -5M13 -5H9V5H13M9 0H12',
  GO: 'M-2 -4C-12 -13 -14 14 -2 5V0H-6M6 -6C-1 -6 -1 6 6 6S13 -6 6 -6',
  星: 'M-6 -8V-2M-6 -8H6V-2M-6 -5H6M-6 -2H6M-5 0L-8 3M-6 1H7M0 -1V7M-5 4H5M-8 7H8',
  福: 'M-6 -8L-5 -7M-9 -5H-4L-9 1M-6 -1V8M-5 0L-3 2M-2 -8H9M0 -6V-3H8V-6H0M-1 0V8H9V0H-1M4 0V8M-1 4H9',
};
// Each character occupies 13 × 15 holes. M starts a new pen stroke.
const han: Record<string, string> = {
  快: 'M1 4L0 7M2 0V14M3 3L4 5M5 3H10V8M4 8H12M7 0Q8 11 4 14M7 8L12 14',
  樂: 'M6 0L5 1M4 2V7M4 2H8V7M4 4H8M4 7H8M2 0L0 3H2M3 2L0 7L3 6M2 5L3 7M11 0L9 3H11M12 2L9 7L12 6M11 5L12 7M0 10H12M6 8V14M5 10L0 14M7 10L12 14',
  加: 'M0 4H5V12L4 13L3 12M3 0Q3 10 0 13M8 3V13M8 3H12V13M8 12H12',
  油: 'M1 1L3 3M0 5L2 7M0 13L3 9M5 4V14M5 4H12V14M9 0V13M5 9H12M5 13H12',
  生: 'M3 1Q2 5 0 6M2 4H11M6 0V13M2 8H10M0 13H12',
  日: 'M2 1V14M2 1H10V14M2 7H10M2 13H10',
  平: 'M1 1H11M1 4L3 6M11 4L9 6M0 8H12M6 1V14',
  安: 'M5 0L6 1M1 3V5M1 3H12L11 5M6 5L3 10Q8 11 12 14M10 7Q9 13 0 14M0 7H12',
  大: 'M0 5H12M6 0Q6 11 0 14M6 5Q8 12 12 14',
  吉: 'M1 3H11M6 0V6M2 6H10M2 9V14M2 9H10V14M2 13H10',
  元: 'M2 1H10M0 5H12M4 5Q4 12 0 14M8 5V12Q8 14 12 13V11',
  旦: 'M2 0V10M2 0H10V10M2 5H10M2 10H10M0 14H12',
  天: 'M2 1H10M0 6H12M6 1Q6 11 0 14M6 6Q8 12 12 14',
  早: 'M2 0V7M2 0H10V7M2 3H10M2 7H10M0 10H12M6 7V14',
  中: 'M0 3V11M0 3H12V11M0 10H12M6 0V14',
  秋: 'M5 0L0 2M0 5H5M3 1V14M3 5L0 11M3 6L5 8M6 4L7 7M12 3L10 6M9 0Q9 11 5 14M9 7Q10 12 12 14',
  年: 'M3 0L0 5M2 2H12M2 6H11M3 6V10M0 10H12M7 2V14',
  新: 'M2 0L3 1M0 3H6M1 4L2 6M5 4L4 6M0 6H6M0 9H6M3 7V14M1 11L0 13M5 11L6 12M12 0L8 2M8 2Q8 12 6 14M8 6H12M11 6V14',
  心: 'M2 6L0 10M4 4V11Q4 14 10 13L11 10M5 0L8 3M10 5L12 8',
  開: 'M0 0V14M0 0H5V5M0 2H5M0 5H5M8 0V5M8 0H12V14H11M8 2H12M8 5H12M3 7H9M2 10H10M5 7Q5 12 3 14M8 7V14',
};
export const greetings = ['加油', '快樂', '平安', '大吉', '早安', '開心'];
export function textPages(text: string) {
  const letters = Array.from(text.trim());
  if (
    letters.length <= 2 ||
    !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(
      text,
    )
  )
    return [text];
  return [letters.slice(0, 2), letters.slice(2)]
    .map((chars) => chars.join('').trim())
    .filter(Boolean);
}

export function pattern(label: string | number, random = Math.random) {
  const ids = new Set<number>(),
    dx = Math.floor(random() * 3) - 1,
    dy = Math.floor(random() * 3) - 1;
  function add(x: number, y: number) {
    const index = cell(Math.round(x) + dx, -Math.round(y) - dy);
    if (index >= 0) ids.add(index);
  }
  function trace(d: string, x = 0, width = 1, offset = 0, height = 1) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    const length = path.getTotalLength();
    function at(t: number) {
      const p = path.getPointAtLength(t);
      return { x: p.x * width, y: p.y * height };
    }
    let previous = at(0);
    let lastX = Math.round(previous.x),
      lastY = Math.round(previous.y);
    function mark(px: number, py: number) {
      const col = Math.round(px),
        row = Math.round(py);
      const gap = Math.max(Math.abs(col - lastX), Math.abs(row - lastY));
      for (let j = 1; j < gap; j++)
        add(
          x + lastX + ((col - lastX) * j) / gap,
          lastY + ((row - lastY) * j) / gap - offset,
        );
      add(x + col, row - offset);
      lastX = col;
      lastY = row;
    }
    mark(previous.x, previous.y);
    // Sample crossings of whole rows or columns along the dominant axis.
    // This prevents double-width steps on diagonal strokes.
    let lastDX = 0,
      lastDY = 0;
    for (let t = 0.12; t < length + 0.12; t += 0.12) {
      const p = at(Math.min(t, length));
      const dx = p.x - previous.x,
        dy = p.y - previous.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 0.2) {
        // A new SVG subpath starts here. Don't connect across the pen lift.
        mark(previous.x, previous.y);
        lastX = Math.round(p.x);
        lastY = Math.round(p.y);
        mark(p.x, p.y);
      } else {
        // A sharp turn between samples can miss the grid line at a vertex.
        if (
          offset &&
          (lastDX * dx < 0 ||
            lastDY * dy < 0 ||
            Math.abs(lastDX * dy - lastDY * dx) > 0.002)
        )
          mark(previous.x, previous.y);
        const horizontal = Math.abs(dx) > Math.abs(dy);
        const from = horizontal ? previous.x : previous.y;
        const delta = horizontal ? dx : dy;
        if (delta) {
          const cross = delta > 0 ? Math.ceil(from) : Math.floor(from);
          const f = (cross - from) / delta;
          if (f >= 0 && f <= 1) mark(previous.x + dx * f, previous.y + dy * f);
        }
      }
      lastDX = dx;
      lastDY = dy;
      previous = p;
    }
    mark(previous.x, previous.y);
  }
  if (typeof label === 'number') trace(paths[label]);
  else if (Object.hasOwn(letters, label)) trace(letters[label]);
  else if (
    label.length > 0 &&
    label.length <= 2 &&
    [...label].every((ch) => Object.hasOwn(han, ch))
  ) {
    [...label].forEach((ch, i) =>
      trace(han[ch], label.length === 1 ? -6 : i * 16 - 14, 1, 7),
    );
  } else if (/^[A-Z0-9]{1,4}$/.test(label)) {
    const hasLetters = /[A-Z]/.test(label);
    Array.from(label).forEach((ch, i) => {
      const stroke =
        ch === '0' && hasLetters
          ? digits[0] + 'M1 10L7 2'
          : (capitals[ch] ?? digits[+ch]);
      if (label.length === 4 && hasLetters)
        trace(stroke, i * 8 - 14, 0.5, 4, 2 / 3);
      else if (label.length === 4) trace(stroke, i * 8 - 14, 0.5, 6);
      else trace(stroke, (i - (label.length - 1) / 2) * 10 - 4, 1, 6);
    });
    return Array.from(ids);
  } else {
    const c = document.createElement('canvas');
    c.width = 29;
    c.height = 17;
    const ctx = c.getContext('2d')!;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font =
      (/^[a-z0-9]+$/i.test(label) ? 'bold ' : '') +
      Math.min(
        15,
        Math.floor(
          (28 / [...label].length) * (/^[a-z]+$/i.test(label) ? 1.5 : 1),
        ),
      ) +
      'px sans-serif';
    ctx.fillText(label, 14.5, 8.5, 28);
    const pixels = ctx.getImageData(0, 0, 29, 17).data;
    // Keep strokes connected where possible instead of scanning empty columns.
    const ink = new Set<number>();
    for (let i = 0; i < 29 * 17; i++) if (pixels[i * 4 + 3] > 85) ink.add(i);
    let x = 0,
      y = 0;
    while (ink.size) {
      let next = 0,
        best = Infinity;
      for (const id of ink) {
        const a = id % 29,
          b = Math.floor(id / 29);
        const distance = (x - a) ** 2 + (y - b) ** 2;
        if (distance < best) {
          next = id;
          best = distance;
        }
      }
      ink.delete(next);
      x = next % 29;
      y = Math.floor(next / 29);
      add(x - 14, y - 8);
    }
  }
  return [...ids];
}
