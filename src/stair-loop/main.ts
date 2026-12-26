import { createLake } from "./lake";
import {
  climb,
  smooth,
  stunt,
  chooseTrick,
  tricks,
  type Trick,
} from "./motion";
import "./game.css";
import { Summit, rounds, gap } from "./summit";
let challenge: Summit | undefined;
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
const sphere = new T.SphereGeometry(1, 18, 12);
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
const sky = new T.HemisphereLight(0xfffeff, 0xc6dcfa, 1.85);
scene.add(sky);
const sun = new T.DirectionalLight(0xffefd4, 2.15);
sun.position.set(-5, 10, 5);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
const size = innerWidth < 700 ? 1024 : 2048;
sun.shadow.mapSize.set(size, size);
sun.shadow.normalBias = 0.012;
scene.add(sun);
scene.background = new T.Color(0xb6dade);
scene.fog = new T.Fog(0xb6dade, 65, 122);
const floor = mesh(scene, new T.PlaneGeometry(200, 200), 0x90c8d0, 0, -0.85, 0);
floor.rotation.x = -Math.PI / 2;
floor.castShadow = false;
box(teal, 0, -0.51, 0, 11.8, 0.68, 6.4, 0.32);
box(gold, 0, -0.29, 0, 11.74, 0.12, 6.34);
box(white, 0, -0.18, 0, 11.66, 0.26, 6.26, 0.13);
const lamps = new T.MeshStandardMaterial({ color: 0xfff0af });
const lake = createLake(scene, sun, sky, floor.material, lamps);
for (let i = 0; i <= 10; i++) {
  const h = 0.32 * i,
    x = i * 0.8 - 4;
  box(teal, x, h / 2 - 0.1, -1.5, 0.79, h + 0.16, 1.42);
  box(i % 2 ? gold : 0xffd364, x, h - 0.064, -1.5, 0.8, 0.128, 1.48);
  if (i > 0)
    oval(scene, white, x, h - 0.31, -0.785, 0.076, 0.076, 0.034).material =
      lamps;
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
    if (p.y > 0.12) box(teal, p.x, p.y / 2 - 0.09, p.z, 0.18, p.y + 0.08, 0.18);
  }
}
// Use a separate shell so the rim has crisp normals along the top.
const rim = verts.length / 3;
const shellVerts = verts.slice(),
  shellFaces: number[] = [];
for (let i = 0; i < rim; i++) {
  const j = 3 * i;
  shellVerts.push(verts[j], verts[j + 1] - 0.13, verts[j + 2]);
  if (i >= 2) {
    const a = i - 2,
      b = i;
    if (i % 2 === 0) {
      shellFaces.push(a, b, b + rim, a, b + rim, a + rim);
      shellFaces.push(
        a + rim,
        b + rim,
        a + rim + 1,
        b + rim,
        b + rim + 1,
        a + rim + 1,
      );
    } else shellFaces.push(a, a + rim, b, b, a + rim, b + rim);
  }
}
for (const i of [0, rim - 2])
  shellFaces.push(i, i + rim, i + 1, i + 1, i + rim, i + rim + 1);
