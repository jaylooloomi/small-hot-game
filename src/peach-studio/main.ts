import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { dot, palettes, pick, random, sticker, surface } from './art';

const renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 5000);
camera.position.z = 3000;
scene.environment = new T.PMREMGenerator(renderer).fromScene(
  new RoomEnvironment(),
).texture;
const sun = new T.DirectionalLight(0xfff6eb, 1.6);
sun.position.set(-4, 6, 9);
scene.add(sun);
const desk = surface(512, 512);
desk.fillStyle = '#eed4c9';
desk.fillRect(0, 0, 512, 512);
for (let i = 0; i < 512; i += 128) {
  desk.fillStyle = '#fff6';
  desk.fillRect(i, 0, 3, 512);
  desk.fillRect(0, i, 512, 3);
}
for (let i = 0; i < 40000; i++)
  dot(desk, random(512), random(512), 1, pick(['#fff2', '#6923110b']));
function plane(
  parent: T.Object3D,
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  z: number,
) {
  const map = new T.CanvasTexture(c.canvas);
  map.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  m.position.z = z;
  m.renderOrder = z;
  parent.add(m);
  return m;
}
const table = plane(scene, desk, 16000, 16000, -160);
const tile = table.material.map!;
tile.wrapS = tile.wrapT = T.RepeatWrapping;
tile.repeat.set(32, 32);
table.rotation.z = 0.16;
function mesh(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  color: string,
  x: number,
  y: number,
  z: number,
  metalness = 0,
) {
  const m = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ color, metalness, roughness: 0.23 }),
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function box(
  parent: T.Object3D,
  w: number,
  h: number,
  d: number,
  r: number,
  color: string,
  x: number,
  y: number,
  z: number,
  metal = 0,
) {
  return mesh(
    parent,
    new RoundedBoxGeometry(w, h, d, 5, r),
    color,
    x,
    y,
    z,
    metal,
  );
}
const pearl = new T.SphereGeometry(1, 32, 24);
function bead(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  color: string,
  metal = 0.18,
) {
  const m = mesh(parent, pearl, color, x, y, z, metal);
  m.scale.setScalar(r);
  return m;
}
const stage = new T.Group(),
  phone = new T.Group(),
  tools = [new T.Group(), new T.Group(), new T.Group()];
scene.add(stage);
stage.add(phone, ...tools);
const frame = box(phone, 660, 1260, 140, 70, '#faa999', 0, 0, -75, 0.32);
const lenses = new T.Group();
phone.add(lenses);
box(lenses, 253, 265, 72, 36, '#ffefde', -152, 443, 16, 0.5);
for (const [x, y] of [
  [-208, 502],
  [-208, 383],
  [-95, 444],
]) {
  for (const [r, z, color] of [
    [56, 58, '#ab998b'],
    [47, 65, '#141322'],
    [31, 69, '#323148'],
    [24, 73, '#101121'],
  ] as const) {
    const lens = mesh(
      lenses,
      new T.CylinderGeometry(r, r, 10, 64),
      color,
      x,
      y,
      z,
      0.65,
    );
    lens.rotation.x = Math.PI / 2;
  }
  bead(lenses, x - 9, y + 10, 80, 6, '#87bfff');
}
bead(lenses, -90, 532, 54, 21, '#fff4c4');
const shadow = surface(900, 1500);
shadow.shadowBlur = 50;
shadow.shadowColor = '#56281577';
shadow.shadowOffsetY = 34;
shadow.beginPath();
shadow.roundRect(120, 120, 660, 1260, 70);
shadow.fill();
plane(phone, shadow, 900, 1500, -150);
const art = surface(600, 1200),
  base = surface(600, 1200);
