import { recipes, createProp, categories, response, type Kind } from './props';
import { stroke } from './motion';
import { enable, hum, impact } from './sound';
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { parse, sample } from './import';

const ui = (q: string) => document.querySelector<HTMLElement>(q)!;
const panel = ui('article'),
  status = ui('#status'),
  go = ui('#go') as HTMLButtonElement,
  menu = ui('#sample') as HTMLSelectElement;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.05, 80);
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
panel.prepend(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.minDistance = 4;
controls.maxDistance = 40;
const room = new RoomEnvironment();
scene.environment = new T.PMREMGenerator(renderer).fromScene(room).texture;
room.dispose();
const light = new T.DirectionalLight(0xfff6e2, 2.4);
light.position.set(-4, 7, 3);
light.intensity = 1.55;
scene.environmentIntensity = 0.73;
scene.add(light);
const rim = new T.DirectionalLight(0x77caff, 4);
rim.position.set(3, 2, -4);
scene.add(rim);
function metal(color: number, metalness = 0.8) {
  return new T.MeshStandardMaterial({ color, metalness, roughness: 0.31 });
}
const steel = metal(0xb8c3ce),
  iron = metal(0x38414c),
  dark = metal(0x151a20),
  yellow = metal(0xffb606, 0.35),
  paint = metal(0xff4814, 0.45);
paint.side = T.DoubleSide;
function mesh(
  parent: T.Object3D,
  g: T.BufferGeometry,
  m: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const o = new T.Mesh(g, m);
  parent.add(o);
  o.position.set(x, y, z);
  return o;
}
const cylinder = (r: number, h: number, n = 64) =>
  new T.CylinderGeometry(r, r, h, n);
const box = (x: number, y: number, z: number) =>
  new RoundedBoxGeometry(x, y, z, 2, 0.045);
const press = new T.Group(),
  head = new T.Group(),
  mill = new T.Group();
scene.add(press, mill);
press.add(head);
mesh(press, box(5, 0.42, 3.9), iron, 0, -0.53);
mesh(press, cylinder(1.85, 0.32), steel, 0, -0.16);
mesh(press, cylinder(1.86, 0.05), dark, 0, -0.24);
for (const x of [-2, 2]) {
  mesh(press, cylinder(0.145, 5.2), steel, x, 2.12, -0.84);
  for (const y of [0, 4.2])
    mesh(press, cylinder(0.25, 0.65), iron, x, y, -0.84);
  for (const z of [-1.5, 1.5])
    mesh(press, cylinder(0.135, 0.09, 6), steel, x, -0.29, z);
}
mesh(press, box(4.9, 0.66, 2.7), yellow, 0, 4.55, -0.36);
mesh(press, cylinder(0.97, 1.12), iron, 0, 4.45);
const rod = mesh(head, cylinder(0.68, 1), steel, 0, 1);
mesh(head, cylinder(1.54, 0.54), steel, 0, 0.27);
mesh(head, cylinder(1.29, 0.17), iron, 0, 0.59);
const stripes = document.createElement('canvas');
stripes.width = 1024;
stripes.height = 64;
const ctx = stripes.getContext('2d')!;
ctx.fillStyle = '#ffbf00';
ctx.fillRect(0, 0, 1024, 64);
ctx.fillStyle = '#101217';
ctx.transform(1, 0, -0.52, 1, 0, 0);
for (let i = 0; i <= 16; i++) ctx.fillRect(i * 64, 0, 32, 64);
const map = new T.CanvasTexture(stripes);
map.colorSpace = T.SRGBColorSpace;
mesh(head, cylinder(1.55, 0.33), new T.MeshStandardMaterial({ map }), 0, 0.3);
const rollers = [-1, 1].map((sign) => {
  const rotor = new T.Group();
  mill.add(rotor);
  rotor.position.set(0, -0.83, sign * 0.86);
  mesh(rotor, cylinder(0.52, 4.3), iron).rotation.z = Math.PI / 2;
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 0.4 + sign * 0.1;
    mesh(rotor, cylinder(0.77, 0.18, 12), steel, x).rotation.z = Math.PI / 2;
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3 + i * 0.26;
      mesh(
        rotor,
        box(0.18, 0.29, 0.26),
        steel,
        x,
        0.81 * Math.cos(a),
        0.81 * Math.sin(a),
      ).rotation.x = a + 0.32 * sign;
    }
  }
  return rotor;
});
for (const sign of [-1, 1]) {
  mesh(mill, box(0.45, 1.7, 4.7), yellow, sign * 2.35, -0.85);
  mesh(mill, box(4.3, 1.45, 0.38), iron, 0, -1, sign * 2.12);
  mesh(mill, box(4.3, 0.09, 0.4), yellow, 0, -0.26, sign * 2.12);
  for (const z of [-0.86, 0.86])
    mesh(mill, cylinder(0.43, 0.22, 8), dark, sign * 2.6, -0.83, z).rotation.z =
      Math.PI / 2;
}
const grid = new T.GridHelper(40, 50, 0x313841, 0x252e38);
scene.add(grid);

