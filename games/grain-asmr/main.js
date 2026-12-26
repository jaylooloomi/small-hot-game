import {soundscape} from './soundscape.js';
import { surface } from './surface.js';
import { makeSounds } from './sounds.js';
import { appendPoint, strokeTarget } from './stroke.js';
import { initPhysics, makeTray, dt, scoreGrain } from './physics.js';
import * as T from 'three';

const rand = Math.random,
  tau = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos;
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const mix = (a, b, f) => a + (b - a) * f;
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 40);
camera.position.z = 20;
const renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
function resize() {
  const h = Math.max(
    10,
    (8.4 * innerHeight) / Math.max(innerHeight * 0.68, innerHeight - 144),
    (8.6 * innerHeight) / innerWidth,
  );
  camera.top = h / 2;
  camera.bottom = -h / 2;
  camera.right = (h * innerWidth) / innerHeight / 2;
  camera.left = -camera.right;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
}
onresize = resize;
resize();
scene.add(new T.HemisphereLight(0xfff9ee, 0xffd9b2, 1.53));
const light = new T.DirectionalLight(0xfff2d9, 2.25);
light.position.set(-5, 6, 9);
light.castShadow = true;
light.shadow.mapSize.set(2048, 2048);
light.shadow.normalBias = 0.008;
scene.add(light);
function mesh(geo, color, parent = scene, roughness = 0.55) {
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness }));
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
// Fine stone grain and a soft pool of light on the work surface.
const tile = document.createElement('canvas');
tile.width = tile.height = 1024;
const ctx = tile.getContext('2d');
const pixels = ctx.createImageData(1024, 1024);
for (let i = 0; i < pixels.data.length; i += 4) {
  const v = 34 + rand() * 12;
  pixels.data.set([v - 10, v - 3, v, 255], i);
}
ctx.putImageData(pixels, 0, 0);
const map = new T.CanvasTexture(tile);
map.colorSpace = T.SRGBColorSpace;
map.wrapS = map.wrapT = T.RepeatWrapping;
map.repeat.set(12, 12);
const table = mesh(new T.PlaneGeometry(120, 120), 0xffffff);
table.material.map = map;
table.castShadow = false;
const glow = new T.PointLight(0xffefcd, 18, 12);
glow.position.set(-2, 2, 5);
scene.add(glow);

const wood = surface('wood');
const sticks = [-1, 1].map(() => {
  const g = new T.Group();
  scene.add(g);
  function section(y, len, r1, r2, color) {
    const m = mesh(new T.CylinderGeometry(r1, r2, len, 24), color, g, 0.32);
    if (len > 1) {
      m.material.map = wood;
      m.material.bumpMap = wood;
      m.material.bumpScale = 0.0015;
    }
    m.position.y = -y - len / 2;
  }
  section(0, 3.6, 0.046, 0.081, 0xc48a51);
  section(3.6, 10, 0.081, 0.126, 0x62261e);
  for (const d of [3.6, 3.72, 3.77, 4.4])
    section(d, 0.029, 0.087, 0.087, 0xefbb62);
  return g;
});
const types = [
  ['白米', 0xffefd0, 0.112, 0.039, 0.036],
  ['玉米', 0xffb315, 0.117, 0.096, 0.071],
  ['紅扁豆', 0xff6924, 0.086, 0.082, 0.042],
  ['綠豆', 0x91ac49, 0.09, 0.066, 0.063],
  ['赤豆', 0xa22f28, 0.112, 0.074, 0.072],
  ['黑米', 0x503444, 0.11, 0.041, 0.037],
  ['豌豆', 0x89bf38, 0.092, 0.091, 0.09],
  ['黃豆', 0xf2bd61, 0.097, 0.085, 0.078],
];
const pairs = [
  [0, 1],
  [0, 2],
  [5, 7],
  [0, 3],
  [1, 4],
  [0, 4],
  [5, 6],
  [2, 3],
];
const count = 560;

