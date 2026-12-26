import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(32, 1, 0.1, 140);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
document.body.append(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.maxPolarAngle = 1.53;
controls.minDistance = 6;
controls.maxDistance = 45;
const V = T.Vector3;
const white = 0xfff9ec,
  teal = 0x127481,
  red = 0xff5540,
  gold = 0xffaf16,
  navy = 0x163148;
const sphere = new T.SphereGeometry(1, 24, 16);
const paints = new Map<number, T.MeshStandardMaterial>();
function mesh(
  parent: T.Object3D,
  g: T.BufferGeometry,
  c: number,
  x: number,
  y: number,
  z: number,
) {
  if (!paints.has(c))
    paints.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.34 }));
  const m = new T.Mesh(g, paints.get(c));
  m.position.set(x, y, z);
  m.receiveShadow = m.castShadow = true;
  parent.add(m);
  return m;
}
function oval(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  d: number,
) {
  const m = mesh(p, sphere, c, x, y, z);
  m.scale.set(a, b, d);
  return m;
}
function box(
  c: number,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  d: number,
  r = 0.06,
) {
  return mesh(scene, new RoundedBoxGeometry(a, b, d, 3, r), c, x, y, z);
}
scene.add(new T.HemisphereLight(0xfffeff, 0xc6dcfa, 1.85));
const sun = new T.DirectionalLight(0xffefd4, 2.15);
sun.position.set(-5, 10, 5);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.012;
scene.add(sun);
scene.background = new T.Color(0xb6dade);
const floor = mesh(scene, new T.PlaneGeometry(200, 200), 0x90c8d0, 0, -0.85, 0);
floor.rotation.x = -Math.PI / 2;
floor.castShadow = false;
box(teal, 0, -0.51, 0, 11.8, 0.68, 6.4, 0.32);
box(gold, 0, -0.29, 0, 11.74, 0.12, 6.34);
box(white, 0, -0.18, 0, 11.66, 0.26, 6.26, 0.13);
for (let i = 0; i <= 10; i++) {
  const h = 0.32 * i,
    x = i * 0.8 - 4;
  box(teal, x, h / 2 - 0.1, -1.5, 0.79, h + 0.16, 1.42);
  box(i % 2 ? gold : 0xffd364, x, h - 0.064, -1.5, 0.8, 0.128, 1.48);
  oval(scene, white, x, h - 0.31, -0.785, 0.076, 0.076, 0.034);
}
const path = new T.CatmullRomCurve3(
  [
    [4, 3.2, -1.5],
    [4.83, 3.17, -1.32],
    [5.14, 3, -0.54],
    [4.6, 2.6, 0.26],
    [2.4, 1.36, 0.68],
    [1, 1.16, 1.74],
    [-0.6, 0.91, 2.07],
    [-2.6, 0.28, 1.07],
    [-4.32, 0.09, 0.85],
    [-5.1, 0.02, -0.15],
    [-4.89, 0, -1.18],
    [-4, 0, -1.5],
  ].map((a) => new V(...a)),
);
function track(u: number, side: number) {
  const p = path.getPointAt(u),
    d = path.getTangentAt(u);
  return p.addScaledVector(new V(-d.z, 0, d.x).normalize(), side);
}
const verts: number[] = [],
  faces: number[] = [];
for (let i = 0; i <= 180; i++) {
  for (const s of [-0.52, 0.52]) verts.push(...track(i / 180, s).toArray());
  const k = i * 2;
  if (i) faces.push(k - 2, k - 1, k, k, k - 1, k + 1);
  if (i % 12 === 6) {
    const p = track(i / 180, 0);
    box(teal, p.x, p.y / 2 - 0.15, p.z, 0.18, p.y + 0.1, 0.22);
  }
}
const bed = new T.BufferGeometry();
bed.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
bed.setIndex(faces);
bed.computeVertexNormals();
mesh(scene, bed, 0xffcd55, 0, 0, 0).material.side = T.DoubleSide;
for (const side of [-0.51, 0.51]) {
  const rail = new T.CatmullRomCurve3(
    Array.from({ length: 91 }, (_, i) => track(i / 90, side)),
  );
  mesh(
    scene,
    new T.TubeGeometry(rail, 180, 0.098, 12, false),
    red,
    0,
    0.058,
    0,
  );
}
for (const [x, z, h] of [
  [-3.7, 2, 1.7],
  [-3, 2.35, 1],
  [3.6, 2, 2],
  [4.55, 1.76, 1.32],
  [2.7, 2.4, 0.9],
  [-1, -0.2, 1.2],
]) {
  for (let j = 0; j < 3; j++)
    mesh(
      scene,
      new T.ConeGeometry(h * (0.29 - j * 0.045), h * 0.55, 12),
      [teal, 0x18aa97, 0x53d2ae][j],
      x,
      h * (0.26 + j * 0.224),
      z,
    );
  oval(scene, white, x, h * 0.93, z, 0.09, 0.12, 0.09);
}
box(navy, 3.6, 4, -2.13, 0.06, 1.65, 0.06);
box(red, 3.12, 4.52, -2.13, 0.96, 0.52, 0.06);
oval(scene, gold, 3.6, 4.86, -2.13, 0.1, 0.1, 0.1);
oval(scene, white, 3.12, 4.52, -2.09, 0.145, 0.145, 0.02);
const colors = [red, teal, 0x9974ef, gold, 0xed6195, 0x418cef, 0x75be32];
function penguin(i: number) {
  const root = new T.Group(),
    body = new T.Group(),
    c = colors[i % colors.length];
  scene.add(root);
  root.add(body);
  oval(body, navy, 0, 0.42, 0, 0.31, 0.38, 0.29);
  oval(body, white, 0, 0.4, 0.097, 0.278, 0.32, 0.23);
  oval(body, navy, 0, 0.77, 0, 0.335, 0.31, 0.31);
  const wings = [];
  for (const s of [-1, 1]) {
    oval(body, white, s * 0.109, 0.765, 0.186, 0.174, 0.19, 0.126);
    oval(body, 0x111726, s * 0.128, 0.798, 0.298, 0.039, 0.052, 0.031);
    oval(body, white, s * 0.12, 0.818, 0.323, 0.013, 0.014, 0.01);
    oval(body, 0xff977d, s * 0.202, 0.73, 0.285, 0.05, 0.025, 0.012);
    oval(body, gold, s * 0.132, 0.067, 0.093, 0.119, 0.07, 0.195);
    wings.push(oval(body, navy, s * 0.316, 0.454, 0, 0.077, 0.213, 0.105));
  }
  oval(body, gold, 0, 0.71, 0.326, 0.092, 0.048, 0.072);
  oval(body, c, 0, 0.576, 0, 0.316, 0.067, 0.304);
  oval(body, c, 0, 0.986, 0, 0.285, 0.162, 0.274);
  oval(body, c, 0, 0.966, 0, 0.316, 0.06, 0.312);
  oval(body, white, 0, 1.154, 0, 0.092, 0.092, 0.092);
  return { root, body, wings, phase: i * 1.5, seed: Math.random() * 6 };
}
const birds = Array.from({ length: 15 }, (_, i) => penguin(i));
const el = (id: string) => document.getElementById(id) as HTMLInputElement;
let count = 10,
  paused = false,
  laps = 0,
  view = 0;
