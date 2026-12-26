import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Board, rotate, H } from './board';
import { ink } from './ink';
const $ = (s) => document.querySelector(s);
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
$('#arena').append(renderer.domElement);
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(0, 25, 16, 0, 0.1, 50);
camera.position.z = 20;
const light = new T.DirectionalLight(0xffffff, 2.3);
light.position.set(-4, 8, 6);
scene.add(light, new T.HemisphereLight(0xfafaff, 0x8084dd, 1.65));
const palette = [
  0, 0x37dfff, 0xffbc33, 0xb784ff, 0x46efac, 0xff7189, 0x508aff, 0xff8150,
  0x8896b2,
];
const cubes = new T.InstancedMesh(
  new RoundedBoxGeometry(0.96, 0.96, 0.68, 2, 0.13),
  new T.MeshStandardMaterial({ roughness: 0.31 }),
  420,
);
cubes.frustumCulled = false;
scene.add(cubes);
const ghost = new T.InstancedMesh(
  new T.BoxGeometry(0.87, 0.87, 0.01),
  new T.MeshBasicMaterial({ transparent: true, opacity: 0.24 }),
  12,
);
ghost.frustumCulled = false;
scene.add(ghost);
const m = new T.Matrix4(),
  color = new T.Color();
function cube(x, y, v, size = 1, mesh = cubes) {
  mesh.setMatrixAt(
    mesh.count,
    m.makeScale(size, size, size).setPosition(x, y, 0),
  );
  mesh.setColorAt(mesh.count++, color.setHex(palette[v]));
}
function resize() {
  const w = $('#arena').clientWidth;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, w * 0.64, false);
}
new ResizeObserver(resize).observe($('#arena'));
const names = ['NOVA', 'PULSE'],
  buttons = [...document.querySelectorAll('footer button')];
let mode = 0,
  paused = false,
  round = 0,
  wins = [0, 0],
  boards,
  left,
  delay,
  particles = [];
function start() {
  const sequence = Array.from({ length: 500 }, () =>
    Math.floor(Math.random() * 11),
  );
  boards = [0, 1].map((i) => new Board(mode <= i, sequence));
  left = 60000;
  delay = 0;
  particles = [];
  $('#result').textContent = '';
  $('#round').textContent = 'ROUND ' + String(++round).padStart(2, '0');
  $('.stats').innerHTML = boards
    .map(
      (b, i) =>
        `<div class="${i ? 'pink' : 'blue'}"><svg viewBox="0 0 13 10"><path d="${i ? 'M1 0h2v2h7V0h2v3h1v5h-2v2H9V8H4v2H2V8H0V3h1Z' : 'M3 0h2v2h3V0h2v2h2v2h1v4h-2V6h-1v3H8V8H5v1H3V6H2v2H0V4h1V2h2Z'}"/><path fill="#090c20" d="M3 4h2v2H3zM8 4h2v2H8z"/></svg>${names[i]} · ${b.auto ? 'CPU' : i + 1 + 'P'}<b></b></div>`,
    )
    .join('');
  $('#wins').innerHTML =
    `<span class="blue">${wins[0]}</span> : <span class="pink">${wins[1]}</span>`;
}
function pause() {
  paused = !paused;
  buttons[3].textContent = paused ? '繼續' : '暫停';
}
function select(n) {
  mode = n;
  round = 0;
  wins = [0, 0];
  if (paused) pause();
  buttons.forEach((b, i) => b.classList.toggle('active', i === n));
  $('nav').innerHTML =
    n === 2
      ? '1P　A D 移動　W 旋轉　S 快落　空白鍵直落<br>2P　← → 移動　↑ 旋轉　↓ 快落　Enter 直落'
      : n === 1
        ? '← → 移動　↑ 旋轉　↓ 快落　空白鍵直落<br>'
        : '按 H 隱藏控制列　·　60 秒內得分高者勝，堆頂即敗';
  if (n === 1)
    ['←', '↻', '→', '↓', '直落'].forEach((label, k) => {
      const el = document.createElement('button');
      el.textContent = label;
      el.onclick = () => act(0, k);
      $('nav').append(el);
    });
  start();
}
buttons.slice(0, 3).forEach((b, i) => (b.onclick = () => select(i)));
buttons[3].onclick = pause;
buttons[4].onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
function lock(i) {
  const b = boards[i],
    y = b.y,
    lines = b.lock(boards[1 - i]);
  if (lines)
    for (let k = 0; k < 32; k++)
      particles.push({
        x: 1 + i * 14 + Math.random() * 9,
        y: H - y,
        vx: Math.random() * 8 - 4,
        vy: Math.random() * 10,
        v: i ? 5 : 1,
        t: 0.65,
      });
  if (b.dead) finish(1 - i);
}
function finish(i) {
  delay = 3000;
  if (i >= 0) wins[i]++;
  $('#result').textContent = i < 0 ? '平手！' : names[i] + ' 勝出！';
}
function act(i, k) {
  const b = boards[i];
  if (paused || delay || b.auto) return;
  if (k === 0 || k === 2) b.move(k - 1, 0);
  if (k === 1) {
    const s = rotate(b.shape);
    for (const dx of [0, -1, 1, -2, 2, -3]) if (b.move(dx, 0, s)) break;
  }
  if (k === 3 && !b.move(0, 1)) lock(i);
  if (k === 4) {
    b.y = b.dropY();
    lock(i);
  }
}
addEventListener('keydown', (e) => {
  if (e.code === 'KeyH') document.body.classList.toggle('clean');
  if (e.code === 'KeyP' && !e.repeat) pause();
  const sets = [
    ['KeyA', 'KeyW', 'KeyD', 'KeyS', 'Space'],
    ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Enter'],
  ];
  sets.forEach((keys, i) => {
    const k = keys.indexOf(e.code);
    if (k < 0) return;
    e.preventDefault();
    if (!e.repeat || ![1, 4].includes(k)) act(mode === 1 ? 0 : i, k);
  });
});
if (new URLSearchParams(location.search).get('clean') === '1')
  document.body.classList.add('clean');