const dummy = new T.Object3D();
const grains = types.map(([, color], i) => {
  const geo = new T.SphereGeometry(1, 14, 10);
  const p = geo.attributes.position;
  if (i === 1) {
    const round = (x) => Math.sign(x) * Math.abs(x) ** 0.68;
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j);
      p.setXYZ(
        j,
        round(x),
        round(p.getY(j)) * (0.91 + 0.24 * x),
        round(p.getZ(j)),
      );
    }
    geo.computeVertexNormals();
  }
  const m = new T.InstancedMesh(
    geo,
    new T.MeshStandardMaterial({ color, roughness: 0.39 }),
    count,
  );
  if (i === 0 || i === 1) {
    const detail = surface(i);
    m.material.color.set(0xffffff);
    m.material.map = detail;
    m.material.bumpMap = detail;
    m.material.bumpScale = i === 1 ? 0.003 : 0.001;
    m.material.roughness = i === 1 ? 0.32 : 0.54;
  }
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  scene.add(m);
  return m;
});
const el = (id) => document.getElementById(id);
let round = 0,
  pace = 1,
  paused = false,
  tray,
  particles,
  stroke,
  clock,
  drag;
const cursor = { x: 0, y: 0, z: 1, gap: 0.4 };
function reset() {
  tray?.world.free();
  tray = makeTray();
  clock = 0;
  stroke = null;
  drag = null;
  Object.assign(cursor, { x: 0, y: 0, z: 1, gap: 0.4 });
  const pair = mode === 'watch' ? pairs[round++ % pairs.length] : pairs[0];
  el('next').textContent = pair.map((i) => types[i][0]).join('・') + ' ↻';
  document.querySelector('span').textContent = '第 ' + round + ' 輪';
  grains.forEach((m) => (m.count = 0));
  // Stagger the layers so the initial pour starts without interpenetration.
  const cells = [];
  for (let j = -5; j <= 5; j++)
    for (let i = -10; i <= 10; i++)
      if ((i / 10.5) ** 2 + (j / 5.5) ** 2 <= 1)
        cells.push([i * 0.26, 1.96 + j * 0.26]);
  particles = Array.from({ length: count }, (_, i) => {
    const [x, y] = cells[i % cells.length],
      layer = Math.floor(i / cells.length);
    const k = pair[rand() < 0.54 ? 0 : 1],
      m = grains[k],
      index = m.count++;
    const scale = 0.88 + rand() * 0.2;
    const size = types[k].slice(2).map((v) => v * scale);
    const body = tray.add(
      k,
      size,
      [
        x + 0.11 * sin(layer * 2),
        y + 0.11 * cos(layer * 2),
        0.16 + layer * 0.25 + rand() * 0.04,
      ],
      rand() * tau,
    );
    m.setColorAt(index, new T.Color().setScalar(0.68 + rand() * 0.43));
    return { k, index, size, body };
  });
  for (const m of grains) if (m.count) m.instanceColor.needsUpdate = true;
}
let mode = 'watch',
  remaining = 30;
const hud = el('hud'),
  scoreboard = el('score');
const zones = [-1, 1].map((side, i) => {
  const zone = new T.Mesh(
    new T.PlaneGeometry(3.82, 3.8),
    new T.MeshBasicMaterial({
      color: i ? 0xffac31 : 0x90dfec,
      transparent: true,
      opacity: 0.115,
      depthWrite: false,
    }),
  );
  zone.position.set(side * 2.11, -2.2, 0.003);
  scene.add(zone);
  return zone;
});
function tally() {
  const bins = [
    { right: 0, wrong: 0 },
    { right: 0, wrong: 0 },
  ];
  let good = 0,
    bad = 0;
  for (const p of particles) {
    const { x, y } = p.body.translation();
    const value = scoreGrain(p.k, x, y);
    if (value) bins[x < 0 ? 0 : 1][value > 0 ? 'right' : 'wrong']++;
    if (value > 0) good++;
    if (value < 0) bad++;
  }
  return { good, bad, bins, points: Math.max(0, good * 2 - bad) };
}
function report() {
  const { good, bad, bins, points } = tally();
  bins.forEach(({ right, wrong }, i) => {
    const label = el(i ? 'corn' : 'rice');
    const text =
      (i ? '玉米' : '白米') + '  ' + right + (wrong ? '  錯' + wrong : '');
    if (label.textContent !== text) label.textContent = text;
  });
  scoreboard.textContent =
    Math.ceil(remaining) +
    ' 秒　✓ ' +
    good +
    '　× ' +
    bad +
    '　' +
    points +
    ' 分';
  if (mode === 'finish') {
    let best = points;
    try {
      best = Math.max(points, Number(localStorage.getItem('grainBest')) || 0);
      localStorage.setItem('grainBest', String(best));
    } catch {
      /* Storage may be disabled in a stream overlay. */
    }
    el('hint').textContent =
      '本局 ' + points + ' 分 · 個人最佳 ' + best + ' 分';
  }
}
function changeMode(next) {
  mode = next;
  const watch = next === 'watch';
  zones.forEach((z) => (z.visible = !watch));
  hud.hidden = watch;
  el('next').hidden = el('speed').hidden = el('hide').hidden = !watch;
  el('exit').hidden = watch;
  el('pause').hidden = next === 'finish';
  el('play').textContent = watch
    ? '挑戰'
    : next === 'finish'
      ? '再玩一次'
      : '重來';
  if (next === 'finish') {
    drag = null;
    report();
    return;
  }
  paused = false;
  el('pause').textContent = '暫停';
  remaining = 30;
  if (!watch) {
    document.body.classList.remove('clean');
    el('hint').textContent = '拖動筷子　左下白米 · 右下玉米　對 +2 錯 −1';
  }
  reset();
  if (!watch) report();
}
el('play').onclick = () => changeMode('play');
el('exit').onclick = () => changeMode('watch');