const sheet = plane(stage, art, 600, 1200, 1);
const nail = box(stage, 595, 2390, 590, 292, '#d8977c', 0, -663, -306);
nail.material.roughness = 0.64;
const polish = mesh(
  stage,
  new T.SphereGeometry(1, 96, 64),
  '#ffffff',
  0,
  0,
  -22,
);
polish.scale.set(250, 416, 80);
polish.material.map = sheet.material.map;
polish.material.roughness = 0.29;
polish.material.color.setScalar(0.72);
// Project the canvas directly onto the curved nail.
const uv = polish.geometry.attributes.uv,
  pos = polish.geometry.attributes.position;
for (let i = 0; i < uv.count; i++)
  uv.setXY(
    i,
    0.5 + (pos.getX(i) * 250) / 600,
    0.5 + (pos.getY(i) * 416) / 1200,
  );
for (const s of [-1, 1]) {
  const arm = box(tools[0], 24, 635, 22, 10, '#ffc589', s * 38, 310, 0, 0.78);
  arm.rotation.z = -s * 0.09;
}
box(tools[1], 592, 104, 45, 20, '#fff6ee', 0, 0, 0);
box(tools[1], 574, 22, 24, 10, '#537987', 0, -44, 17);
box(tools[1], 210, 65, 26, 13, '#e9a675', 0, 9, 30, 0.52);
const brush = box(tools[2], 144, 162, 26, 12, '#cf5650', 0, 76, 0);
box(tools[2], 67, 390, 60, 29, '#ffe9db', 0, 331, 0, 0.4);
box(tools[2], 168, 454, 160, 52, '#d39764', 0, 615, 0, 0.8);
for (let i = 0; i < 44; i++) {
  const side = i % 2 ? 1 : -1,
    x = side * (510 + random(710)),
    y = random(1540) - 770;
  const r = 10 + random(24);
  bead(scene, x, y, -100, r, pick(['#fff5e3', '#fdb595', '#edb569']), 0.4);
}
for (const s of [-1, 1]) {
  const pad = box(scene, 435, 602, 44, 22, '#fff8ed', s * 750, s * 315, -122);
  pad.rotation.z = -0.27;
  const card = surface(435, 602);
  for (let i = 0; i < 6; i++)
    sticker(
      card,
      118 + (i % 2) * 200,
      110 + Math.floor(i / 2) * 192,
      75,
      random(0.6) - 0.3,
      i + (s + 1),
      palettes[s + 1],
    );
  const print = plane(scene, card, 435, 602, -97);
  print.position.set(s * 750, s * 315, -97);
  print.rotation.z = -0.27;
}
let span = 0;
function resize() {
  span = Math.max(1990, (innerHeight / innerWidth) * 850);
  const w = (span * innerWidth) / innerHeight;
  Object.assign(camera, {
    left: -w / 2,
    right: w / 2,
    top: span * 0.48,
    bottom: -span * 0.52,
  });
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight);
}
resize();
window.onresize = resize;
const buttons = document.querySelectorAll<HTMLButtonElement>('header button');
const el = (id: string) => document.getElementById(id)!;
let mode = 0,
  selection = 0,
  p = palettes[0],
  time = 0,
  speed = 1,
  paused = false,
  drag = false;
let duration = 0,
  front = 0;
type Deco = { x: number; y: number; r: number; a: number; k: number };
let pieces: Deco[] = [],
  bubbles: Deco[] = [];
