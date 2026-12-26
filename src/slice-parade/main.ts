import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { menu, foods } from './food';

const renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.OrthographicCamera();
scene.environment = new T.PMREMGenerator(renderer).fromScene(
  new RoomEnvironment(),
).texture;
scene.environmentIntensity = 0.55;
const sun = new T.DirectionalLight(0xffefdf, 1.66);
sun.position.set(4, 9, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
sun.shadow.normalBias = 0.012;
scene.add(sun);
function resize() {
  const aspect = innerWidth / innerHeight,
    h = Math.max(7, 4.6 / aspect);
  Object.assign(camera, {
    left: (-h * aspect) / 2,
    right: (h * aspect) / 2,
    top: h / 2,
    bottom: -h / 2,
  });
  camera.position.set(10, aspect < 1 ? 12 : 8, aspect < 1 ? 2 : 13);
  camera.lookAt(0, 0.6, 0);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}
box(scene, 0xffd49f, 0, -3, 0, 80, 0.2, 80);
for (let i = -10; i <= 10; i++)
  for (const sign of [-1, 1])
    box(
      scene,
      0xe3aa75,
      sign === 1 ? i * 2 : 0,
      -2.895,
      sign === 1 ? 0 : i * 2,
      sign === 1 ? 0.018 : 60,
      0.01,
      sign === 1 ? 60 : 0.018,
      0,
    );
box(scene, 0x0b484a, -8, -0.49, 0, 24, 0.9, 3.3, 0.2);
box(scene, 0x257675, -8, -0.1, 0, 24, 0.2, 2.95);
const seams = Array.from({ length: 24 }, () =>
  box(scene, 0x195958, 0, 0.001, 0, 0.018, 0.005, 2.95, 0),
);
for (const z of [-1.58, 1.58]) {
  box(scene, 0xffb542, -8, -0.12, z, 24, 0.32, 0.19, 0.07, 0.45);
  box(scene, 0xff7537, -8, -0.58, z, 24, 0.32, 0.2, 0.05);
  for (let i = -9; i <= 3; i++)
    box(scene, 0xffcc77, i, -0.58, z * 1.07, 0.09, 0.09, 0.04, 0.04, 0.6);
}
for (let x = -9; x < 4; x += 4) box(scene, 0x124849, x, -1.8, 0, 0.55, 2, 2.6);
const blade = new T.Group();
scene.add(blade);
box(blade, 0xcddce7, 0, 0.52, 0, 0.09, 0.94, 2.8, 0.044, 0.88);
box(blade, 0xf9ffff, 0, 0.065, 0, 0.038, 0.13, 2.77, 0.016, 0.65);
box(blade, 0xffb839, 0, 0.79, -1.49, 0.23, 0.32, 0.26, 0.05, 0.65);
box(blade, 0x932d19, 0, 0.79, -2.37, 0.32, 0.39, 1.56, 0.13);
for (const z of [-1.9, -2.8])
  box(blade, 0xffc262, 0.16, 0.79, z, 0.024, 0.1, 0.1, 0.04, 0.6);
const geo = new T.CylinderGeometry(1, 1, 1, 80);
const rand = Math.random;
function batch(id: number) {
  const count = 8 + Math.floor(rand() * 5),
    r = 0.68 + rand() * 0.22,
    step = 0.31 + rand() * 0.09;
  const pieces = Array.from({ length: count }, () => {
    const mesh = new T.Mesh(geo, foods[id]);
    mesh.scale.set(r, step, r);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return { mesh, drift: rand() - 0.5, spin: rand() - 0.5 };
  });
  return { id, pieces, r, step, start: 0, z: (rand() - 0.5) * 0.28 };
}
const queue: ReturnType<typeof batch>[] = [];
let bag: number[] = [];
function append() {
  const prev = queue.at(-1);
  if (!bag.length) bag = menu.map((_, i) => i);
  let index = Math.floor(rand() * bag.length);
  if (bag[index] === prev?.id) index = (index + 1) % bag.length;
  const b = batch(bag.splice(index, 1)[0]);
  b.start = prev ? prev.start + prev.pieces.length + 3 : 0;
  queue.push(b);
}
function discard(b: ReturnType<typeof batch>) {
  for (const p of b.pieces) scene.remove(p.mesh);
}
let time = 3.4,
  speed = 1,
  paused = false,
  previous = performance.now();
const output = document.querySelector('output')!;
function frame(now: number) {
  if (!paused) time += Math.min(0.1, (now - previous) / 1000) * speed * 3.15;
  previous = now;
  while (queue.length < 7) append();
  while (queue.length > 1 && time > queue[0].start + queue[0].pieces.length + 10) discard(queue.shift()!);
  const phase = time % 1;
  const feed = T.MathUtils.smoothstep(phase, 0.34, 0.78);
  const tick = Math.floor(time) + feed;
  blade.position.y =
    0.01 +
    2.03 *
      Math.min(
        T.MathUtils.smoothstep(phase, 0, 0.35),
        1 - T.MathUtils.smoothstep(phase, 0.74, 1),
      );
  seams.forEach(
    (s, i) => (s.position.x = 4 - i * 0.8 + ((tick * 0.36) % 0.8) - 0.8),
  );
  let edge = Infinity;
  for (const b of queue) {
    const age = time - b.start;
    if (age >= 0 && age < b.pieces.length + 3)
      output.textContent = menu[b.id][0];
    const front = Math.min(edge, (tick - b.start + 1) * b.step);
    edge =
      age >= b.pieces.length
        ? Infinity
        : front - (b.pieces.length + 3) * b.step;
    b.pieces.forEach(({ mesh, spin, drift }, i) => {
      const a = age - i,
        cut = a >= 0;
      const x = cut ? b.step / 2 + a * 0.72 : front - (i + 0.5) * b.step;
      const fall = Math.max(0, x - 4);
      const tilt = cut
        ? (0.32 + spin * 0.22) * T.MathUtils.smoothstep(a, 0, 0.88)
        : 0;
      mesh.rotation.z = -Math.PI / 2 + tilt + fall * 1.8;
      mesh.rotation.x = cut ? spin * a * 0.12 : 0;
      mesh.position.set(
        x,
        b.r * Math.cos(tilt) + (b.step / 2) * Math.sin(tilt) - fall * fall * 2,
        b.z + Math.max(a, 0) * drift * 0.12,
      );
      mesh.visible = x > -16 && fall < 1.4;
    });
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame(previous);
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
  if (queue.at(-1)!.start <= time) append();
  time = queue.find((b) => b.start > time)!.start + 0.45;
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