let focus = false;
ui('#focus').onclick = () => {
  focus = !focus;
  ui('#focus').classList.toggle('active', focus);
  view();
};
function view() {
  const w = panel.clientWidth,
    h = Math.max(panel.clientHeight, 1);
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  controls.target.set(0, mill.visible ? 0.15 : 1.82, 0);
  camera.position
    .set(3, mill.visible ? 7 : 3.5, 10)
    .multiplyScalar(Math.max(1.12, 1.08 / camera.aspect));

  if (focus) {
    controls.target.y = mill.visible ? 0.2 : 1.1;
    camera.position
      .set(1.25, mill.visible ? 5 : 1.94, 6.2)
      .multiplyScalar(Math.max(1, 0.72 / camera.aspect));
  }
  controls.update();
}
new ResizeObserver(view).observe(panel);

const skin = metal(0xffffff, 0.06);
skin.side = T.DoubleSide;
const model = mesh(scene, new T.BufferGeometry(), skin);

const juice = metal(0xff3322, 0.05);
juice.roughness = 0.14;
const splash = new T.Group();
press.add(splash);
for (let i = 0; i < 32; i++) {
  const angle = i * 2.4;
  const drop = mesh(
    splash,
    new T.SphereGeometry(1, 12, 8),
    juice,
    Math.cos(angle),
    0.018,
    Math.sin(angle),
  );
  drop.scale.set(0.18 + 0.48 * Math.sin(i * 4) ** 2, 0.016, 0.15);
  drop.rotation.y = -angle;
}
const shards = new T.DodecahedronGeometry(0.14);
const debris = new T.InstancedMesh(shards, metal(0xffffff, 0.18), 2200);
let kind: Kind = 'soft',
  original: Float32Array = new Float32Array(),
  seed = 0,
  round = 0,
  peak = 0,
  loadRatio = 0,
  shake = 0,
  muted = false,
  previousCompression = 0;
