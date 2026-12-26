import { controlsFor } from './controls';
import { createHud } from './hud';
import { toggleSound, effect } from './effects';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Board, rotate, H, makeSequence } from './board';
import { ink, cheer } from './ink';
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
  640,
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
const hud = createHud(palette);
const input = controlsFor(act, () => mode);
let level = 1;
const guess = $('#guess'),
  choices = [...guess.querySelectorAll('button')];
let pick = -1,
  streak = 0;
function updateGuess() {
  if (mode) return;
  const open = left > 50000 && !delay && pick < 0;
  const status =
    pick >= 0
      ? '已選 ' + names[pick]
      : open
        ? '猜誰贏？ ' + Math.ceil((left - 50000) / 1000) + ' 秒'
        : '本局已封盤';
  const label = status + ' · 連中 ' + streak;
  if (guess.querySelector('span').textContent === label) return;
  guess.querySelector('span').textContent = label;
  choices.forEach((el, i) => {
    el.disabled = !open;
    el.setAttribute('aria-pressed', String(pick === i));
  });
}
choices.forEach(
  (el, i) =>
    (el.onclick = () => {
      if (pick < 0 && left > 50000 && !delay) {
        pick = i;
        updateGuess();
      }
    }),
);
$('#level').onclick = () => {
  level = (level + 1) % 3;
  $('#level').textContent = '難度 · ' + ['練習', '一般', '高手'][level];
  select(1);
};
$('#sound').onclick = () =>
  ($('#sound').textContent = toggleSound() ? '音效開' : '音效關');
function start() {
  const sequence = makeSequence();
  input.reset();
  hud.reset();
  cheer('加油');
  boards = [0, 1].map((i) => new Board(mode <= i, sequence));
  left = 60000;
  pick = -1;
  updateGuess();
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
  hud.score(wins);
  document.querySelectorAll('.record').forEach((el, i) => {
    el.innerHTML =
      $('.stats').children[i].querySelector('svg').outerHTML +
      names[i] +
      '<small>消行</small><b>0</b><small>發送行數</small><b>0</b><small>最高連擊</small><b>0</b>';
  });
}
function pause() {
  paused = !paused;
  input.reset();
  $('#pause').textContent = paused ? '暫停中 · P 繼續' : '';
  buttons[3].textContent = paused ? '繼續' : '暫停';
}
function select(n) {
  if (mode !== n) streak = 0;
  mode = n;
  guess.hidden = !!mode;
  document.body.classList.toggle('play', !!mode);
  round = 0;
  wins = [0, 0];
  if (paused) pause();
  buttons.forEach((b, i) => b.classList.toggle('active', i === n));
  $('nav').innerHTML =
    n === 2
      ? '1P　A D 移動　W 旋轉　S 快落　空白鍵直落<br>2P　← → 移動　↑ 旋轉　↓ 快落　Enter 直落'
      : '60 秒搶分 · 連消可攻擊或抵銷 · 堆頂即敗 · H 隱藏介面';
  $('#level').hidden = n !== 1;
  if (n === 1) {
    $('nav').innerHTML =
      '<span class="keys">← → 移動　↑ 旋轉　↓ 快落　空白鍵直落<br></span>';
    input.touch($('nav'));
    $('nav').insertAdjacentHTML(
      'beforeend',
      '<div>填滿橫行得分 · 連消可攻擊或抵銷 · 堆頂即敗</div>',
    );
  }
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
    before = b.score,
    lines = b.lock(boards[1 - i]);
  if (lines) {
    const stats = document.querySelectorAll('.record')[i].querySelectorAll('b');
    [b.cleared, b.attacks, b.bestCombo].forEach(
      (value, k) => (stats[k].textContent = value),
    );
  }
  effect(b.sent ? 'attack' : lines ? 'clear' : 'drop');
  if (b.sent && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (let k = 0; k < 10; k++)
      particles.push({ arc: true, side: i, t: 0.52 + k * 0.016, v: i ? 5 : 1 });
  }
  if (lines) {
    if (b.blocked) cheer('守住');
    else if (b.combo >= 2) cheer('連擊');
    else if (lines >= 2) cheer('漂亮');
    const event = b.blocked
      ? '抵銷 ' + b.blocked
      : b.sent
        ? '攻擊 ' + b.sent
        : lines + ' 行';
    hud.announce(
      i,
      (b.combo > 1 ? b.combo + ' 連擊 · ' : '') +
        event +
        '  +' +
        (b.score - before),
    );
  }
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
  if (!mode && pick >= 0 && i >= 0) streak = pick === i ? streak + 1 : 0;
  const outcome =
    mode || pick < 0 || i < 0 ? '' : pick === i ? '　預測成功！' : '　下局再猜';
  hud.score(wins);
  input.reset();
  effect('win');
  const reason = boards.some((b) => b.dead) ? '堆頂' : '時間到';
  $('#result').innerHTML =
    (i < 0 ? '平手！' : names[i] + ' 勝出！') +
    '<small>' +
    reason +
    '　' +
    boards[0].score +
    ' : ' +
    boards[1].score +
    outcome +
    '</small>';
}
function act(i, action) {
  const b = boards[i];
  if (paused || delay || b.auto) return;
  if (action === 'left' || action === 'right')
    b.move(action === 'left' ? -1 : 1, 0);
  if (action === 'spin') {
    const s = rotate(b.shape);
    for (const dx of [0, -1, 1, -2, 2, -3])
      if (b.move(dx, 0, s)) {
        effect('spin');
        break;
      }
  }
  if (action === 'down') b.move(0, 1);
  if (action === 'drop') {
    b.hardDrop();
    lock(i);
  }
}
addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'KeyH') document.body.classList.toggle('clean');
  if (e.code === 'KeyP') pause();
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
  if (!delay) input.tick(dt);
  if (delay) {
    delay -= dt;
    if (delay <= 0) start();
  } else {
    if (left > 10000 && left - dt <= 10000) cheer('最後衝');
    left = Math.max(0, left - dt);
    if (!left)
      finish(
        boards[0].score === boards[1].score
          ? -1
          : Number(boards[1].score > boards[0].score),
      );
    for (const [i, b] of boards.entries()) {
      if (delay) break;
      const speed = b.auto
        ? b.speed * (mode ? [3.4, 1.9, 1][level] : 1)
        : 270 + left / 300;
      if (b.advance(dt, speed)) lock(i);
    }
  }
  updateGuess();
  hud.render(boards, left, dt);
  cubes.count = ghost.count = 0;
  boards.forEach((b, i) => {
    const score = $('.stats').children[i].querySelector('b');
    const value = String(b.score).padStart(5, '0');
    if (score.textContent !== value) score.textContent = value;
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
    if (p.arc) {
      const progress = 1 - p.t / 0.52;
      if (progress >= 0 && cubes.count < cubes.instanceMatrix.count)
        cube(
          5.5 + 14 * (p.side ? 1 - progress : progress),
          2 + 4 * Math.sin(progress * Math.PI),
          p.v,
          0.38,
        );
      continue;
    }
    p.x += (p.vx * dt) / 1000;
    p.vy -= (25 * dt) / 1000;
    p.y += (p.vy * dt) / 1000;
    if (cubes.count < cubes.instanceMatrix.count)
      cube(p.x, p.y, p.v, p.t * 0.36);
  }
  for (const mesh of [cubes, ghost]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
