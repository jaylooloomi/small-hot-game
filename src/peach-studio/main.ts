import { Collage, type Decal, type Edit } from './collage';
import { Workbench } from './workbench';
import { drawPair } from './comparison';
import {
  manicure,
  decorate,
  naturalNail,
  sheen,
  type Finish,
} from './manicure';
import { touchesNail } from './design';
import {
  bladeTilt,
  bubblePosition,
  layout,
  stickerDeck,
  onSurface,
  pushFilm,
  type Point,
} from './design';
import { Foley } from './foley';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { dot, palettes, pick, random, sticker, surface } from './art';

const renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 5000);
camera.position.z = 3000;
function roomLighting() {
  const generator = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const target = generator.fromScene(room);
  room.dispose();
  generator.dispose();
  return target;
}
let lighting = roomLighting();
scene.environment = lighting.texture;
const sun = new T.DirectionalLight(0xfff6eb, 1.6);
sun.position.set(-4, 6, 9);
scene.add(sun);
sun.layers.enable(1);
const workbench = new Workbench(renderer, scene, camera);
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
const art = surface(600, 1200, true),
  base = surface(600, 1200, true);
const sheet = plane(stage, art, 600, 1200, 1);
const artwork = sheet.material.map!;
const reduced = surface(300, 600, true);
artwork.generateMipmaps = false;
artwork.minFilter = T.LinearFilter;
// Keep the editable source at full resolution. Match the upload to the
// projected footprint at low pixel densities instead of generating mipmaps.
function uploadArtwork() {
  const small = (renderer.domElement.height / span) * 600 <= 250;
  const source = small ? reduced.canvas : art.canvas;
  if (artwork.image !== source) {
    artwork.dispose();
    artwork.image = source;
  }
  if (small) {
    reduced.globalCompositeOperation = 'copy';
    reduced.drawImage(art.canvas, 0, 0, 300, 600);
  }
  artwork.needsUpdate = true;
}
const hand = manicure(stage, sheet.material.map!);
const reflection = sheen();
let finish: Finish = 'gel';
const options = document.querySelectorAll<HTMLButtonElement>(
  '#finish-tools [data-tool]',
);
function chooseTool(value: Finish) {
  finish = value;
  for (const button of Array.from(options))
    button.setAttribute('aria-pressed', String(button.dataset.tool === finish));
}
options.forEach(
  (button) =>
    (button.onclick = () => chooseTool(button.dataset.tool as Finish)),
);
for (const s of [-1, 1]) {
  const arm = box(tools[0], 24, 635, 22, 10, '#ffc589', s * 38, 310, 0, 0.78);
  arm.rotation.z = -s * 0.09;
}
box(tools[1], 592, 104, 45, 20, '#fff6ee', 0, 0, 0);
box(tools[1], 574, 22, 24, 10, '#537987', 0, -44, 17);
box(tools[1], 210, 65, 26, 13, '#e9a675', 0, 9, 30, 0.52);
const brush = box(tools[2], 144, 162, 26, 12, '#cf5650', 0, 76, 0);
const bristles = brush.geometry.attributes.position;
for (let i = 0; i < bristles.count; i++) {
  const x = bristles.getX(i),
    y = bristles.getY(i);
  const root = (y + 81) / 162;
  bristles.setX(i, x * (1 - 0.55 * root));
  bristles.setY(i, y + (1 - root) * 17 * (x / 72) ** 2);
}
brush.geometry.computeVertexNormals();
const strands = surface(256, 128);
strands.fillStyle = 'white';
strands.fillRect(0, 0, 256, 128);
for (let i = 0; i < 100; i++) {
  strands.fillStyle = 'rgba(52,19,18,' + random(0.34) + ')';
  strands.fillRect(random(256), 0, random(3), 128);
}
brush.material.map = new T.CanvasTexture(strands.canvas);
brush.material.map.colorSpace = T.SRGBColorSpace;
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
let dirty = true;
let contextLost = false;
renderer.domElement.addEventListener('webglcontextlost', () => {
  contextLost = true;
  // Release listeners tied to the original context before Three replaces it.
  workbench.release();
  artwork.dispose();
  lighting.dispose();
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  lighting = roomLighting();
  scene.environment = lighting.texture;
  artwork.needsUpdate = true;
  contextLost = false;
  workbench.invalidate();
  dirty = true;
});
let span = 0,
  center = 0.48;
let manual = false,
  finished = false,
  choice = 0,
  total = 0;