const shell = new T.BufferGeometry();
shell.setAttribute("position", new T.Float32BufferAttribute(shellVerts, 3));
shell.setIndex(shellFaces);
const flatShell = shell.toNonIndexed();
flatShell.computeVertexNormals();
mesh(scene, flatShell, 0xea8b22, 0, 0, 0).material.side = T.DoubleSide;
const bed = new T.BufferGeometry();
bed.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
bed.setIndex(faces);
bed.computeVertexNormals();
mesh(scene, bed, 0xffcd55, 0, 0, 0).material.side = T.DoubleSide;
for (const side of [-0.51, 0.51]) {
  const rail = new T.CatmullRomCurve3(
    Array.from({ length: 91 }, (_, i) => track(i / 90, side)),
  );
  for (const t of [0, 1]) {
    const p = rail.getPoint(t);
    oval(scene, red, p.x, p.y + 0.058, p.z, 0.098, 0.098, 0.098);
  }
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

const colors = [red, teal, 0x9974ef, gold, 0xed6195, 0x418cef, 0x75be32];
function penguin(i: number) {
  const root = new T.Group(),
    body = new T.Group(),
    c = colors[i % colors.length];

  root.add(body);
  oval(body, navy, 0, 0.42, 0, 0.31, 0.38, 0.29);
  oval(body, white, 0, 0.4, 0.097, 0.278, 0.32, 0.23);
  oval(body, navy, 0, 0.77, 0, 0.335, 0.31, 0.31);
  const wings = [],
    feet = [];
  for (const s of [-1, 1]) {
    oval(body, white, s * 0.109, 0.765, 0.186, 0.174, 0.19, 0.126);
    oval(body, 0x111726, s * 0.128, 0.798, 0.298, 0.039, 0.052, 0.031);
    oval(body, white, s * 0.12, 0.818, 0.323, 0.013, 0.014, 0.01);
    oval(body, 0xff977d, s * 0.202, 0.73, 0.285, 0.05, 0.025, 0.012);
    feet.push(oval(body, gold, s * 0.132, 0.07, 0.093, 0.119, 0.07, 0.195));
    wings.push(oval(body, navy, s * 0.316, 0.454, 0, 0.077, 0.213, 0.105));
  }
  oval(body, gold, 0, 0.71, 0.326, 0.092, 0.048, 0.072);
  oval(body, c, 0, 0.576, 0, 0.316, 0.067, 0.304);
  oval(body, c, 0, 0.986, 0, 0.285, 0.162, 0.274);
  oval(body, c, 0, 0.966, 0, 0.316, 0.06, 0.312);
  oval(body, white, 0, 1.154, 0, 0.092, 0.092, 0.092);
  return {
    id: i,
    queued: undefined as Trick | undefined,
    performing: undefined as Trick | undefined,
    root,
    body,
    feet,
    wings,
    lastTime: 0,
    phase: i * 1.5,
    seed: Math.random() * 6,
  };
}
const birds = Array.from({ length: 15 }, (_, i) => penguin(i));

// All parts use the same unit sphere. Keep articulated transforms off-scene
// and submit just one instanced draw per render pass for the whole flock.
const flock = new T.InstancedMesh(
  sphere,
  new T.MeshStandardMaterial({ roughness: 0.34 }),
  birds.length * birds[0].body.children.length,
);
flock.frustumCulled = false;
flock.castShadow = flock.receiveShadow = true;
scene.add(flock);
let offset = 0;
for (const b of birds) {
  for (const child of b.body.children) {
    const part = child as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
    flock.setColorAt(offset++, part.material.color);
  }
}
function syncFlock() {
  let index = 0;
  for (const bird of birds) {
    if (!bird.root.visible) break;
    bird.root.updateMatrixWorld();
    for (const part of bird.body.children)
      flock.setMatrixAt(index++, part.matrixWorld);
  }
  flock.count = index;
  flock.instanceMatrix.needsUpdate = true;
}
const el = (id: string) => document.getElementById(id) as HTMLInputElement;
let count = 10,
  paused = false,
  laps = 0,
  view = 0;
function layout(n: number) {
  count = T.MathUtils.clamp(n, 1, birds.length);
  birds.forEach((b, i) => {
    b.root.visible = i < count;
    b.performing = undefined;
    b.phase = (birds[0].phase + (i * 20) / count) % 20;
    b.lastTime = b.phase;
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
  if (challenge) return;
  document.body.classList.toggle("clean");
}
el("hide").onclick = hide;
if (new URLSearchParams(location.search).get("clean") === "1") hide();
onkeydown = (e) => {
  if (e.key.toLowerCase() === "h") hide();
};
const lastPoint = new T.Vector2();
let lastTap = -Infinity;
renderer.domElement.ondblclick = () => {
  if (performance.now() - lastTap > 600) hide();
};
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
  if (challenge) {
    const portrait = camera.aspect < 1;
    controls.target.set(portrait ? 2.55 : 0.7, portrait ? 2.85 : 1.72, -0.85);
    camera.position
      .copy(controls.target)
      .add(
        new V(3, 5, 15).multiplyScalar(
          portrait ? Math.max(0.78, 0.58 / camera.aspect) : 1.1,
        ),
      );
    if (innerHeight < 520) controls.target.y -= 0.6;
  }
  controls.maxDistance = Math.max(45, camera.position.length() * 1.4);
  controls.update();
}
onresize = resize;
resize();
el("view").onclick = () => {
  view = (view + 1) % 3;
  resize();
};

let previousCount = count;
const savedCamera = camera.position.clone(),
  savedTarget = controls.target.clone();
let previousView = 0;
let previousPause = false;
let audio: AudioContext | undefined;
let muted = false;
let best = 0;
const recordKey = "stair-loop.best.v1";
try {
  best = Number(localStorage.getItem(recordKey)) || 0;
} catch {}
function ring(hit: boolean) {
  if (!audio || muted) return;
  const ctx = audio;
  for (const ratio of [1, 2.01, 3.02]) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.value = (hit ? 880 : 180) * ratio;
    gain.gain.setValueAtTime(0.07 / ratio, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.56);
  }
}
const bell = new T.Group();
scene.add(bell);
bell.position.set(3.11, 4.74, -1.96);
mesh(bell, new T.CylinderGeometry(0.09, 0.19, 0.26, 24), gold, 0, -0.13, 0);
oval(bell, gold, 0, -0.26, 0, 0.22, 0.055, 0.22);
oval(bell, navy, 0, -0.32, 0, 0.059, 0.065, 0.059);
const halo = mesh(
  scene,
  new T.TorusGeometry(0.49, 0.05, 10, 48),
  white,
  4,
  3.26,
  -1.5,
);
halo.rotation.x = Math.PI / 2;
halo.visible = false;
const confetti = new T.InstancedMesh(
  new T.BoxGeometry(0.09, 0.14, 0.025),
  new T.MeshBasicMaterial(),
  48,
);
const scratch = new T.Object3D();
for (let i = 0; i < 48; i++)
  confetti.setColorAt(i, new T.Color(colors[i % colors.length]));
scene.add(confetti);
confetti.frustumCulled = false;
let burst = 2;
function effects(seconds: number) {
  burst += seconds;
  bell.rotation.z = burst < 1 ? Math.sin(28 * burst) * (1 - burst) * 0.68 : 0;
  confetti.visible = burst < 1;
  if (!confetti.visible) return;
  for (let i = 0; i < 48; i++) {
    const a = i * 2.4,
      k = burst * (1 + (i % 5) * 0.45);
    scratch.position.set(
      4 + k * Math.cos(a),
      4 + burst * (3 + (i % 7) * 0.55 - 7 * burst),
      -1.5 + k * Math.sin(a),
    );
    scratch.rotation.set(a, burst * 10, a + burst * 8);
    scratch.scale.setScalar(Math.min(1, 4 * (1 - burst)));
    scratch.updateMatrix();
    confetti.setMatrixAt(i, scratch.matrix);
  }
  confetti.instanceMatrix.needsUpdate = true;
}
function stats(s: Summit) {
  el("round").textContent =
    "第 " + Math.min(rounds, s.attempts + 1) + " / " + rounds + " 次";
  el("score").textContent = s.score + " 分";
  el("combo").textContent = s.streak + " 連擊";
}
function judge(tap: boolean) {
  const s = challenge;
  if (!s || s.finished) return;
  const result = s.judge(tap);
  if (!result) return;
  if (result.points) burst = 0;
  ring(!!result.points);
  const msg = result.label + (result.points ? " ＋" + result.points : "");
  el("feedback").textContent = msg;
  stats(s);
  if (s.finished) {
    const fresh = s.score > best;
    if (fresh) {
      best = s.score;
      try {
        localStorage.setItem(recordKey, String(best));
      } catch {}
    }
    el("game").classList.add("done");
    el("feedback").textContent =
      msg +
      " ｜ " +
      (fresh ? "新紀錄！" : "最佳 " + best + " 分") +
      " · 完美 " +
      s.perfects +
      " 次";
    el("combo").textContent = "最高 " + s.bestStreak + " 連擊";
    halo.visible = false;
  }
}
function start() {
  if (!challenge) {
    previousCount = count;
    previousView = view;
    savedCamera.copy(camera.position);
    savedTarget.copy(controls.target);
    previousPause = paused;
  }
  if (window.AudioContext && !muted) {
    audio ??= new AudioContext();
    void audio.resume();
  }
  burst = 2;
  challenge = new Summit();
  paused = false;
  birds[0].phase = 0;
  layout(20 / gap);
  view = 0;
  resize();
  document.body.classList.add("playing");
  el("game").classList.remove("done");
  el("feedback").textContent = "企鵝登頂、白線進入金色區時敲鈴！";
  halo.visible = true;
  stats(challenge);
  el("marker").style.left = "0%";
  el("strike").focus({ preventScroll: true });
}
el("start").onclick = el("again").onclick = start;
el("sound").onclick = () => {
  muted = !muted;
  el("sound").textContent = muted ? "音效關" : "音效開";
  if (!muted) ring(true);
};
function leave() {
  if (!challenge) return;
  challenge = undefined;
  halo.visible = false;
  burst = 2;
  paused = previousPause;
  layout(previousCount);
  view = previousView;
  camera.position.copy(savedCamera);
  controls.target.copy(savedTarget);
  controls.update();
  document.body.classList.remove("playing");
}
el("exit").onclick = leave;
el("strike").onclick = () => judge(true);
addEventListener("keydown", (e) => {
  if (!challenge) return;
  if (e.key === "Escape") leave();
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat && !challenge.finished) judge(true);
  }
});

