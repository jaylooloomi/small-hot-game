import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
const canvas = renderer.domElement;
document.body.append(canvas);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 150);
scene.environment = new T.PMREMGenerator(renderer).fromScene(
  new RoomEnvironment(),
).texture;
scene.environmentIntensity = 0.78;
camera.position.set(0, -18, 70);
camera.lookAt(0, 0, 0);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  const scale = Math.max(
    40 / innerWidth,
    27 / Math.max(innerHeight * 0.7, innerHeight - 200),
  );
  camera.right = (innerWidth * scale) / 2;
  camera.left = -camera.right;
  camera.top = (innerHeight * scale) / 2;
  camera.bottom = -camera.top;
  camera.setViewOffset(
    innerWidth,
    innerHeight,
    0,
    innerWidth <= 690 ? 24 : 0,
    innerWidth,
    innerHeight,
  );
  camera.updateProjectionMatrix();
}
onresize = resize;
resize();
const key = new T.DirectionalLight(0xfff3df, 2.2);
key.position.set(-15, 22, 40);
key.castShadow = true;
Object.assign(key.shadow.camera, {
  left: -26,
  right: 26,
  top: 26,
  bottom: -26,
});
key.shadow.mapSize.set(2048, 2048);
key.shadow.normalBias = 0.035;
key.shadow.radius = 4;
scene.add(key);
function mesh(
  geometry: T.BufferGeometry,
  color: number,
  z: number,
  parent: T.Object3D = scene,
  metalness = 0,
) {
  const obj = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness: metalness ? 0.17 : 0.44,
    }),
  );
  obj.position.z = z;
  obj.castShadow = obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}
const floor = new T.Mesh(
  new T.PlaneGeometry(200, 200),
  new T.ShadowMaterial({ opacity: 0.24 }),
);
floor.position.z = -1.6;
floor.receiveShadow = true;
scene.add(floor);
mesh(new RoundedBoxGeometry(35.5, 23.5, 1.55, 6, 0.77), 0xe84c20, -0.82);
mesh(new RoundedBoxGeometry(35.25, 23.25, 1.2, 6, 0.58), 0x202536, -0.6);
const points = Array.from(
  { length: 589 },
  (_, i) => new T.Vector3((i % 31) - 15, 9 - Math.floor(i / 31), 0),
);
function batch(geo: T.BufferGeometry, mat: T.Material, z: number) {
  const obj = new T.InstancedMesh(geo, mat, points.length);
  points.forEach((p, i) =>
    obj.setMatrixAt(i, new T.Matrix4().makeTranslation(p.x, p.y, z)),
  );
  scene.add(obj);
  return obj;
}
batch(
  new T.TorusGeometry(0.355, 0.044, 8, 24),
  new T.MeshStandardMaterial({ color: 0x434957 }),
  0.005,
);
batch(
  new T.CircleGeometry(0.35, 24),
  new T.MeshBasicMaterial({ color: 0x060912 }),
  0.012,
);
const beads = batch(
  new T.SphereGeometry(0.437, 24, 16),
  new T.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.96,
    roughness: 0.13,
    envMapIntensity: 1.65,
  }),
  -0.5,
);
beads.castShadow = true;
const pen = new T.Group();
scene.add(pen);
function tube(
  bottom: number,
  top: number,
  z: number,
  h: number,
  color: number,
  metal = 0,
) {
  mesh(
    new T.CylinderGeometry(top, bottom, h, 48),
    color,
    z + h / 2,
    pen,
    metal,
  ).rotation.x = Math.PI / 2;
}
tube(0.19, 0.32, 0, 0.72, 0xeeeeee, 1);
tube(0.32, 0.56, 0.72, 1.2, 0xff9511);
tube(0.56, 0.56, 1.92, 9, 0xffb410);
for (let i = 0; i < 5; i++) tube(0.58, 0.58, 2 + i * 0.29, 0.12, 0xf17a0a);
tube(0.575, 0.575, 9.85, 0.25, 0x282c39);
tube(0.56, 0.5, 10.92, 0.5, 0xe94a24);
tube(0.5, 0.39, 11.42, 0.12, 0xff6630);
const $ = (id: string) => document.getElementById(id)!;
const input = document.querySelector('input')!,
  speed = document.querySelector('select')!;
