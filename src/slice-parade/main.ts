import R from '@dimforge/rapier3d-compat';
import { profile } from './profile';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { menu, foods } from './food';

const lite = new URLSearchParams(location.search).get('lite') === '1';
const renderer = new T.WebGLRenderer({ antialias: !lite });
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.1, 70);
const pmrem = new T.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room).texture;
room.dispose();
pmrem.dispose();
scene.background = new T.Color(0xffcbb6);
scene.fog = new T.FogExp2(0xffdbc9, 0.012);
renderer.toneMapping = T.NeutralToneMapping;
renderer.toneMappingExposure = 0.98;
scene.environmentIntensity = 0.64;
const sun = new T.DirectionalLight(0xffefdf, 2.25);
sun.position.set(2, 9, 4);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(lite ? 768 : 1280);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
sun.shadow.normalBias = 0.012;
scene.add(sun);
function resize() {
  const aspect = innerWidth / innerHeight;
  const narrow = aspect < 1;
  camera.aspect = aspect;
  camera.fov = narrow ? 48 : 33;
  camera.position.set(
    narrow ? 7.6 : 5.4,
    narrow ? 6.6 : 4.6,
    narrow ? -2.35 : -6.5,
  );
  camera.lookAt(0.35, 0.83, 0);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(
    lite
      ? Math.min(devicePixelRatio, 1280 / Math.max(innerWidth, innerHeight))
      : Math.min(devicePixelRatio, 2),
  );
  renderer.setSize(innerWidth, innerHeight);
}
resize();
window.onresize = resize;
function box(
  parent: T.Object3D,
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.04,
  metal = 0,
) {
  const o = new T.Mesh(
    new RoundedBoxGeometry(w, h, d, 2, r),
    new T.MeshStandardMaterial({ color, metalness: metal, roughness: 0.28 }),
  );
  o.position.set(x, y, z);
  o.castShadow = !lite || parent !== scene;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
const floor = box(scene, 0xf7b9a3, 0, -3, 0, 140, 0.2, 140);
floor.material.roughness = 1;
if (lite) floor.visible = false;
floor.castShadow = false;
box(scene, 0x0b484a, -8, -0.49, 0, 24, 0.9, 3.3, 0.2);
box(scene, 0x91d2c7, -8, -0.1, 0, 24, 0.2, 2.95);
const seams = Array.from({ length: 24 }, () =>
  box(scene, 0x73b9b3, 0, 0.001, 0, 0.018, 0.005, 2.95, 0),
);
for (const z of [-1.58, 1.58]) {
  box(scene, 0xffcc87, -8, -0.12, z, 24, 0.32, 0.19, 0.07, 0.45);
  box(scene, 0x225558, -8, -0.58, z, 24, 0.32, 0.2, 0.05);
  for (let i = -9; i <= 3; i++)
    box(scene, 0xffcc77, i, -0.58, z * 1.07, 0.09, 0.09, 0.04, 0.04, 0.6);
}
for (let x = -9; x < 4; x += 4) box(scene, 0x124849, x, -1.8, 0, 0.55, 2, 2.6);
const blade = new T.Group();
scene.add(blade);
blade.scale.z = -1;
const satin = document.createElement('canvas');
satin.width = satin.height = 256;
const ctx = satin.getContext('2d')!;
const sheen = ctx.createLinearGradient(0, 0, 256, 175);
['#7e91ad', '#ffffff', '#a6c0d6', '#d8e4ee', '#ffffff', '#95abc6'].forEach(
  (c, i) => sheen.addColorStop(i / 5, c),
);
ctx.fillStyle = sheen;
ctx.fillRect(0, 0, 256, 256);
const steelMap = new T.CanvasTexture(satin);
steelMap.colorSpace = T.SRGBColorSpace;

const steel = new T.Shape();
steel.moveTo(-1.58, 0.72);
steel.lineTo(1.31, 0.72);
steel.lineTo(1.31, 0.02);
steel.lineTo(-0.51, 0.02);
steel.quadraticCurveTo(-1.25, 0.02, -1.58, 0.72);
const knife = new T.Mesh(
  new T.ExtrudeGeometry(steel, {
    depth: 0.055,
    bevelThickness: 0.012,
    bevelSize: 0.014,
    bevelSegments: 3,
  }),
  new T.MeshStandardMaterial({
    color: 0xffffff,
    map: steelMap,
    metalness: 0.89,
    roughness: 0.21,
  }),
);
const uv = knife.geometry.attributes.uv;
for (let i = 0; i < uv.count; i++)
  uv.setXY(i, (uv.getX(i) + 1.65) / 3, uv.getY(i) / 0.78);
knife.rotation.y = -Math.PI / 2;
knife.position.x = 0.028;
knife.castShadow = true;
blade.add(knife);
box(blade, 0xffffff, 0, 0.051, 0.38, 0.081, 0.065, 1.84, 0.012, 0.56);
box(blade, 0xffbb68, 0, 0.54, 1.42, 0.24, 0.36, 0.24, 0.05, 0.68);
box(blade, 0x37202a, 0, 0.54, 2.29, 0.29, 0.36, 1.58, 0.115);
for (const z of [1.75, 2.32, 2.85])
  box(blade, 0xffca7c, 0.146, 0.54, z, 0.012, 0.083, 0.083, 0.04, 0.65);
const rand = Math.random;
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 64;
const pen = shadowCanvas.getContext('2d')!;
const fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
fade.addColorStop(0, 'rgba(38,20,8,.55)');
fade.addColorStop(1, 'rgba(38,20,8,0)');
pen.fillStyle = fade;
pen.fillRect(0, 0, 64, 64);
const shade = new T.MeshBasicMaterial({
  map: new T.CanvasTexture(shadowCanvas),
  transparent: true,
  depthWrite: false,
});
const plane = new T.PlaneGeometry(1, 1);

let world: R.World;
const specks = Array.from({ length: 48 }, () => {
  const mesh = new T.Mesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ roughness: 0.3 }),
  );
  mesh.visible = false;
  scene.add(mesh);
  return { mesh, v: new T.Vector3(), life: 0 };
});
let cursor = 0;
function batch(id: number) {
  const type = menu[id][3];
  const r =
    (0.73 + rand() * 0.15) *
    (['veg', 'meat', 'sushi'].includes(type) ? 0.78 : 1);
  const round = ['melon', 'citrus', 'kiwi', 'onion', 'dragon'].includes(type);
  const count = (round ? 6 : 8) + Math.floor(rand() * 3);
  const step = round ? (r * 2.55) / count : 0.31 + rand() * 0.09;
  const seed = rand() * 6;
  let height = 0;
  const pieces = Array.from({ length: count }, (_, i) => {
    const geo = profile(type, count, i, seed);
    const mesh = new T.Mesh(geo, foods[id]);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.rotation.z = -Math.PI / 2;
    const contact = new T.Mesh(plane, shade);
    contact.rotation.x = -Math.PI / 2;
    scene.add(mesh, contact);
    const bounds = geo.boundingBox!;
    height = Math.max(height, bounds.max.x * r);
    return {
      mesh,
      contact,
      body: null as R.RigidBody | null,
      half: bounds.max.x * r,
      width: bounds.max.z * r,
    };
  });
  return {
    id,
    type,
    pieces,
    r,
    step,
    height,
    start: 0,
    offset: 0,
    z: (rand() - 0.5) * 0.2,
    rate: 3.55 + rand() * 0.72,
  };
}
type Batch = ReturnType<typeof batch>;
const queue: Batch[] = [];
let bag: number[] = [];
function append() {
  const prev = queue.at(-1);
  if (!bag.length) bag = menu.map((_, i) => i);
  let i = prev ? Math.floor(rand() * bag.length) : 2;
  if (bag[i] === prev?.id) i = (i + 1) % bag.length;
  // Occasionally follow a sponge roll with another dessert.
  if (prev?.type === 'roll' && rand() < 0.5) {
    const dessert = bag.findIndex((id) =>
      ['cake', 'jelly'].includes(menu[id][3]),
    );
    if (dessert >= 0) i = dessert;
  }
  const b = batch(bag.splice(i, 1)[0]);
  b.start = prev ? prev.start + prev.pieces.length + 3 : 0;
  // The last cut of the previous batch leaves four feed beats to the next cut.
  b.offset = prev
    ? prev.offset + (prev.pieces.length - 1) * prev.step + 4 * b.step
    : 0;
  queue.push(b);
}
function release(b: Batch, p: Batch['pieces'][number]) {
  const gel = b.type === 'jelly';
  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(b.step / 2, b.height + 0.012, b.z)
      .setRotation({ x: 0, y: 0, z: -Math.SQRT1_2, w: Math.SQRT1_2 })
      .setLinvel(
        3.65 + rand() * 0.42,
        0.45 + rand() * 0.65,
        (rand() - 0.5) * 0.78,
      )
      .setAngvel({ x: rand() - 0.5, y: rand() - 0.5, z: -1.15 - rand() * 1.4 })
      .setAngularDamping(0.8),
  );
  world.createCollider(
    R.ColliderDesc.cuboid(p.half * 0.97, b.step * 0.49, p.width * 0.82)
      .setRestitution(gel ? 0.48 : 0.09)
      .setFriction(0.24),
    body,
  );
  p.body = body;
  for (let j = 0; j < 6; j++) {
    const d = specks[cursor++ % specks.length];
    d.life = 0.24 + rand() * 0.23;
    d.mesh.visible = true;
    d.mesh.material.color.set(menu[b.id][j === 0 ? 1 : 2]);
    d.mesh.position.set(0.11, b.height * 0.65, b.z + (rand() - 0.5) * b.r * 2);
    d.mesh.scale.setScalar(0.016 + rand() * 0.03);
    d.v.set(rand() * 2, 1 + rand() * 3, (rand() - 0.5) * 6);
  }
}
let time = -0.8,
  speed = 1,
  paused = false,
  previous = performance.now(),
  debt = 0;