const names = [
  "辣椒",
  "薄荷",
  "芋圓",
  "布丁",
  "蜜桃",
  "海鹽",
  "青豆",
  "番茄",
  "抹茶",
  "葡萄",
  "芒果",
  "莓果",
  "藍莓",
  "奇異果",
  "櫻桃",
];
type Bird = (typeof birds)[number];
let featured: Bird | undefined;
const previousTarget = new V(),
  previousPosition = new V();
const desired = new V(),
  focus = new V();
const forward = new V(1, 0, 0);
function showTrick() {
  if (!featured) return;
  const b = featured;
  el("name").textContent = names[b.id];
  el("action").textContent =
    b.queued !== undefined
      ? "已預約 " + tricks[b.queued]
      : b.performing !== undefined
        ? "表演中 " + tricks[b.performing]
        : "選擇滑道特技";
}
function follow(b?: Bird) {
  if (!featured && b) {
    if (paused) el("pause").click();
    previousTarget.copy(controls.target);
    previousPosition.copy(camera.position);
  }
  if (featured && !b) {
    camera.position.copy(previousPosition);
    controls.target.copy(previousTarget);
    controls.update();
  }
  featured = b;
  controls.enabled = !b;
  document.body.classList.toggle("following", !!b);
  showTrick();
}
function film(b: Bird, seconds: number) {
  const tall = camera.aspect < 0.8;
  focus.copy(b.root.position);
  focus.y += 0.54;
  desired
    .set(
      3.4 -
        7.4 * smooth((b.phase - 9.25) / 3.25) * smooth((20 - b.phase) / 2.5),
      2.5,
      5.5,
    )
    .multiplyScalar(tall ? 1.36 : 1)
    .add(focus);
  const alpha = 1 - Math.exp(-seconds * 8);
  camera.position.lerp(desired, alpha);
  controls.target.lerp(focus, alpha);
  camera.lookAt(controls.target);
}
el("follow").onclick = () => follow(birds[0]);
el("next").onclick = () => follow(birds[((featured?.id ?? 0) + 1) % count]);
el("back").onclick = () => follow();
tricks.forEach((name, i) => {
  const button = el("trick" + i);
  button.textContent = name;
  button.onclick = () => {
    if (!featured) return;
    featured.queued = i as Trick;
    showTrick();
  };
});
const pointer = new T.Vector2();
const raycaster = new T.Raycaster();
const canvas = renderer.domElement;
let startPoint: T.Vector2 | undefined;
canvas.addEventListener("pointerdown", (e) => {
  startPoint = e.isPrimary ? new T.Vector2(e.clientX, e.clientY) : undefined;
});
canvas.addEventListener("pointerup", (e) => {
  if (!startPoint || challenge) return;
  pointer.set(e.clientX, e.clientY);
  if (pointer.distanceTo(startPoint) > 6) return;
  if (e.pointerType === "touch") {
    const now = performance.now();
    const double = now - lastTap < 350 && pointer.distanceTo(lastPoint) < 32;
    lastPoint.copy(pointer);
    lastTap = now;
    if (double) {
      hide();
      return;
    }
  }
  if (document.body.classList.contains("clean")) return;
  pointer.set(
    (2 * e.clientX) / innerWidth - 1,
    1 - (2 * e.clientY) / innerHeight,
  );
  raycaster.setFromCamera(pointer, camera);
  flock.computeBoundingSphere();
  const hit = raycaster.intersectObject(flock, false)[0];
  if (hit?.instanceId !== undefined)
    follow(birds[Math.floor(hit.instanceId / birds[0].body.children.length)]);
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && featured) follow();
});