el('play').disabled = true;
initPhysics().then(() => {
  el('play').disabled = false;
  changeMode('watch');
  renderer.setAnimationLoop(frame);
});
let audio,
  sounds,
  enabled = false;
// Plan only the chopsticks. Grains have no destination or scripted transforms.
function chooseStroke() {
  const side = rand() < 0.5 ? -1 : 1;
  const kind = pairs[(round - 1) % pairs.length][side === 1 ? 1 : 0];
  let score = Infinity,
    goal;
  const lane = side * (0.25 + rand() * 1.65);
  for (const p of particles) {
    const pos = p.body.translation();
    if (
      p.k !== kind ||
      (pos.y < -0.3 && pos.x * side > 0.2) ||
      pos.y < -2.95 ||
      Math.abs(pos.x) > 3.25
    )
      continue;
    const rank = pos.y + 0.68 * Math.abs(pos.x - lane) + rand() * 0.38;
    if (rank < score) {
      score = rank;
      goal = pos;
    }
  }
  const { x, y } = goal ?? { x: lane, y: 1 };
  const dx = side * 2.55 - x,
    dy = -2.85 - y,
    length = Math.hypot(dx, dy) || 1;
  return {
    x: x - (0.18 * dx) / length,
    y: y - (0.18 * dy) / length,
    dx: dx / length,
    dy: dy / length,
    distance: Math.min(length + 0.25, 1.9 + rand() * 0.85),
    age: 0,
  };
}
function advance() {
  let target;
  if (drag && !tray.returning) {
    target = strokeTarget(drag, cursor);
    if (target.done) drag = null;
  } else if (mode === 'play')
    target = { x: cursor.x, y: cursor.y, z: 0.85, gap: 0.26 };
  else {
    if (!stroke) stroke = chooseStroke();
    const s = stroke;
    const f = s.age;
    const d = s.distance * smooth((f - 0.22) / 0.83);
    target = {
      x: s.x + s.dx * d,
      y: s.y + s.dy * d,
      z: 0.052 + 0.78 * (1 - smooth(f / 0.22) + smooth((f - 1.05) / 0.19)),
      gap: 0.06 + 0.25 * (1 - smooth(f / 0.21) + smooth((f - 1.02) / 0.2)),
    };
    if (f > 0 || Math.hypot(cursor.x - s.x, cursor.y - s.y) < 0.04) s.age += dt;
    if (s.age > 1.26) stroke = null;
    clock += dt;
    if (clock > 37) {
      reset();
      return;
    }
    if (clock > 35) {
      target = { x: 0, y: -3.8, z: 1, gap: 0.4 };
      if (!tray.returning) {
        tray.returning = true;
        tray.world.gravity = { x: 0, y: 21, z: -20 };
        particles.forEach((p) => p.body.wakeUp());
      }
    }
  }
  const distance = Math.hypot(target.x - cursor.x, target.y - cursor.y);
  const speed = cursor.z > 0.62 ? 19 : 5.4;
  const factor = Math.min(1, (speed * dt) / (distance || 1));
  cursor.x = mix(cursor.x, target.x, factor);
  cursor.y = mix(cursor.y, target.y, factor);
  cursor.z += Math.max(-0.04, Math.min(0.04, target.z - cursor.z));
  cursor.gap += Math.max(-0.018, Math.min(0.018, target.gap - cursor.gap));
  tray.tips.forEach((body, i) => {
    const sign = i * 2 - 1,
      g = sticks[i];
    g.rotation.set(-0.34, 0, sign * 0.16 - cursor.x * 0.05);
    body.setNextKinematicTranslation({
      x: cursor.x + sign * cursor.gap,
      y: cursor.y,
      z: cursor.z,
    });
    body.setNextKinematicRotation(g.quaternion);
  });
  tray.world.step();
  if (enabled && cursor.z < 0.55) sounds.contacts(tray, cursor.x);
}
function draw() {
  if (mode !== 'watch') {
    for (const [i, zone] of zones.entries()) {
      const label = el(i ? 'corn' : 'rice');
      label.style.left = 50 + (50 * zone.position.x) / camera.right + '%';
      label.style.top = 50 + (50 * 3.48) / camera.top + '%';
    }
  }
  tray.tips.forEach((b, i) => sticks[i].position.copy(b.translation()));
  for (const p of particles) {
    if (p.asleep && p.body.isSleeping()) continue;
    p.asleep = p.body.isSleeping();
    dummy.position.copy(p.body.translation());
    dummy.quaternion.copy(p.body.rotation());
    dummy.scale.set(...p.size);
    dummy.updateMatrix();
    grains[p.k].setMatrixAt(p.index, dummy.matrix);
  }
  for (const m of grains) if (m.count) m.instanceMatrix.needsUpdate = true;
  renderer.render(scene, camera);
}
const clean = () => document.body.classList.toggle('clean');
if (new URLSearchParams(location.search).get('clean') === '1') clean();
el('hide').onclick = clean;
el('pause').onclick = () => {
  paused = !paused;
  drag = null;
  el('pause').textContent = paused ? '繼續' : '暫停';
};
el('next').onclick = () => {
  if (tray) reset();
};
el('speed').onclick = () => {
  pace = pace === 1 ? 2 : pace === 2 ? 0.5 : 1;
  el('speed').textContent = pace + '×';
};
let bed
const music=el('music')
function selectBed(){bed.select(music.value).catch(()=>{music.value='off';bed.select('off')})}
music.onchange=()=>{if(!enabled)el('sound').click();else selectBed()}
el('sound').onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  enabled = !enabled;
  el('sound').textContent = enabled ? '靜音' : '開聲音';
  sounds ??= makeSounds(audio);
  sounds.mute(!enabled);
  if(!bed){bed=soundscape(audio);selectBed()}
  else if(enabled)selectBed()
  bed.mute(!enabled)
};
onkeydown = (e) => {
  if (mode === 'watch' && e.key.toLowerCase() === 'h') clean();
};
const canvas = renderer.domElement;
function point(e) {
  return {
    x: Math.max(
      -3.8,
      Math.min(3.8, ((2 * e.clientX) / innerWidth - 1) * camera.right),
    ),
    y: Math.max(
      -3.9,
      Math.min(3.9, (1 - (2 * e.clientY) / innerHeight) * camera.top),
    ),
  };
}
canvas.onpointerdown = (e) => {
  if (document.body.classList.contains('clean')) clean();
  if (
    (drag && !drag.released) ||
    paused ||
    !tray ||
    tray.returning ||
    mode === 'finish'
  )
    return;
  canvas.setPointerCapture(e.pointerId);
  const start = point(e);
  drag = { id: e.pointerId, start, path: [start] };
  stroke = null;
};
canvas.onpointermove = (e) => {
  if (drag?.id !== e.pointerId || drag.released) return;
  for (const sample of e.getCoalescedEvents?.() || [])
    appendPoint(drag.path, point(sample));
  appendPoint(drag.path, point(e));
};
canvas.onpointerup = (e) => {
  if (drag?.id === e.pointerId) {
    appendPoint(drag.path, point(e));
    drag.released = true;
  }
};
canvas.onpointercancel = (e) => {
  if (drag?.id === e.pointerId) drag = null;
};
canvas.onlostpointercapture = (e) => {
  if (drag?.id === e.pointerId) drag.released = true;
};
let nextReport = 0;
let last = performance.now(),
  debt = 0;
function frame(now) {
  if (!paused && mode !== 'finish') {
    if (mode === 'play') {
      remaining = Math.max(0, remaining - Math.min(0.5, (now - last) * 0.001));
      if (!remaining) {
        changeMode('finish');
        last = now;
        draw();
        return;
      }
    }
    debt = Math.min(
      0.075,
      debt + (now - last) * 0.001 * (mode === 'watch' ? pace : 1),
    );
    while (debt >= dt) {
      advance();
      debt -= dt;
    }
  }
  if (mode === 'play' && !paused && now >= nextReport) {
    report();
    nextReport = now + 80;
  }
  last = now;
  draw();
}