const output = document.querySelector('output')!;
function step() {
  const dt = world.timestep;
  const b = queue.find((q) => time < q.start + q.pieces.length + 2)!;
  const before = time;
  time += dt * b.rate * (1 + 0.045 * Math.sin(time * 1.2));

  for (const q of queue) {
    const i = Math.floor(time - q.start);
    if (i >= 0 && i < q.pieces.length && before < q.start + i)
      release(q, q.pieces[i]);
  }
  world.step();
  for (const d of specks)
    if (d.mesh.visible) {
      d.v.y -= 18 * dt;
      d.mesh.position.addScaledVector(d.v, dt);
      d.life -= dt;
      if (d.mesh.position.y < 0 || d.life < 0) d.mesh.visible = false;
    }
  if (time > queue[0].start + queue[0].pieces.length + 12) {
    for (const p of queue.shift()!.pieces) {
      if (p.body) world.removeRigidBody(p.body);
      scene.remove(p.mesh, p.contact);
      p.mesh.geometry.dispose();
    }
    append();
  }
}
function frame(now: number) {
  if (!paused) debt += Math.min(0.1, (now - previous) / 1000) * speed;
  previous = now;
  while (debt >= world.timestep) {
    step();
    debt -= world.timestep;
  }
  const phase = time - Math.floor(time);
  const tick = Math.floor(time) + T.MathUtils.smoothstep(phase, 0.22, 0.79);
  const up = 1.94;
  const active = queue.find((q) => tick < q.start + q.pieces.length - 1)!;
  const travel = active.offset + (tick - active.start) * active.step;
  let y = up;
  for (const b of queue) {
    const age = time - b.start;
    if (age >= -0.3 && age < b.pieces.length - 0.64) {
      if (output.textContent !== menu[b.id][0])
        output.textContent = menu[b.id][0];
      y =
        0.008 +
        up *
          Math.min(
            T.MathUtils.smoothstep(phase, 0, 0.36),
            1 - T.MathUtils.smoothstep(phase, 0.7, 1),
          );
    }
    const front = travel - b.offset + b.step;
    b.pieces.forEach(({ mesh, body, contact }, i) => {
      const a = age - i;
      const elastic = b.type === 'jelly';
      const squash = body
        ? elastic
          ? 0.13 * Math.sin(a * 10) * Math.exp(-a * 1.5)
          : 0
        : -0.07 * T.MathUtils.smoothstep(a, -0.18, 0);
      mesh.scale.set(b.r * (1 + squash), b.step, b.r * (1 - squash * 0.55));
      if (body) {
        mesh.position.copy(body.translation());
        mesh.quaternion.copy(body.rotation());
      } else
        mesh.position.set(
          front - (i + 0.5) * b.step,
          b.height * (1 + squash),
          b.z,
        );
      mesh.visible =
        mesh.position.x > (camera.aspect < 1 ? -14 : -8) &&
        mesh.position.y > -2.6;
      contact.visible =
        (!lite || !!body) &&
        mesh.visible &&
        mesh.position.x < 3.8 &&
        Math.abs(mesh.position.z) < 0.75 &&
        mesh.position.y > 0;
      contact.position.set(mesh.position.x, 0.006, mesh.position.z);
      contact.scale.set(body ? b.r * 1.8 : b.step * 2.6, b.r * 1.72, 1);
      // Hide internal faces until the cut exposes them.
      mesh.geometry.groups[1].count =
        body || i === Math.max(0, Math.floor(age) + 1)
          ? mesh.geometry.groups[2].count
          : 0;
    });
  }
  blade.position.y = y;
  blade.rotation.x = 0.12 * y;
  blade.position.z = -0.085 * y;
  seams.forEach((s, i) => (s.position.x = 3.2 - i * 0.8 + (travel % 0.8)));
  renderer.render(scene, camera);
  if (import.meta.env.DEV && location.search.includes('stats=1')) {
    renderer.domElement.dataset.stats = JSON.stringify({
      ...renderer.info.memory,
      bodies: world.bodies.len(),
      calls: renderer.info.render.calls,
    });
  }
  requestAnimationFrame(frame);
}
R.init().then(() => {
  world = new R.World({ x: 0, y: -18, z: 0 });
  world.timestep = 1 / 90;
  world.createCollider(
    R.ColliderDesc.cuboid(2, 0.12, 1.47)
      .setTranslation(2, -0.12, 0)
      .setFriction(0)
      .setFrictionCombineRule(R.CoefficientCombineRule.Min),
  );

  while (queue.length < 6) append();
  for (let i = 0; i < 93; i++) step();
  previous = performance.now();
  frame(previous);
});
const button = (id: string) =>
  document.querySelector<HTMLButtonElement>('#' + id)!;
button('play').onclick = () => {
  paused = !paused;
  button('play').textContent = paused ? '▶ 繼續' : 'Ⅱ 暫停';
};
button('speed').onclick = () => {
  speed = speed === 2 ? 0.5 : speed + 0.5;
  button('speed').textContent = speed + '×';
};
button('next').onclick = () => {
  const next = queue.find((b) => b.start > time);
  if (next) while (time < next.start + 0.45) step();
};
function clean() {
  document.body.classList.toggle('clean');
}
button('hide').onclick = clean;
renderer.domElement.onclick = () => {
  if (document.body.classList.contains('clean')) clean();
};
window.onkeydown = (e) => {
  if (e.key.toLowerCase() === 'h') clean();
};
if (new URLSearchParams(location.search).get('clean') === '1') clean();