const clock = new T.Clock();
renderer.setAnimationLoop(() => {
  const seconds = Math.min(clock.getDelta(), 0.1);
  const s = challenge;
  const dt =
      s && !s.finished
        ? s.advance(seconds)
        : seconds * (paused ? 0 : s ? 1.7 : +el("speed").value / 52),
    r = +el("variation").value / 100;
  for (const b of birds) {
    if (!b.root.visible) continue;
    const old = b.phase;
    b.phase = (old + dt) % 20;
    if (b.phase < old) b.seed = Math.random() * 6;
    const t =
      b.phase +
      0.14 * r * Math.sin(b.seed) * Math.sin((Math.PI * b.phase) / 10);
    if (b.lastTime < 12 && t >= 12 && !s) {
      b.performing = b.queued;
      b.queued = undefined;
      if (b === featured) showTrick();
    }
    if (b.lastTime < 15.6 && t >= 15.6) {
      b.performing = undefined;
      if (b === featured) showTrick();
    }
    b.lastTime = t;
    if (old < 10 && b.phase >= 10)
      el("laps").textContent = String(++laps).padStart(3, "0");

    const { root, body, wings, feet, seed } = b;
    let spread = 0.45;
    let stride = 0;
    body.scale.setScalar(1);
    if (t < 10) {
      const p = climb(t, seed, r);
      root.position.set(p.x, p.y, p.z);
      root.rotation.y = Math.PI / 2 + 0.13 * p.side * p.swing;
      body.scale.set(
        1 + 0.055 * p.squash,
        1 - 0.095 * p.squash,
        1 + 0.055 * p.squash,
      );
      body.rotation.set(
        0.13 * Math.sin(2 * Math.PI * p.flight),
        0,
        0.105 * p.side * p.swing,
      );
      stride = p.swing * p.side;
      spread += p.swing * (0.86 + r * 0.24 * Math.cos(seed + 7 * t));
    } else {
      const a = (t - 10) / 10;
      const envelope = Math.sin(Math.PI * a);
      const u =
        a -
        0.055 * Math.sin(2 * Math.PI * a) +
        r * 0.012 * envelope * Math.sin(seed + 6 * a);
      root.position.copy(
        track(u, r * 0.09 * envelope * Math.sin(seed + 13 * u)),
      );
      const d = path.getTangentAt(u);
      const blend = smooth(Math.min(a, 1 - a) * 16);
      d.lerp(forward, 1 - blend).normalize();
      root.rotation.y = Math.atan2(d.x, d.z);
      const ahead = path.getTangentAt(Math.min(1, u + 0.025));
      const bank =
        T.MathUtils.clamp(d.z * ahead.x - d.x * ahead.z, -0.38, 0.38) * blend;
      const trick = b.performing ?? chooseTrick(b.id, seed);
      const power =
        b.performing !== undefined ? 1 : seed < r * 3.5 ? 0.65 + 0.35 * r : 0;
      const pose = stunt(t, trick, power);
      root.position.y += pose.lift;
      body.rotation.set(
        -Math.asin(d.y) + pose.pitch,
        pose.yaw,
        -bank + pose.roll,
      );
      spread += blend * (0.86 + r * 0.18 * Math.cos(seed + 7 * t) + pose.flap);
    }
    for (let j = 0; j < 2; j++) {
      const sign = j ? 1 : -1;
      wings[j].rotation.z = sign * spread;
      feet[j].position.z = 0.093 + 0.09 * sign * stride;
      feet[j].position.y = 0.07 + 0.035 * Math.abs(stride);
      feet[j].rotation.x = -0.24 * stride * sign;
    }
  }
  if (s && !s.finished) {
    judge(false);
    el("marker").style.left =
      T.MathUtils.clamp(50 - s.distance * 50, 0, 100) + "%";
    halo.scale.setScalar(1 + Math.max(0, 1 - Math.abs(s.distance)) * 0.38);
  }
  if (featured) film(featured, seconds);
  syncFlock();
  effects(seconds);
  lake(paused ? 0 : seconds, camera, !!s);
  renderer.render(scene, camera);
});
