import { letters } from './letters';
import { Sand } from './sand';
import { studio } from './render';

const view = studio(document.querySelector('section')!);
const sand = new Sand();
const flavors = [
  ['焦糖脆糖', '#ed9626'],
  ['草莓奶霜', '#f26687'],
  ['抹茶拿鐵', '#8db44b'],
  ['黑糖可可', '#985432'],
  ['芋泥牛奶', '#b58ae5'],
  ['海鹽蘇打', '#40bbcf'],
];
const taste = document.querySelector<HTMLSelectElement>('#taste')!;
const speed = document.querySelector<HTMLSelectElement>('#speed')!;
const play = document.querySelector<HTMLButtonElement>('#play')!;
taste.add(new Option('口味輪播', '-1'));
flavors.forEach(([name], i) => taste.add(new Option(name, String(i))));
const names = Object.keys(letters);
let choice = 0,
  round = 0,
  paused = false,
  elapsed = 0,
  x = 0,
  y = 0,
  angle = 0,
  blade = 0;
type Sample = { x: number; y: number; r: number; stroke: number };
let path: Sample[] = [];
const random = () => Math.random() * 2 - 1;
function start() {
  elapsed = 0;
  blade = 0;
  sand.clear();
  path = [];
  const name = names[choice < 0 ? round % names.length : choice];
  const [flavor, color] = flavors[+taste.value < 0 ? round % flavors.length : +taste.value];
  view.flavor(color);
  const dx = random() * 5,
    dy = random() * 5;
  letters[name].forEach((points, stroke) => {
    const pressure = 1 + 0.09 * random();
    const curve: number[][] = [];
    for (let i = 0; i < points.length; i += 3)
      curve.push([
        points[i] + dx + random() * 3,
        points[i + 1] + dy + random() * 3,
        points[i + 2] * pressure,
      ]);
    const last = path.at(-1);
    if (last)
      for (let j = 1; j <= 48; j++) {
        const t = 0.5 - 0.5 * Math.cos((j / 48) * Math.PI);
        path.push({
          x: last.x + (curve[0][0] - last.x) * t,
          y: last.y + (curve[0][1] - last.y) * t,
          r: 0,
          stroke,
        });
      }
    const pace = 1 + 0.13 * random();
    for (let i = 1; i < curve.length; i++) {
      const a = curve[i - 1],
        b = curve[i];
      const count = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) * pace);
      for (let j = 0; j < count; j++) {
        const t = j / count;
        const mix = (k: number) => a[k] + (b[k] - a[k]) * t;
        path.push({ x: mix(0), y: mix(1), r: mix(2), stroke });
      }
    }
  });
  document.querySelector('output')!.textContent = `第 ${round + 1} 回　·　${name}　·　${flavor}`;
}
const buttons = ['輪播', ...names].map((name, i) => {
  const b = document.createElement('button');
  b.textContent = name;
  b.classList.toggle('active', i === choice + 1);
  b.onclick = () => {
    choice = i - 1;
    buttons.forEach((el) => el.classList.toggle('active', el === b));
    start();
  };
  document.querySelector('nav')!.append(b);
  return b;
});
taste.onchange = start;
document.querySelector('#again')!.addEventListener('click', () => {
  round++;
  start();
});
play.onclick = () => {
  paused = !paused;
  play.textContent = paused ? '繼續' : '暫停';
};
function toggle() {
  document.body.classList.toggle('clean');
}
if (new URLSearchParams(location.search).get('clean') === '1') toggle();
document.querySelector('#hide')!.addEventListener('click', toggle);
view.canvas.ondblclick = toggle;
window.onkeydown = (e) => {
  if (e.key.toLowerCase() === 'h') toggle();
};
view.canvas.onpointerdown = (e) => view.canvas.setPointerCapture(e.pointerId);
view.canvas.onpointermove = (e) => {
  if (!view.canvas.hasPointerCapture(e.pointerId)) return;
  const scale = 500 / view.canvas.clientWidth;
  sand.push(e.offsetX * scale, e.offsetY * scale, e.movementX * scale, e.movementY * scale);
};
let last = performance.now();
function frame(now: number) {
  const delta = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  const prev = Math.floor(elapsed);
  if (!paused) elapsed += delta * +speed.value * 235;
  const index = Math.floor(elapsed);
  for (let i = prev; i < Math.min(path.length, index); i++) {
    const p = path[i];
    if (p.r > 0) sand.pour(p.x, p.y, p.r);
  }
  const p = path[Math.min(index, path.length - 1)];
  const after = elapsed - path.length;
  const sweep = after > 550;
  let r = 0;
  if (sweep) {
    blade = Math.min(500, Math.floor((after - 550) * 1.55));
    sand.sweep(blade);
    y = blade;
  } else {
    x = p.x;
    y = p.y;
    angle = 0.32 + 0.23 * Math.sin(elapsed * 0.004);
    r = after < 0 ? 9 + p.r * 0.65 : 0;
  }
  if (!paused && !sweep) sand.relax();
  view.draw(sand.height, x, y, r, angle, sweep, after < 0 || sweep);
  if (blade === 500) {
    round++;
    start();
  }
  requestAnimationFrame(frame);
}
start();
requestAnimationFrame(frame);