const interval = 0.88;
const backdrop = surface(600, 1200);
const colors = [
  '#cf4563',
  '#f48a79',
  '#ffd373',
  '#77b99f',
  '#629ce6',
  '#b57de3',
  '#694066',
  '#fff3e9',
];
const names = [
  '小熊',
  '兔子',
  '小花',
  '愛心',
  '櫻桃',
  '星星',
  '蝴蝶結',
  '雲朵',
  '小鯨魚',
  '水母',
  '珍珠貝',
  '小丑魚',
  '海龜',
  '螃蟹',
  '救生圈',
  '帆船',
  '冰淇淋',
  '甜甜圈',
  '杯子蛋糕',
  '馬卡龍',
  '巧克力餅乾',
  '珍奶',
  '糖果',
  '草莓',
];
const packs = document.querySelectorAll<HTMLButtonElement>('#packs button');
let pack = 0;
const lastPack = [-1, -1, -1];
packs.forEach(
  (button, index) =>
    (button.onclick = () => {
      if (pointer !== undefined || collage.moving || pack === index) return;
      pack = index;
      choice = pack * 8;
      controls();
      update();
    }),
);
let style = 0,
  lacquer: CanvasGradient;
type Action = {
  coat?: boolean;
  points: Point[];
  finish: Finish;
  color: string;

  start: number;
  tilt: number;
};
const actions: Action[] = [];
let pointer: number | undefined;

function resize() {
  dirty = true;
  workbench.invalidate();
  const landscape = innerHeight <= 510 && innerWidth > innerHeight;
  const top = landscape ? 8 : 78,
    bottom = landscape
      ? 8
      : manual && !finished && mode !== 1
        ? mode === 0
          ? 224
          : 174
        : 112;
  center = (innerHeight + top - bottom) / (2 * innerHeight);
  span = Math.max(
    1730,
    (1380 * innerHeight) / Math.max(180, innerHeight - top - bottom),
    (innerHeight / innerWidth) * 850,
  );
  const w = (span * innerWidth) / innerHeight;
  Object.assign(camera, {
    left: -w / 2,
    right: w / 2,
    top: span * center,
    bottom: -span * (1 - center),
  });
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  // CSS follows the mobile viewport immediately, avoiding a stale landscape
  // width feeding back into innerWidth after the phone returns to portrait.
  renderer.setSize(innerWidth, innerHeight, false);
  uploadArtwork();
}
resize();
window.onresize = resize;
const buttons = document.querySelectorAll<HTMLButtonElement>(
  'header button:not(#sound)',
);
const foley = new Foley();
const sound = document.querySelector<HTMLButtonElement>('#sound')!;
sound.onclick = async () => {
  sound.disabled = true;
  try {
    const enabled = await foley.toggle();
    sound.textContent = enabled ? '音效開' : '音效關';
    sound.setAttribute('aria-pressed', String(enabled));
  } catch {
    sound.textContent = '音效不可用';
  } finally {
    sound.disabled = false;
  }
};
const el = (id: string) => document.getElementById(id)!;
let mode = 0,
  selection = 3,
  p = palettes[0],
  time = 0,
  speed = 1,
  paused = false,
  drag = false;
let tilt = 0,
  lastFront = 0,
  remaining = 0,
  sweepPhase = 0;
let duration = 0,
  front = 0;
type Deco = Decal;
let pieces: Deco[] = [],
  bubbles: Deco[] = [];