select(0);
let previous = performance.now();
function frame(now) {
  const dt = Math.min(100, now - previous);
  previous = now;
  requestAnimationFrame(frame);
  if (paused) return;
  ink(dt);
  if (delay) {
    delay -= dt;
    if (delay <= 0) start();
  } else {
    left = Math.max(0, left - dt);
    if (!left)
      finish(
        boards[0].score === boards[1].score
          ? -1
          : Number(boards[1].score > boards[0].score),
      );
    for (const [i, b] of boards.entries()) {
      if (delay) break;
      b.elapsed += dt;
      const speed = b.auto ? b.speed * (mode ? 1.9 : 1) : 270 + left / 300;
      while (b.elapsed >= speed) {
        b.elapsed -= speed;
        if (!b.move(0, 1)) {
          lock(i);
          break;
        }
      }
    }
  }
  $('#time').textContent =
    '0:' + String(Math.ceil(left / 1000)).padStart(2, '0');
  if (left > 59000) $('#time').textContent = '1:00';
  cubes.count = ghost.count = 0;
  boards.forEach((b, i) => {
    $('.stats').children[i].querySelector('b').textContent = String(
      b.score,
    ).padStart(5, '0');
    const draw = (rows, x, y, mesh) =>
      rows.forEach((row, j) =>
        row.forEach((v, k) => {
          if (v) cube(1.5 + 14 * i + x + k, H - 0.5 - y - j, v, 1, mesh);
        }),
      );
    draw(b.grid, 0, 0);
    if (!b.dead) {
      draw(b.shape, b.x, b.dropY(), ghost);
      draw(b.shape, b.x, b.y);
    }
  });
  particles = particles.filter((p) => (p.t -= dt / 1000) > 0);
  for (const p of particles) {
    p.x += (p.vx * dt) / 1000;
    p.vy -= (25 * dt) / 1000;
    p.y += (p.vy * dt) / 1000;
    cube(p.x, p.y, p.v, p.t * 0.36);
  }
  for (const mesh of [cubes, ghost]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