function stamp(c: CanvasRenderingContext2D, d: Deco) {
  sticker(c, d.x, d.y, d.r, d.a, d.k, p);
}
function reset() {
  time = front = 0;
  drag = false;
  p = pick(palettes.filter((v) => v !== p));
  frame.material.color.set(mode === 1 ? '#393548' : p[1]);
  brush.material.color.set(p[1]);
  stage.rotation.z = (Math.random() - 0.5) * 0.22;
  phone.visible = sheet.visible = mode !== 2;
  nail.visible = polish.visible = mode === 2;
  lenses.visible = mode === 0;
  tools.forEach((t) => (t.visible = false));
  base.clearRect(0, 0, 600, 1200);
  const g = base.createLinearGradient(0, 0, 520, 1150);
  g.addColorStop(0, mode === 2 ? '#f9d7c9' : p[4]);
  g.addColorStop(1, mode === 2 ? '#d99990' : p[0]);
  base.fillStyle = g;
  base.fillRect(0, 0, 600, 1200);
  for (let i = 0; i < 200; i++)
    dot(base, random(600), random(1200), random(5), '#fff9');
  pieces = Array.from({ length: 15 }, (_, i) => ({
    x: 100 + 200 * (i % 3) + random(24) - 12,
    y: 112 + 239 * Math.floor(i / 3) + random(34) - 17,
    r: 71 + random(20),
    k: Math.floor(random(8)),
    a: random(0.8) - 0.4,
  })).slice(2);
  bubbles = Array.from({ length: 30 }, () => ({
    x: 45 + random(510),
    y: 80 + random(1050),
    r: 6 + random(26),
    a: random(6),
    k: 0,
  }));
  if (mode === 1) {
    stamp(base, { x: 300, y: 575, k: pick([0, 1, 2, 5, 7]), r: 219, a: -0.1 });
    for (let i = 0; i < 8; i++)
      stamp(base, {
        x: 85 + (i % 4) * 143,
        y: i < 4 ? 215 : 958,
        k: i,
        r: 51,
        a: random(0.6) - 0.3,
      });
    base.fillStyle = '#191721';
    base.beginPath();
    base.roundRect(208, 25, 184, 46, 23);
    base.fill();
  }
  duration = [pieces.length * 0.88, 7, 8][mode];
  el('hint').textContent = [
    '點一下貼上貼紙',
    '向下拖曳刮板，推走氣泡',
    '拖曳筆刷，自由上色',
  ][mode];
}
function paint(x: number, y: number) {
  base.fillStyle = p[1];
  base.beginPath();
  base.roundRect(x - 74, y - 76, 148, 105, 24);
  base.fill();
}
const moving = surface(320, 320);
let cached: Deco | undefined;
function update() {
  const t = Math.min(time, duration),
    tool = tools[mode];
  tool.visible = time < duration && !drag;
  if (mode === 0) {
    const n = Math.min(13, Math.floor(t / 0.88 + 1e-8)),
      f = t / 0.88 - n;
    while (pieces.length > 13 - n) stamp(base, pieces.shift()!);
    const d = pieces[0];
    if (d) {
      const lift = (1 - f) ** 3;
      tool.position.set(d.x - 300 + lift * 360, 600 - d.y + lift * 350, 130);
      tool.rotation.z = -0.66;
    }
  } else if (mode === 1) {
    front = Math.max(front, 1250 * (t / duration) ** 1.2);
    tool.position.set(0, 650 - front, 130);
  } else {
    const n = Math.min(4, Math.floor(t / 1.6)),
      f = t / 1.6 - n;
    const y = 145 + Math.min(1, f * 1.18) * 930,
      x = 40 + n * 130;
    if (!drag) {
      base.fillStyle = p[1];
      base.beginPath();
      base.roundRect(x - 74, 65, 148, y - 36, 24);
      base.fill();
      tool.position.set(x - 300, 600 - y + Math.max(0, f - 0.85) * 6200, 148);
    }
  }
  art.clearRect(0, 0, 600, 1200);
  art.save();
  art.beginPath();
  art.roundRect(0, 0, 600, 1200, 56);
  art.clip();
  art.drawImage(base.canvas, 0, 0);
  if (mode === 0 && pieces.length && !drag) {
    const d = pieces[0],
      lift = (1 - ((t / 0.88) % 1)) ** 3;
    if (cached !== d) {
      cached = d;
      moving.clearRect(0, 0, 320, 320);
      stamp(moving, { ...d, x: 160, y: 160 });
    }
    const size = 320 * (1 + 0.25 * lift);
    art.drawImage(
      moving.canvas,
      d.x + lift * 360 - size / 2,
      d.y - lift * 350 - size / 2,
      size,
      size,
    );
  }
  if (mode === 1) {
    art.fillStyle = '#d8f4ff55';
    art.fillRect(0, front, 600, 1200);
    for (const b of bubbles) {
      const y = Math.max(front + b.r, b.y);
      if (y > 1195) continue;
      const x = b.x + Math.sin(b.a + y * 0.016) * 11;
      dot(art, x, y, b.r, '#68849155');
      dot(art, x - 2, y - 3, b.r * 0.93, '#ebfcff99');
      dot(art, x - b.r * 0.35, y - b.r * 0.4, b.r * 0.21, 'white');
    }
    const shine = art.createLinearGradient(0, 0, 580, 230);
    ['#fff0', '#fff6', '#fff0', '#fff2', '#fff0'].forEach((v, i) =>
      shine.addColorStop(i / 4, v),
    );
    art.fillStyle = shine;
    art.fillRect(0, 0, 600, 1200);
  }
  if (mode === 2 && time >= duration) {
    for (let i = 0; i < 3; i++)
      stamp(art, { ...pieces[i], x: 215 + i * 83, y: 451 + i * 141, r: 62 });
    for (const b of bubbles) dot(art, b.x, b.y, b.r * 0.18, '#ffedba');
  }
  art.restore();
  sheet.material.map!.needsUpdate = true;
}
function interact(e: PointerEvent) {
  const v = stage.worldToLocal(
    new T.Vector3(
      ((e.clientX - innerWidth / 2) * span) / innerHeight,
      (0.48 - e.clientY / innerHeight) * span,
      0,
    ),
  );
  const x = v.x + 300,
    y = 600 - v.y;
  if (mode === 0) {
    if (
      pieces.length &&
      x > 0 &&
      x < 600 &&
      y > 0 &&
      y < 1200 &&
      !(x < 286 && y < 305)
    ) {
      stamp(base, { ...pieces.shift()!, x, y });
      time = (13 - pieces.length) * 0.88;
    }
  } else if (mode === 1) {
    front = Math.max(front, Math.min(1250, y + 50));
    time = duration * (front / 1250) ** (1 / 1.2);
  } else paint(x, y);
  update();
}
const canvas = renderer.domElement;
canvas.onpointerdown = (e) => {
  if (document.body.classList.contains('clean')) {
    document.body.classList.remove('clean');
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  drag = true;
  interact(e);
};
canvas.onpointermove = (e) => {
  if (drag && mode !== 0) interact(e);
};
canvas.onlostpointercapture = () => {
  drag = false;
};
buttons.forEach(
  (b, i) =>
    (b.onclick = () => {
      buttons[selection].classList.remove('active');
      b.classList.add('active');
      selection = i;
      mode = i % 3;
      reset();
      update();
    }),
);
function next() {
  if (selection === 3) mode = (mode + 1) % 3;
  reset();
  update();
}
el('next').onclick = next;
el('speed').onclick = () => {
  speed = speed === 2 ? 0.5 : speed * 2;
  el('speed').textContent = speed + '×';
};
el('play').onclick = () => {
  paused = !paused;
  el('play').textContent = paused ? '▶ 繼續' : 'Ⅱ 暫停';
};
el('hide').onclick = () => document.body.classList.add('clean');
window.onkeydown = (e) => {
  if (e.key.toLowerCase() === 'h') document.body.classList.toggle('clean');
};
if (new URLSearchParams(location.search).get('clean') === '1')
  document.body.classList.add('clean');
reset();
update();
let last = performance.now();
renderer.setAnimationLoop((now) => {
  if (!paused && !drag) {
    time += Math.min(0.1, (now - last) / 1000) * speed;
    if (time > duration + 2.4) next();
    else if (time <= duration + 0.21) update();
  }
  last = now;
  renderer.render(scene, camera);
});