function stamp(c: CanvasRenderingContext2D, d: Deco) {
  sticker(c, d.x, d.y, d.r, d.a, d.k, p);
}
let collage = new Collage();
const spriteCache = new Map<number, HTMLCanvasElement>();
function sprite(kind: number) {
  let image = spriteCache.get(kind);
  if (!image) {
    const c = surface(512, 512);
    sticker(c, 256, 256, 184, 0, kind, p);
    image = c.canvas;
    spriteCache.set(kind, image);
  }
  return image;
}
function drawCase(c: CanvasRenderingContext2D) {
  for (const d of collage.layers) {
    if (collage.moving && d === collage.current) continue;
    const size = (d.r * 512) / 184;
    c.save();
    c.translate(d.x, d.y);
    c.rotate(d.a);
    c.drawImage(sprite(d.k), -size / 2, -size / 2, size, size);
    c.restore();
  }
  const d = collage.current;
  if (
    !finished &&
    !collage.moving &&
    d &&
    !document.body.classList.contains('clean')
  ) {
    c.save();
    c.strokeStyle = '#96384a';
    c.lineWidth = 4;
    c.setLineDash([11, 9]);
    c.beginPath();
    c.arc(d.x, d.y, d.r * 1.17 + 7, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
}
const edits = document.querySelectorAll<HTMLButtonElement>('[data-edit]');
edits.forEach(
  (button) =>
    (button.onclick = () => {
      collage.edit(button.dataset.edit as Edit);
      update();
    }),
);
el('redo').onclick = () => {
  collage.redo();
  update();
};
let specks: { x: number; y: number; r: number }[] = [];
function background() {
  base.clearRect(0, 0, 600, 1200);
  const g = base.createLinearGradient(0, 0, 520, 1150);
  g.addColorStop(0, mode === 2 ? '#f9d7c9' : p[4]);
  g.addColorStop(1, mode === 2 ? '#d99990' : p[0]);
  base.fillStyle = g;
  base.fillRect(0, 0, 600, 1200);
  for (const { x, y, r } of specks) dot(base, x, y, r, '#fff9');
}
el('theme').onclick = () => {
  collage.recolor((collage.theme + 1) % palettes.length);
  update();
};
function reset() {
  collage = new Collage();
  spriteCache.clear();
  carried = undefined;

  time = front = lastFront = tilt = remaining = 0;
  sweepPhase = random(Math.PI * 2);
  pointer = undefined;
  actions.length = 0;
  finished = false;
  choice = 0;
  chooseTool('gel');
  tools[2].scale.x = 1;
  tools[2].rotation.z = 0;
  applied = 0;
  painted = 0;
  drag = false;
  p = pick(palettes.filter((v) => v !== p));
  frame.material.color.set(mode === 1 ? '#393548' : p[1]);
  brush.material.color.set(p[1]);
  stage.rotation.z = (Math.random() - 0.5) * 0.22;
  phone.visible = sheet.visible = mode !== 2;
  sheet.layers.set(mode === 0 ? 0 : 1);
  hand.visible = mode === 2;
  lenses.visible = mode === 0;
  tools.forEach((t) => (t.visible = false));
  collage.theme = palettes.indexOf(p);
  specks = Array.from({ length: 200 }, () => ({
    x: random(600),
    y: random(1200),
    r: random(5),
  }));
  background();
  if (mode === 2) naturalNail(base);
  style = (style + pick([1, 2])) % 3;
  pack = pick([0, 1, 2].filter((i) => i !== lastPack[mode]));
  lastPack[mode] = pack;
  const offset = pack * 8;
  if (mode === 0) choice = offset;
  const slots = layout(style);
  const deck = stickerDeck(pack, slots.length);
  pieces = slots.map(({ x, y, r }, i) => ({
    x: x + random(18) - 9,
    y: y + random(22) - 11,
    r: r * (0.94 + random(0.11)),
    k: deck[i],
    a: random(0.76) - 0.38,
  }));
  lacquer = base.createLinearGradient(120, 200, 480, 1000);
  lacquer.addColorStop(0, p[1]);
  lacquer.addColorStop(0.62, style === 2 ? p[2] : p[1]);
  lacquer.addColorStop(1, style === 0 ? p[4] : p[0]);
  bubbles = Array.from({ length: 30 }, () => ({
    x: 45 + random(510),
    y: 80 + random(1050),
    r: 6 + random(26),
    a: random(6),
    k: 0,
  }));
  if (mode === 1) {
    stamp(base, { x: 300, y: 575, k: deck[0], r: 209, a: -0.1 });
    for (let i = 0; i < 8; i++)
      stamp(base, {
        x: 85 + (i % 4) * 143,
        y: i < 4 ? 215 : 958,
        k: offset + i,
        r: 51,
        a: random(0.6) - 0.3,
      });
    base.fillStyle = '#191721';
    base.beginPath();
    base.roundRect(208, 25, 184, 46, 23);
    base.fill();
  }
  total = pieces.length;
  backdrop.drawImage(base.canvas, 0, 0);
  duration = [total * interval, 7, 10.5][mode];
  el('hint').textContent = [
    '點一下貼上貼紙',
    '向下拖曳刮板，推走氣泡',
    '拖曳筆刷，自由上色',
  ][mode];

  controls();
}
function controls() {
  el('packs').hidden = mode !== 0 || !manual || finished;
  packs.forEach((button, i) =>
    button.setAttribute('aria-pressed', String(pack === i)),
  );
  el('compare').textContent = reference ? '看 A/B' : '留作 A';
  el('finish').textContent = reference ? '完成 B' : '完成';
  el('compare').title = reference
    ? '並排展示 A 和 B'
    : '暫存這件作品，再修改一款來比較';
  el('case-tools').hidden = mode !== 0 || !manual || finished;
  el('finish-tools').hidden = mode !== 2 || !manual || finished;
  el('auto').hidden = manual;
  el('edit').hidden = !manual || finished;
  el('result').hidden = !finished;
  const tray = el('tray');
  tray.replaceChildren();
  if (finished)
    el('hint').textContent = [
      '專屬手機殼完成！',
      '氣泡清空，貼膜完成！',
      '指彩完成！',
    ][mode];
  else if (manual) {
    el('hint').textContent = [
      '拖曳貼紙到手機殼，點選可調整',
      '在手機上向下滑，慢慢推出氣泡',
      '選顏色，在指甲上拖曳混搭',
    ][mode];
    if (mode !== 1)
      for (let i = 0; i < 8; i++) {
        const swatch = surface(100, 100),
          button = document.createElement('button');
        const kind = mode === 0 ? pack * 8 + i : i;
        if (mode === 0) sticker(swatch, 50, 50, 35, 0, kind, p);
        else dot(swatch, 50, 50, 39, colors[i]);
        button.setAttribute(
          'aria-label',
          mode === 0
            ? names[kind]
            : ['莓紅', '珊瑚', '奶黃', '薄荷', '晴藍', '紫藤', '葡萄', '奶白'][
                i
              ],
        );
        button.setAttribute('aria-pressed', String(choice === kind));
        button.append(swatch.canvas);
        button.onclick = () => {
          choice = kind;
          for (const child of Array.from(tray.children))
            child.setAttribute('aria-pressed', String(child === button));
        };
        if (mode === 0) bindSticker(button, kind);
        tray.append(button);
      }
  }
  resize();
}
function bindSticker(button: HTMLButtonElement, k: number) {
  let origin: Point | undefined;
  let ghost: HTMLCanvasElement | undefined;
  button.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary || pointer !== undefined) return;
    button.click();
    origin = { x: e.clientX, y: e.clientY };
    button.setPointerCapture(e.pointerId);
  };
  button.onpointermove = (e) => {
    if (!origin || !button.hasPointerCapture(e.pointerId)) return;
    if (!ghost && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 7) {
      ghost = sprite(k);
      ghost.id = 'preview';
      document.body.append(ghost);
    }
    if (ghost) {
      ghost.style.left = e.clientX + 'px';
      ghost.style.top = e.clientY + 'px';
    }
  };
  button.onlostpointercapture = () => {
    origin = undefined;
    ghost?.remove();
    ghost = undefined;
  };
  button.onpointerup = (e) => {
    if (!ghost || !button.hasPointerCapture(e.pointerId)) return;
    const pt = local(e);
    if (
      !onSurface(0, pt) ||
      mode !== 0 ||
      finished ||
      !manual ||
      pointer !== undefined
    )
      return;
    collage.begin(pt, { ...pt, k, r: 76, a: random(0.5) - 0.25 }, true);
    collage.end();
    foley.tap(false);
    update();
  };
}
const airborne = surface(512, 512);
const flying = plane(stage, airborne, 1, 1, 116);
let carried: Decal | undefined;
function carry(d: Decal, lift: number) {
  flying.visible = true;
  flying.position.set(d.x - 300 + lift * 360, 600 - d.y + lift * 350, 116);
  flying.rotation.z = -d.a;
  flying.scale.setScalar(((d.r * 512) / 184) * (1 + 0.25 * lift));
  if (carried?.k !== d.k) {
    airborne.clearRect(0, 0, 512, 512);
    airborne.drawImage(sprite(d.k), 0, 0);
    flying.material.map!.needsUpdate = true;
  }
  carried = d;
}
const coatingTime = 8;
let painted = 0;
function coverColumn(pass: number, y: number) {
  base.fillStyle = lacquer;
  base.beginPath();
  base.roundRect(64 + pass * 118 - 74, y - 25, 148, 1140 - y, 36);
  base.fill();
}
function autoNail(t: number) {
  const brushTool = tools[2],
    tweezers = tools[0];
  tweezers.visible = false;
  // Complete any stroke whose lift-off fell between animation frames.
  while (painted < Math.min(5, Math.floor(t / 1.6)))
    coverColumn(painted++, 130);
  if (t < coatingTime) {
    const pass = Math.floor(t / 1.6);
    const phase = t / 1.6 - pass;
    const progress = Math.min(phase / 0.8, 1);
    const ease = progress * progress * (3 - 2 * progress);
    const lift = Math.max(0, (phase - 0.8) * 5);
    const x = 64 + pass * 118,
      y = 1070 - ease * 940;
    if (phase < 0.8) foley.rub(10, true);
    coverColumn(pass, y);
    brushTool.rotation.z = Math.PI - 0.24;
    brushTool.position.set(
      x - 300 + 118 * lift,
      600 - y - 940 * lift,
      148 + 100 * Math.sin(lift * Math.PI),
    );
    return;
  }
  brushTool.visible = false;
  const progress = Math.min(1, (t - coatingTime) / (duration - coatingTime));
  if (style === 0) {
    const x = progress * 690 - 45;
    const point = { x: 300, y: 345 };
    base.save();
    base.beginPath();
    base.rect(0, 0, x, 1200);
    base.clip();
    decorate(base, point, point, p[4], 'french');
    base.restore();
    brushTool.visible = progress < 1;
    brushTool.rotation.z = -0.38;
    brushTool.scale.x = 0.34;
    brush.material.color.set(p[4]);
    brushTool.position.set(x - 300, 255 - 175 * ((x - 300) / 300) ** 2, 142);
    if (progress < 1) foley.rub(5, true);
  } else {
    const count = style === 1 ? 5 : 1;
    const placed = Math.floor(progress * count);
    const lift = (1 - (progress * count - placed)) ** 3;
    for (let i = 0; i <= Math.min(placed, count - 1); i++) {
      const point =
        style === 1
          ? { x: 300 + (i - 2) * 69, y: 885 - (i - 2) ** 2 * 15 }
          : { x: 310, y: 596 };
      if (i === placed) {
        tweezers.visible = true;
        tweezers.rotation.z = -0.66;
        tweezers.position.set(
          point.x - 300 + lift * 295,
          600 - point.y + lift * 370,
          160,
        );
      } else if (i >= applied) {
        if (style === 1) decorate(base, point, point, p[1], 'pearl');
        else stamp(base, { ...pieces[0], ...point, r: 105 });
        foley.tap(false);
        applied++;
      }
    }
  }
}
let applied = 0;
function update() {
  dirty = true;
  if (mode === 0 && p !== palettes[collage.theme]) {
    p = palettes[collage.theme];
    frame.material.color.set(p[1]);
    spriteCache.clear();
    carried = undefined;
    background();
    controls();
  }
  flying.visible = false;
  if (manual) {
    (el('undo') as HTMLButtonElement).disabled =
      mode === 0 ? !collage.canUndo : !actions.length;
    if (mode === 0) {
      const selected = collage.current;
      const show = Boolean(selected) || collage.canRedo || collage.canUndo;
      el('case-tools').hidden = finished || !show;
      el('hint').textContent = finished
        ? '專屬手機殼完成！'
        : '拖曳貼紙到手機殼，點選可調整';
      edits.forEach(
        (b) =>
          (b.disabled =
            !selected ||
            collage.moving ||
            (b.dataset.edit === 'raise' &&
              collage.selected === collage.layers.length - 1) ||
            (b.dataset.edit === 'smaller' && selected.r <= 40) ||
            (b.dataset.edit === 'larger' && selected.r >= 190)),
      );
      (el('redo') as HTMLButtonElement).disabled =
        !collage.canRedo || collage.moving;
    }
    (el('finish') as HTMLButtonElement).disabled =
      mode === 0
        ? !collage.layers.length || collage.moving
        : mode === 1
          ? front < 1250
          : !actions.length;
    if (mode === 1 && !finished)
      el('hint').textContent =
        '向下滑動排氣泡 · ' + Math.floor(front / 12.5) + '%';
  }
  const t = Math.min(time, duration),
    tool = tools[mode];
  tool.visible = !finished && (manual ? mode === 1 || drag : time < duration);
  if (manual && mode === 2 && ['pearl', 'french'].includes(finish))
    tool.visible = false;
  if (mode === 0) {
    const n = Math.min(total, Math.floor(t / interval + 1e-8)),
      f = t / interval - n;
    while (pieces.length > total - n) {
      collage.layers.push(pieces.shift()!);
      foley.tap(false);
    }
    const d = pieces[0];
    if (d && !manual) {
      const lift = (1 - f) ** 3;
      tool.position.set(d.x - 300 + lift * 360, 600 - d.y + lift * 350, 130);
      tool.rotation.z = -0.66;
    }
  } else if (mode === 1) {
    if (!manual) {
      const target = 1250 * (t / duration) ** 1.2;
      tilt = bladeTilt(
        tilt,
        front,
        target,
        300 + 193 * Math.sin(sweepPhase + t * 1.6),
      );
      front = target;
    }
    foley.rub(front - lastFront, false);
    tool.rotation.z = -Math.atan(tilt / 300);
    tool.position.set(0, 650 - front, 130);
  } else {
    if (!manual) autoNail(t);
  }
  if (mode === 0 && collage.moving) {
    carry(collage.current, 0);
    flying.scale.multiplyScalar(1.08);
  } else if (mode === 0 && pieces.length && !manual) {
    const d = pieces[0],
      lift = (1 - ((t / interval) % 1)) ** 3;
    const unchanged = carried === d;
    carry(d, lift);
    if (unchanged) return;
  }
  art.clearRect(0, 0, 600, 1200);
  art.save();
  art.beginPath();
  art.roundRect(0, 0, 600, 1200, 56);
  art.clip();
  art.drawImage(base.canvas, 0, 0);
  if (mode === 0) {
    drawCase(art);
    workbench.invalidate();
  }
  if (mode === 1) {
    art.save();
    art.translate(300, front);
    art.rotate(Math.atan(tilt / 300));
    const fold = art.createLinearGradient(0, -16, 0, 91);
    fold.addColorStop(0, '#344c6744');
    fold.addColorStop(0.16, '#55739088');
    fold.addColorStop(0.24, '#ffffffee');
    fold.addColorStop(0.45, '#f4ffff88');
    fold.addColorStop(1, '#d8f4ff55');
    art.fillStyle = fold;
    art.fillRect(-720, -16, 1440, 1460);
    art.restore();
    let visible = 0;
    for (const b of bubbles) {
      const { x, y, r, compression } = bubblePosition(b, front, tilt);
      if (r <= 0) continue;
      visible++;
      art.save();
      art.translate(x, y);
      art.rotate(Math.atan(tilt / 300));
      art.scale(1 + compression * 0.28, 1 - compression * 0.28);
      const rim = art.createRadialGradient(-r * 0.12, -r * 0.18, 0, 0, 0, r);
      rim.addColorStop(0, '#ffffff0a');
      rim.addColorStop(0.72, '#e5ffff50');
      rim.addColorStop(0.91, '#8bafc077');
      rim.addColorStop(1, '#455786aa');
      art.fillStyle = rim;
      art.beginPath();
      art.arc(0, 0, r, 0, Math.PI * 2);
      art.fill();
      art.strokeStyle = '#fffffff2';
      art.lineWidth = r * 0.14;
      art.beginPath();
      art.arc(0, 0, r * 0.79, 3.55, 4.87);
      art.stroke();
      dot(art, r * 0.5, r * 0.48, r * 0.11, '#fff');
      art.restore();
    }
    if (visible < remaining && front > lastFront) foley.tap(true);
    remaining = visible;
    lastFront = front;
    const shine = art.createLinearGradient(0, 0, 580, 230);
    ['#fff0', '#fff6', '#fff0', '#fff2', '#fff0'].forEach((v, i) =>
      shine.addColorStop(i / 4, v),
    );
    art.fillStyle = shine;
    art.fillRect(0, 0, 600, 1200);
  }
  if (mode === 2 && !manual && time >= duration) {
    for (const b of bubbles) dot(art, b.x, b.y, b.r * 0.18, '#ffedba');
  }
  if (mode === 2) art.drawImage(reflection, 0, 0);
  art.restore();
  uploadArtwork();
}