const loop = ui('#loop') as HTMLSelectElement;
const meter = document.querySelector('progress')!;
function pressure(value: number) {
  loadRatio = value;
  const pct = Math.round(value * 100);
  peak = Math.max(pct, peak);
  meter.value = pct;
  ui('output').textContent = pct + '%';
  ui('#round').textContent = '第 ' + (round || 1) + ' 輪 · 峰值 ' + peak + '%';
}
function deform(amount: number) {
  const pos = model.geometry.attributes.position;
  const expand = response[kind][3];
  for (let i = 0; i < pos.count; i++) {
    const x = original[i * 3],
      y = original[i * 3 + 1],
      z = original[i * 3 + 2];
    const t = y / height + 0.5;
    const wave = Math.sin(t * Math.PI);
    const fold =
      kind === 'fold' ? Math.sin(t * 28 + seed * 5 + x + z) * 0.13 : 0;
    const bulge = 1 + amount * (expand * wave + fold);
    pos.setXYZ(
      i,
      x * bulge + amount * wave * (seed - 0.5) * 0.26,
      y * (1 - amount),
      z * bulge,
    );
  }
  pos.needsUpdate = true;
  model.geometry.computeVertexNormals();
  model.position.y = (height * (1 - amount)) / 2;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
light.castShadow = true;
light.shadow.mapSize.set(1024, 1024);
light.shadow.normalBias = 0.018;
press.traverse((o) => {
  if (o instanceof T.Mesh) o.receiveShadow = true;
});
model.castShadow = debris.castShadow = true;
model.receiveShadow = true;
const mat = new T.ShadowMaterial({ opacity: 0.46 });
mesh(
  scene,
  new T.PlaneGeometry(30, 30).rotateX(-Math.PI / 2),
  mat,
  0,
  -0.75,
).receiveShadow = true;

debris.frustumCulled = false;
scene.add(debris);
let world: R.World,
  points: T.Vector3[] = [],
  height = 0,
  time = 0,
  running = false,
  done = false,
  broken = 0;
let pieces: (R.RigidBody | undefined)[] = [],
  shafts: R.RigidBody[] = [],
  piston: R.RigidBody;
function reset() {
  seed = Math.random();
  peak = previousCompression = shake = 0;
  pressure(0);
  model.position.x = (seed - 0.5) * 0.14;
  model.rotation.y = (Math.random() - 0.5) * 0.34;
  deform(0);
  splash.visible = false;
  splash.rotation.y = seed * 6;
  world?.free();
  world = new R.World({ x: 0, y: -14, z: 0 });
  time = broken = 0;
  running = done = false;
  pieces = [];
  shafts = [];
  model.visible = true;
  model.scale.setScalar(1);
  model.position.y = height / 2 + (mill.visible ? 1 : 0);
  debris.count = 0;
  head.position.y = 3.35;
  grid.position.y = mill.visible ? -3 : -0.76;
  if (press.visible) {
    world.createCollider(
      R.ColliderDesc.cylinder(0.16, 1.85).setTranslation(0, -0.16, 0),
    );
    piston = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 3.62, 0),
    );
    world.createCollider(R.ColliderDesc.cylinder(0.27, 1.54), piston);
  } else {
    for (const sign of [-1, 1]) {
      world.createCollider(
        R.ColliderDesc.cuboid(0.225, 0.85, 2.35).setTranslation(
          sign * 2.35,
          -0.85,
          0,
        ),
      );
      world.createCollider(
        R.ColliderDesc.cuboid(2.15, 0.725, 0.19).setTranslation(
          0,
          -1,
          sign * 2.12,
        ),
      );
    }
    for (const rotor of rollers) {
      rotor.rotation.x = 0;
      const b = world.createRigidBody(
        R.RigidBodyDesc.kinematicPositionBased().setTranslation(
          0,
          -0.83,
          rotor.position.z,
        ),
      );
      shafts.push(b);
      for (const o of rotor.children) {
        const { x, y, z } = o.position;
        const desc =
          y || z
            ? R.ColliderDesc.cuboid(0.09, 0.145, 0.13)
            : R.ColliderDesc.cylinder(x ? 0.09 : 2.15, x ? 0.77 : 0.52);
        world.createCollider(
          desc.setTranslation(x, y, z).setRotation(o.quaternion),
          b,
        );
      }
    }
    world.createCollider(
      R.ColliderDesc.cuboid(6, 0.1, 6).setTranslation(0, -3.1, 0),
    );
  }
  go.disabled = false;
  go.textContent = press.visible ? '▶ 開始下壓' : '▶ 開始絞碎';
  status.textContent = '● 待機中';
}
function load(
  g: T.BufferGeometry,
  name: string,
  color: number,
  material: Kind = 'hard',
) {
  const data = sample(g);
  height = data.height;
  points = data.points;
  model.geometry.dispose();
  model.geometry = g;
  original = new Float32Array(g.attributes.position.array);
  kind = material;
  skin.vertexColors = !!g.attributes.color;
  skin.color.setHex(skin.vertexColors ? 0xffffff : color);
  skin.metalness = kind === 'fold' || kind === 'hard' ? 0.32 : 0.04;
  skin.roughness = kind === 'brittle' ? 0.14 : 0.36;
  skin.needsUpdate = true;

  paint.color.setHex(color);
  ui('#fileName').textContent = name;
  reset();
}
const matrix = new T.Object3D();
function step() {
  time += 1 / 60;

  let center = height / 2;
  const state = stroke(time, height, kind, seed);
  if (press.visible) {
    head.position.y = state.gap;
    piston.setNextKinematicTranslation({ x: 0, y: state.gap + 0.27, z: 0 });
    pressure(state.load);
    if (model.visible && state.compression !== previousCompression) {
      if (!muted && previousCompression === 0) impact(310, 0.28, 1.5);
      if (
        !muted &&
        kind === 'fold' &&
        Math.floor(previousCompression * 13) !==
          Math.floor(state.compression * 13)
      )
        impact(1300, 0.13, 0.5);
      deform(state.compression);
      previousCompression = state.compression;
    }
    center = model.position.y;
    status.textContent = state.release
      ? '回程中'
      : state.broken
        ? '破裂 · ' + points.length + ' 塊'
        : state.compression
          ? '加壓中'
          : '下降中';
  } else {
    pressure(0.32 + 0.18 * Math.sin(time * 14));
    center += 1 - time * 1.12;
    model.position.y = center;
    rollers.forEach((r, i) => {
      r.rotation.x = Math.sign(r.position.z) * -time * 3.8;
      shafts[i].setNextKinematicRotation(r.quaternion);
    });
  }
  if (press.visible ? state.broken : center - height / 2 < 0.18) {
    if (model.visible) {
      if (kind === 'juicy' && press.visible) {
        splash.visible = true;
        juice.color.copy(paint.color);
        splash.scale.set(0.3, 1, 0.3);
      }
      shake = 0.055;
      if (!muted)
        impact(
          kind === 'brittle' ? 6200 : kind === 'juicy' ? 850 : 2500,
          0.5,
          1.45,
        );
      const color = new T.Color();
      for (let i = 0; i < points.length; i++) {
        color.setHex(
          kind === 'juicy' && Math.random() < 0.18
            ? 0x6ca12d
            : paint.color.getHex(),
        );
        debris.setColorAt(i, color.multiplyScalar(0.58 + Math.random() * 0.6));
      }
      debris.instanceColor!.needsUpdate = true;
    }
    model.visible = false;
    debris.count = points.length;
    points.forEach((p, i) => {
      let b = pieces[i];
      const y = center + p.y * (press.visible ? 1 - state.compression : 1);
      if (!b && (press.visible || y < 0.2)) {
        const v = press.visible
          ? (kind === 'juicy' ? 6 : 3) + Math.random() * 2
          : 1;
        b = world.createRigidBody(
          R.RigidBodyDesc.dynamic()
            .setTranslation(p.x + model.position.x, Math.max(0.1, y), p.z)
            .setAngvel({
              x: Math.random() * 9,
              y: Math.random() * 5,
              z: Math.random() * 8,
            })
            .setLinvel(
              p.x * v + Math.random() - 0.5,
              press.visible ? Math.random() * 2 : -2,
              press.visible ? p.z * v + Math.random() - 0.5 : -p.z * 2,
            ),
        );
        world.createCollider(
          R.ColliderDesc.cuboid(0.106, 0.106, 0.106).setFriction(0.48),
          b,
        );
        pieces[i] = b;
        broken++;
      }
    });
    if (mill.visible)
      status.textContent = '碎片  ' + broken + ' / ' + points.length;
  }
  world.step();
  if (!model.visible) {
    points.forEach((p, i) => {
      const b = pieces[i];
      if (b) {
        matrix.position.copy(b.translation());
        matrix.quaternion.copy(b.rotation());
      } else {
        matrix.position.copy(p);
        matrix.position.y += center;
        matrix.quaternion.identity();
      }

      const size = 0.74 + ((i * 17) % 13) / 30;
      matrix.scale.set(
        size,
        kind === 'brittle' ? 0.52 : kind === 'juicy' ? 0.76 : size,
        1,
      );
      matrix.updateMatrix();
      debris.setMatrixAt(i, matrix.matrix);
    });
    debris.instanceMatrix.needsUpdate = true;
  }

  if (splash.visible)
    splash.scale.x = splash.scale.z = Math.min(1.05, splash.scale.x + 0.045);
  shake *= 0.82;
  if (press.visible ? state.complete : time > 5.5) {
    pressure(0);
    if (loop.value !== 'off') {
      if (loop.value === 'mix') randomProp();
      else reset();
      begin();
      return;
    }

    done = true;
    running = false;
    go.textContent = '↻ 再來一次';
    status.textContent = broken
      ? '完成 · ' + broken + ' 塊碎片'
      : kind === 'elastic'
        ? '完成 · 回彈'
        : '完成 · 壓扁';
  }
}