const random = Math.random;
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
const shapes = [
  'M0 8C-24 -6 -6 -12 0 -5C6 -12 24 -6 0 8Z',
  'M-10 -2L-10 -8L-5 -5Q0 -6 5 -5L10 -8V1C10 11 -10 11 -10 1ZM-5 0V1M5 0V1M-2 3Q0 5 2 3M-7 3L-13 2M7 3L13 2',
  'M0 -8L3 -2H10L5 2L7 8L0 5L-7 8L-5 2L-10 -2H-3Z',
  'M0 0C-17 -21 -17 21 0 0S17 21 0 0',
  'M-12 5Q0 -20 12 5M-9 5Q0 -13 9 5M-6 5Q0 -6 6 5',
  'M-12 0H-7L-4 -5L0 8L4 -8L7 0H12',
];
function pattern(label: string) {
  const ids = new Set<number>(),
    dx = Math.floor(random() * 3) - 1,
    dy = Math.floor(random() * 3) - 1;
  function add(x: number, y: number) {
    const a = Math.round(x) + 15 + dx,
      b = Math.round(y) + 9 + dy;
    if (a >= 0 && a < 31 && b >= 0 && b < 19) ids.add(b * 31 + a);
  }
  function trace(d: string, x = 0) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    const length = path.getTotalLength();
    for (let t = 0; t <= length + 0.08; t += 0.08) {
      const p = path.getPointAtLength(t);
      add(x + p.x, p.y - (/^\d{1,3}$/.test(label) ? 6 : 0));
    }
  }
  if (!custom && label.startsWith('@')) trace(shapes[Number(label.slice(1))]);
  else if (/^\d{1,3}$/.test(label)) {
    Array.from(label).forEach((ch, i) =>
      trace(digits[+ch], (i - (label.length - 1) / 2) * 10 - 4),
    );
    return Array.from(ids);
  } else {
    const c = document.createElement('canvas');
    c.width = 29;
    c.height = 17;
    const ctx = c.getContext('2d')!;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font =
      'bold ' +
      Math.min(
        15,
        Math.floor(
          (28 / [...label].length) * (/^[a-z]+$/i.test(label) ? 1.5 : 1),
        ),
      ) +
      'px sans-serif';
    ctx.fillText(label, 14.5, 8.5, 28);
    const pixels = ctx.getImageData(0, 0, 29, 17).data;
    for (let x = 0; x < 29; x++)
      for (let j = 0; j < 17; j++) {
        const y = x % 2 ? 16 - j : j;
        if (pixels[(y * 29 + x) * 4 + 3] > 85) add(x - 14, y - 8);
      }
  }
  return [...ids];
}

let audio: AudioContext | undefined,
  audible = false;
$('sound').onclick = () => {
  audio ??= new AudioContext();
  void audio.resume();
  audible = !audible;
  $('sound').textContent = audible ? '聲音 開' : '聲音 關';
};
const raised = new Set<number>(),
  heights = points.map(() => 0),
  matrix = new T.Matrix4();
function toggle(i: number, up: boolean) {
  if (raised.has(i) === up) return;
  if (up) raised.add(i);
  else raised.delete(i);
  if (audio && audible) {
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime;
    osc.type = 'triangle';
    osc.frequency.value = (up ? 1800 : 950) + random() * 300;
    osc.frequency.exponentialRampToValueAtTime(450, t + 0.03);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(t + 0.06);
  }
}
let queue: number[] = [],
  up = true,
  paused = false,
  manual = false,
  custom = '',
  bag: string[] = [],
  wait = 0;
let start = new T.Vector3(),
  duration = 0,
  elapsed = 0,
  tilt = 0.8;
