// Each pair gives one pen waypoint on a 10 × 10 writing grid.
const strokes = {
  加: '03534839 21250609 6369 639399 6898',
  油: '0213 0415 0916 3439 349499 376797 396999 6169',
  上: '5158 5484 0999',
  大: '0494 51543609 547789',
  火: '51543609 1224 9274 547789',
  力: '13938879 51553509',
  分: '412304 618394 26767769 464829',
  全: '5105 517394 3474 2686 5459 1999',
  出: '12148482 5159 16199996',
  手: '8122 2484 0696 525948',
  快: '2129 0305 3234 438386 3696 61664839 667899',
  來: '1292 5159 232506 2536 737586 7586 5619 5699',
  吧: '1318 13333818 41919545 6165 4148479896',
  太: '1494 51543519 547799 3849',
  好: '311638 0323433609 519173 4595 737968',
  '！': '6166 5869',
};
const phrases = [
  '加油！',
  '火力全出',
  '全力出手',
  '上吧！',
  '快上！',
  '來吧！',
  '太好！',
  '加油加油',
  '大力出手',
  '快來！',
  '加分！',
];
const ctx = document.querySelector('#ink').getContext('2d');
let last = -1,
  paths = [],
  age = Infinity,
  total;
function write() {
  let n;
  do n = Math.floor(Math.random() * phrases.length);
  while (n === last);
  last = n;
  age = total = 0;
  paths = [];
  const phrase = phrases[n],
    slant = Math.random() * 0.13;
  for (let i = 0; i < phrase.length; i++) {
    const base = 400 + (i - phrase.length / 2) * 160,
      top = 8 + Math.random() * 12;
    for (const stroke of strokes[phrase[i]].split(' ')) {
      let prev;
      for (const p of stroke.match(/../g)) {
        const point = [
          base + 15 * (+p[0] + slant * (9 - p[1])) + Math.random() * 5,
          top + 15 * p[1] + Math.random() * 5,
        ];
        if (prev) {
          const duration =
            Math.hypot(point[0] - prev[0], point[1] - prev[1]) *
            (0.6 + Math.random() * 0.5);
          paths.push({
            prev,
            point,
            start: total,
            duration,
            width: 10 + Math.random() * 5,
          });
          total += duration;
        }
        prev = point;
      }
      total += 35;
    }
  }
}
export function ink(dt) {
  age += dt;
  if (age > total + 1800 || !paths.length) write();
  ctx.clearRect(0, 0, 800, 180);
  ctx.globalAlpha = Math.min(1, (total + 1800 - age) / 400);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffe97a';
  ctx.shadowColor = '#ffac32';
  ctx.shadowBlur = 8;
  for (const { prev, point, start, duration, width } of paths) {
    if (age < start) break;
    const t = Math.min(1, (age - start) / duration);
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(...prev);
    ctx.lineTo(...point.map((v, i) => prev[i] + (v - prev[i]) * t));
    ctx.stroke();
  }
}