function layout(n: number) {
  count = T.MathUtils.clamp(n, 1, birds.length);
  birds.forEach((b, i) => {
    b.root.visible = i < count;
    b.phase = (birds[0].phase + (i * 20) / count) % 20;
  });
  el("count").textContent = count + " 隻";
}
layout(count);
el("plus").onclick = () => layout(count + 1);
el("minus").onclick = () => layout(count - 1);
el("pause").onclick = () => {
  paused = !paused;
  el("pause").textContent = paused ? "▶　繼續" : "Ⅱ　暫停";
};
function hide() {
  document.body.classList.toggle("clean");
}
el("hide").onclick = hide;
if (new URLSearchParams(location.search).get("clean") === "1") hide();
onkeydown = (e) => {
  if (e.key.toLowerCase() === "h") hide();
};
renderer.domElement.ondblclick = hide;
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  controls.target.set(0, 1.52, 0);
  camera.position.copy(controls.target).add(
    new V(
      ...[
        [5, 7, 17],
        [0, 16, 9],
        [-10, 5, 13],
      ][view],
    ).multiplyScalar(Math.max(1, 1.34 / camera.aspect)),
  );
  controls.maxDistance = Math.max(45, camera.position.length() * 1.4);
  controls.update();
}
onresize = resize;
resize();
el("view").onclick = () => {
  view = (view + 1) % 3;
  resize();
};
const clock = new T.Clock();
renderer.setAnimationLoop(() => {
  const dt =
      Math.min(clock.getDelta(), 0.1) * (paused ? 0 : +el("speed").value / 52),
    r = +el("variation").value / 100;
  for (const b of birds) {
    if (!b.root.visible) continue;
    const old = b.phase;
    b.phase = (old + dt) % 20;
    if (b.phase < old) b.seed = Math.random() * 6;
    if (old < 10 && b.phase >= 10)
      el("laps").textContent = String(++laps).padStart(3, "0");
    const t =
        b.phase +
        0.14 * r * Math.sin(b.seed) * Math.sin((Math.PI * b.phase) / 10),
      f = t % 1,
      i = Math.floor(t),
      wave = Math.sin(f * Math.PI),
      wobble = Math.sin(t * Math.PI);
    const { root, body, wings, seed } = b;
    if (t < 10) {
      const jump = wave * (0.29 + r * 0.084 * Math.sin(seed + i));
      root.position.set(
        -4 + 0.8 * (i + f * f * (3 - 2 * f)),
        0.32 * t + jump,
        -1.5 + r * 0.079 * wobble * Math.cos(seed + i),
      );
      root.rotation.y = Math.PI / 2 + 0.13 * wobble;
      body.rotation.set(0.17 * Math.sin(2 * Math.PI * f), 0, 0.16 * wobble);
    } else {
      const a = (t - 10) / 10,
        envelope = Math.sin(Math.PI * a);
      const u =
        a -
        0.055 * Math.sin(2 * Math.PI * a) +
        r * 0.012 * envelope * Math.sin(seed + 6 * a);
      root.position.copy(
        track(u, r * 0.09 * envelope * Math.sin(seed + 13 * u)),
      );
      const d = path.getTangentAt(u);
      root.rotation.y = Math.atan2(d.x, d.z);
      body.rotation.set(
        envelope * (0.39 - d.y),
        0,
        envelope * 0.33 * Math.sin(12 * u + seed * r),
      );
    }
    wings.forEach(
      (w, j) =>
        (w.rotation.z =
          (j ? 1 : -1) *
          (0.45 +
            (t < 10 ? wave : 1) * (0.86 + r * 0.24 * Math.cos(seed + 7 * t)))),
    );
  }
  renderer.render(scene, camera);
});