function nextLabel() {
  if (!bag.length) {
    bag = [
      ...shapes.map((_, i) => '@' + i),
      'HI',
      'LOVE',
      '星',
      '福',
      'GO',
      '好運',
      ...Array.from({ length: 10 }, () =>
        String(Math.floor(random() * 990) + 10),
      ),
    ];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  return bag.pop()!;
}
function begin(label = custom || nextLabel()) {
  raised.clear();
  up = true;
  queue = pattern(label);
  if (!queue.length) queue = pattern('73');
  tilt = 0.72 + random() * 0.27;
  duration = wait = 0;
}
function advance(dt: number) {
  if (wait > 0) {
    wait -= dt;
    return;
  }
  if (!queue.length) {
    if (up) {
      up = false;
      queue = [...raised].reverse();
    } else begin();
  }
  const target = points[queue[0]];
  if (!duration) {
    start.copy(pen.position);
    elapsed = 0;
    duration =
      (0.056 + 0.028 * random()) * Math.sqrt(1 + start.distanceTo(target));
  }
  elapsed += dt;
  const f = Math.min(1, elapsed / duration);
  pen.position.lerpVectors(start, target, f);
  pen.position.z =
    0.83 + Math.sin(f * Math.PI) * Math.min(3, start.distanceTo(target) * 0.15);
  pen.rotation.set(
    -0.36,
    tilt + 0.045 * Math.sin(target.x * 0.25 + f * 0.1),
    0,
  );
  if (f === 1) {
    toggle(queue.shift()!, up);
    duration = 0;
    if (!queue.length) wait = up ? 2.2 : 0.45;
  }
}
function mode(hand: boolean, pause = false) {
  manual = hand;
  paused = pause;
  pen.visible = !hand;
  $('draw').classList.toggle('active', hand);
  $('play').textContent = hand ? '▶ 自動' : pause ? '▶ 繼續' : 'Ⅱ 暫停';
}
$('play').onclick = () => {
  if (manual) {
    begin();
    mode(false);
  } else mode(false, !paused);
};
$('next').onclick = () => {
  custom = '';
  input.value = '';
  begin();
  mode(false);
};
$('write').onclick = () => {
  custom = input.value.trim();
  begin();
  mode(false);
};
input.onkeydown = (e) => {
  if (e.key === 'Enter' && !e.isComposing) $('write').click();
};
$('draw').onclick = () => mode(true);
$('clear').onclick = () => {
  mode(true);
  raised.clear();
};
const hide = () => document.body.classList.toggle('clean');
$('hide').onclick = hide;
if (new URLSearchParams(location.search).get('clean') === '1') hide();
onkeydown = (e) => {
  if (e.target !== input && e.key.toLowerCase() === 'h') hide();
};
let paint = true,
  last: T.Vector3 | undefined;
function drag(e: PointerEvent) {
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  const ray = new T.Raycaster();
  ray.setFromCamera(
    new T.Vector2(
      (2 * e.clientX) / innerWidth - 1,
      1 - (2 * e.clientY) / innerHeight,
    ),
    camera,
  );
  const p = ray.ray.intersectPlane(
    new T.Plane(new T.Vector3(0, 0, 1)),
    new T.Vector3(),
  );
  if (!p) return;
  const from = last || p,
    n = Math.ceil(from.distanceTo(p) * 2) || 1;
  for (let j = 1; j <= n; j++) {
    const v = from.clone().lerp(p, j / n),
      x = Math.round(v.x),
      y = Math.round(v.y);
    if (Math.abs(x) > 15 || Math.abs(y) > 9) continue;
    const i = (9 - y) * 31 + x + 15;
    if (!last) paint = !raised.has(i);
    toggle(i, paint);
  }
  last = p;
}
canvas.onpointerdown = (e) => {
  if (document.body.classList.contains('clean')) {
    hide();
    return;
  }
  if (manual) {
    last = undefined;
    canvas.setPointerCapture(e.pointerId);
    drag(e);
  }
};
canvas.onpointermove = drag;
begin('73');
const clock = new T.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.1, clock.getDelta());
  if (!manual && !paused) advance(dt * parseFloat(speed.value));
  points.forEach(({ x, y }, i) => {
    const goal = raised.has(i) ? 1 : 0;
    if (heights[i] === goal) return;
    heights[i] +=
      Math.sign(goal - heights[i]) *
      Math.min(Math.abs(goal - heights[i]), dt * 12);
    const h = heights[i];
    beads.setMatrixAt(
      i,
      matrix.makeTranslation(
        x,
        y,
        -0.5 + 0.89 * h + 0.15 * Math.sin(Math.PI * h),
      ),
    );
    beads.instanceMatrix.needsUpdate = true;
  });
  renderer.render(scene, camera);
});