function demo() {
  const index = menu.selectedIndex;
  const [name, material, color] = recipes[index];
  load(createProp(index), name, color, material);
}
function randomProp() {
  menu.selectedIndex =
    (menu.selectedIndex +
      1 +
      Math.floor(Math.random() * (recipes.length - 1))) %
    recipes.length;
  demo();
}
function begin() {
  round++;
  pressure(0);
  running = true;
  go.textContent = 'Ⅱ 暫停';
}
async function start() {
  await R.init();
  mill.visible = false;
  view();

  categories.forEach((name, i) => {
    const group = document.createElement('optgroup');
    group.label = name;
    recipes
      .slice(i * 10, i * 10 + 10)
      .forEach(([name], j) =>
        group.append(new Option(name, String(i * 10 + j))),
      );
    menu.append(group);
  });
  const custom = new Option('自訂模型', 'custom');
  custom.disabled = true;
  menu.append(custom);
  menu.value = '10';
  demo();
  ui('#random').onclick = () => {
    request++;
    randomProp();
  };
  ui('#sound').onclick = () => {
    muted = !muted;
    if (!muted) enable();
    ui('#sound').textContent = muted ? '音效 關' : '音效 開';
  };

  let request = 0;
  menu.onchange = () => {
    request++;
    demo();
  };
  async function open(file?: File) {
    if (!file) return;
    const id = ++request;
    running = false;
    status.textContent = '讀取模型中…';
    go.disabled = true;
    try {
      const g = await parse(file);
      if (id !== request) return;
      load(g, file.name, 0xff5115);
      menu.value = 'custom';
    } catch {
      if (id === request) {
        reset();
        status.textContent =
          file.size > 25000000
            ? '檔案超過 25 MB'
            : '無法讀取，請檢查格式或簡化模型';
      }
    }
  }
  const input = document.querySelector('input')!;
  input.onchange = () => {
    open(input.files?.[0]);
    input.value = '';
  };
  window.ondragover = (e) => e.preventDefault();
  window.ondrop = (e) => {
    e.preventDefault();
    open(e.dataTransfer?.files[0]);
  };
  for (const id of ['press', 'mill'])
    ui('#' + id).onclick = () => {
      request++;
      press.visible = id === 'press';
      mill.visible = !press.visible;
      ui('#press').classList.toggle('active', press.visible);
      ui('#mill').classList.toggle('active', mill.visible);
      reset();
      view();
    };
  ui('#reset').onclick = () => {
    request++;
    reset();
    view();
  };
  go.onclick = () => {
    if (!muted) enable();
    if (done) reset();
    if (!time && !running) {
      begin();
      return;
    }
    running = !running;
    go.textContent = running ? 'Ⅱ 暫停' : '▶ 繼續';
    status.textContent = running ? '運轉中' : '已暫停';
  };
  const speed = ui('#speed') as HTMLSelectElement;
  let prev = performance.now(),
    acc = 0;
  renderer.setAnimationLoop((now) => {
    if (running) {
      const slow = shake > 0.001 || loadRatio > response[kind][0] * 0.86;
      const rate =
        speed.value === 'auto' ? (slow ? 0.32 : 1.35) : Number(speed.value);
      acc += Math.min(0.1, (now - prev) / 1000) * rate;
    } else acc = 0;
    prev = now;
    while (acc >= 1 / 60 && running) {
      step();
      acc -= 1 / 60;
    }
    rod.scale.y = 3.62 - head.position.y;
    rod.position.y = 0.48 + rod.scale.y / 2;

    hum(running && !muted, loadRatio);
    const jitter = running
      ? (Math.random() - 0.5) * (shake + loadRatio * 0.007)
      : 0;
    camera.position.y += jitter;
    renderer.render(scene, camera);
    camera.position.y -= jitter;
  });
}
start().catch((e) => {
  console.error(e);
  status.textContent = '初始化失敗，請重新整理';
});