// Render glints in front of the curved nail and glass without re-uploading the artwork.
const glint = surface(128, 128);
const glow = glint.createRadialGradient(64, 64, 0, 64, 64, 64);
glow.addColorStop(0, '#fff');
glow.addColorStop(0.3, '#fff9');
glow.addColorStop(1, '#fff0');
glint.fillStyle = glow;
glint.fillRect(0, 0, 128, 128);
glint.fillStyle = '#fff';
glint.fill(
  new Path2D('M64 0 Q69 58 120 64 Q69 69 64 128 Q59 69 8 64 Q59 58 64 0'),
);
const stars = Array.from({ length: 7 }, () =>
  plane(stage, glint, 138, 138, 210),
);
for (const object of [...tools, flying, ...stars]) {
  object.traverse((child) => child.layers.set(1));
}
let elapsed = 0;
function reveal(dt: number) {
  const complete = finished || (!manual && time >= duration);
  elapsed = complete ? elapsed + dt : 0;
  stars.forEach((star, i) => {
    const f = elapsed * 1.7 - i * 0.16;
    star.visible = complete && f > 0 && f < 1;
    if (!star.visible) return;
    const a = i * 2.4;
    star.position.set(
      Math.cos(a) * (mode === 2 ? 206 : 266),
      Math.sin(a) * (mode === 2 ? 350 : 502),
      210,
    );
    star.scale.setScalar(Math.sin(f * Math.PI));
    star.rotation.z = f * 0.7;
  });
}
const canvas = renderer.domElement;
// A fast drag can start a browser fling and swallow the next toolbar tap.
// Keep scrolling available outside the two direct-manipulation surfaces.
for (const target of [canvas, el('tray')]) {
  target.addEventListener(
    'touchmove',
    (event) => {
      if (event.cancelable && (drag || mode === 0)) event.preventDefault();
    },
    { passive: false },
  );
}
function local(e: PointerEvent): Point {
  const v = stage.worldToLocal(
    new T.Vector3(
      ((e.clientX - innerWidth / 2) * span) / innerHeight,
      (center - e.clientY / innerHeight) * span,
      0,
    ),
  );
  return { x: v.x + 300, y: 600 - v.y };
}
function takeOver() {
  if (mode === 0 && pieces.length && flying.visible) {
    const d = pieces[0];
    if (
      Math.hypot(flying.position.x + 300 - d.x, 600 - flying.position.y - d.y) <
      d.r
    )
      collage.layers.push(pieces.shift()!);
  }
  manual = true;
  tools[0].visible = false;
  tools[2].rotation.z = 0;
  time = 0;
  select(mode);
  backdrop.drawImage(base.canvas, 0, 0);
  controls();
  update();
}
function select(index: number) {
  selection = index;
  buttons.forEach((b, i) => b.classList.toggle('active', i === index));
}
function applyPoint(pt: Point) {
  const action = actions.at(-1)!;
  const prev = action.points.at(-1) ?? pt;
  if (mode === 1) {
    const end = pushFilm(front, prev, pt);
    tilt = bladeTilt(tilt, front, end, pt.x);
    front = end;
  } else if (mode === 2) {
    foley.rub(Math.hypot(pt.x - prev.x, pt.y - prev.y), true);
    decorate(base, prev, pt, action.color, action.finish);
    tools[2].scale.x = action.finish === 'liner' ? 0.24 : 0.8;
    brush.material.color.set(action.color);
    tools[2].rotation.z = -0.29;
    tools[2].position.set(pt.x - 300, 600 - pt.y, 148);
  }
  action.points.push(pt);
  update();
}
canvas.onpointerdown = (e) => {
  if (document.body.classList.contains('clean')) {
    document.body.classList.remove('clean');
    if (mode === 0) update();
    return;
  }
  if (finished || pointer !== undefined || e.button !== 0) return;
  const pt = local(e);
  const radius = finish === 'gel' ? 56 : finish === 'liner' ? 10 : 0;
  if (
    !onSurface(mode, pt) &&
    !(mode === 2 && radius && touchesNail(pt, radius))
  )
    return;
  if (!manual) {
    takeOver();
    if (mode === 1) Object.assign(pt, local(e));
  }
  pointer = e.pointerId;
  canvas.setPointerCapture(pointer);
  drag = true;
  if (mode === 0) {
    collage.begin(
      pt,
      { ...pt, k: choice, r: 76, a: random(0.5) - 0.25 },
      false,
      local(e),
    );
    tools[0].position.set(
      collage.current.x - 300,
      600 - collage.current.y,
      130,
    );
    tools[0].rotation.z = -0.66;
    update();
    return;
  }
  const action: Action = {
    points: [],
    finish,
    color: colors[choice],
    start: front,
    tilt,
  };
  actions.push(action);
  if (mode === 2 && finish === 'pearl') foley.tap(false);
  applyPoint(pt);
};
canvas.onpointermove = (e) => {
  if (pointer === e.pointerId && mode === 0) {
    collage.move(local(e));
    flying.position.set(collage.current.x - 300, 600 - collage.current.y, 116);
    tools[0].position.set(
      collage.current.x - 300,
      600 - collage.current.y,
      130,
    );
    dirty = true;
    return;
  }
  if (
    pointer === e.pointerId &&
    mode !== 0 &&
    (mode !== 2 || !['pearl', 'french'].includes(actions.at(-1)!.finish))
  ) {
    const pt = local(e);
    if (mode === 2 && !onSurface(mode, pt)) {
      pt.x = Math.min(600, Math.max(0, pt.x));
      pt.y = Math.min(1200, Math.max(0, pt.y));
    }
    applyPoint(pt);
  }
};
canvas.onpointercancel = (e) => {
  if (mode === 0 && pointer === e.pointerId) collage.end(true);
};
canvas.onlostpointercapture = (e) => {
  if (pointer !== e.pointerId) return;
  drag = false;
  pointer = undefined;
  if (mode === 0 && collage.moving) {
    collage.end();
    foley.tap(false);
  }
  if (mode === 1) {
    if (actions.at(-1)?.start === front) actions.pop();
    if (front >= 1250) {
      finished = true;
      controls();
    }
  }
  update();
};
el('undo').onclick = () => {
  if (pointer !== undefined) return;
  if (mode === 0) {
    collage.undo();
    update();
    return;
  }
  const action = actions.pop();
  if (!action) return;
  front = action.start;
  tilt = action.tilt;
  replay();
};
el('coat').onclick = () => {
  if (pointer !== undefined) return;
  actions.push({
    coat: true,
    points: [],
    finish,
    color: colors[choice],
    start: front,
    tilt,
  });
  foley.rub(50, true);
  replay();
};
function replay() {
  base.drawImage(backdrop.canvas, 0, 0);
  const coat = actions.filter((a) => a.coat).at(-1);
  if (coat) {
    base.fillStyle = coat.color;
    base.fillRect(0, 0, 600, 1200);
  }
  for (const a of actions) {
    if (mode === 2)
      a.points.forEach((pt, i) =>
        decorate(base, a.points[i - 1] ?? pt, pt, a.color, a.finish),
      );
  }
  update();
}
el('make').onclick = () => {
  manual = true;
  select(mode);
  reset();
  update();
};
el('finish').onclick = () => {
  finished = true;
  controls();
  update();
};
function renderPhoto() {
  stars.forEach((s) => (s.visible = false));
  workbench.render();
}
function download(source: HTMLCanvasElement, label: string) {
  const a = document.createElement('a');
  a.download = 'Peach-Studio-' + label + Date.now() + '.png';
  a.href = source.toDataURL();
  a.click();
}
el('save').onclick = () => {
  renderPhoto();
  download(canvas, '');
};
let reference: HTMLCanvasElement | undefined;
const pair = document.querySelector<HTMLDialogElement>('#pair')!;
const poster = pair.querySelector('canvas')!;
function revise() {
  if (mode === 1) reset();
  else {
    finished = false;
    elapsed = 0;
    controls();
  }
  update();
}
// Render the same physical crop for both works, even after a screen rotation.
// Use the original artwork instead of enlarging a low-DPI phone screenshot.
function capturePiece() {
  const c = surface(656, 1084);
  try {
    renderer.setDrawingBufferSize(c.canvas.width, c.canvas.height, 1);
    span = 1420;
    const halfWidth = (span * c.canvas.width) / c.canvas.height / 2;
    Object.assign(camera, {
      left: -halfWidth,
      right: halfWidth,
      top: span / 2,
      bottom: -span / 2,
    });
    camera.updateProjectionMatrix();
    uploadArtwork();
    workbench.invalidate();
    renderPhoto();
    c.drawImage(canvas, 0, 0);
    return c.canvas;
  } finally {
    resize();
    renderPhoto();
  }
}
el('compare').onclick = () => {
  const piece = capturePiece();
  if (!reference) {
    reference = piece;
    revise();
    return;
  }
  drawPair(poster, reference, piece);
  pair.returnValue = 'close';
  pair.showModal();
};
el('pair-save').onclick = () => download(poster, 'AB-');
pair.onclose = () => {
  if (pair.returnValue === 'edit') revise();
  if (pair.returnValue === 'clear') {
    reference = undefined;
    el('compare').textContent = '留作 A';
    poster.getContext('2d')!.clearRect(0, 0, poster.width, poster.height);
  }
};
el('fresh').onclick = el('again').onclick = () => {
  reset();
  update();
};
el('watch').onclick = el('resume').onclick = () => buttons[3].click();
buttons.forEach(
  (b, i) =>
    (b.onclick = () => {
      if (i === selection && !finished) return;
      if (i === 3) {
        manual = false;
        paused = false;
        el('play').textContent = 'Ⅱ 暫停';
      }
      select(i);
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
  if (pair.open) return;
  if (e.key.toLowerCase() === 'h') {
    document.body.classList.toggle('clean');
    if (mode === 0) update();
  }
};
if (new URLSearchParams(location.search).get('clean') === '1')
  document.body.classList.add('clean');
reset();
update();
let last = performance.now();
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (!document.hidden) dirty = true;
});
renderer.setAnimationLoop((now) => {
  if (document.hidden || contextLost) return;
  const dt = Math.max(0, Math.min(0.25, (now - last) / 1000));
  if (!manual && !paused && !drag) {
    const previous = time;
    time += dt * speed;
    if (time > duration + 2.8) next();
    else if (previous < duration) update();
  }
  reveal(Math.min(0.1, dt));
  last = now;
  if ((elapsed > 0 && elapsed < 1.5) || dirty) workbench.render();
  dirty = false;
});
