import {
  routes,
  createPath,
  trackPoint,
  slidePosition,
  stuntWindow,
  waveTiming,
  type Route,
} from "./routes";
import { batchStage, useDetailedGeometry, contactLighting } from "./rendering";
import { createPortraits } from "./portraits";
import { StarHunt, names, hatFor, hats, colors } from "./stars";
import { createLake } from "./lake";
import { createParade } from "./parade";
import {
  climb,
  travelTime,
  smooth,
  stunt,
  chooseTrick,
  tricks,
  type Trick,
} from "./motion";
import "./hud.css";
import "./game.css";
import { Summit, rounds, gap, timingZone, coaching } from "./summit";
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
const lamps = new T.MeshStandardMaterial({ color: 0xfff0af });
const lake = createLake(scene, sun, sky, floor.material, lamps);
const contacts = contactLighting(names.length);
function buildStage(route: Route) {
  const stage = new T.Group();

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
    return mesh(
      stage,
      new RoundedBoxGeometry(a, b, d, r > 0.1 ? 3 : 2, r),
      c,
      x,
      y,
      z,
    );
  }
  box(teal, 0, -0.51, 0, 11.8, 0.68, 6.4, 0.32);
  box(gold, 0, -0.29, 0, 11.74, 0.12, 6.34);
  box(white, 0, -0.18, 0, 11.66, 0.26, 6.26, 0.13);
  for (let i = 0; i <= 10; i++) {
    const h = 0.32 * i,
      x = i * 0.8 - 4;
    box(teal, x, h / 2 - 0.1, -1.5, 0.79, h + 0.16, 1.42);
    box(i % 2 ? gold : 0xffd364, x, h - 0.064, -1.5, 0.8, 0.128, 1.48);
    if (i > 0)
      oval(stage, white, x, h - 0.31, -0.785, 0.076, 0.076, 0.034).material =
        lamps;
  }
  const path = createPath(route);
  const track = (u: number, side: number) => trackPoint(path, u, side);
  const sample = path.getSpacedPoints(250);
  const verts: number[] = [],
    faces: number[] = [];
  for (let i = 0; i <= 180; i++) {
    for (const s of [-0.52, 0.52]) verts.push(...track(i / 180, s).toArray());
    const k = i * 2;
    if (i) faces.push(k - 2, k - 1, k, k, k - 1, k + 1);
    if (i % 12 === 6) {
      const p = track(i / 180, 0);
      if (
        p.y > 0.12 &&
        !sample.some(
          (q) => p.y - q.y > 1 && Math.hypot(p.x - q.x, p.z - q.z) < 0.88,
        )
      )
        box(teal, p.x, p.y / 2 - 0.09, p.z, 0.18, p.y + 0.08, 0.18);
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
  mesh(stage, flatShell, route.edge, 0, 0, 0).material.side = T.DoubleSide;
  const bed = new T.BufferGeometry();
  bed.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  bed.setIndex(faces);
  bed.computeVertexNormals();
  mesh(stage, bed, route.bed, 0, 0, 0).material.side = T.DoubleSide;
  for (const side of [-0.51, 0.51]) {
    const rail = new T.CatmullRomCurve3(
      Array.from({ length: 91 }, (_, i) => track(i / 90, side)),
    );
    for (const t of [0, 1]) {
      const p = rail.getPoint(t);
      oval(stage, route.rail, p.x, p.y + 0.058, p.z, 0.098, 0.098, 0.098);
    }
    mesh(
      stage,
      new T.TubeGeometry(rail, 180, 0.098, 12, false),
      route.rail,
      0,
      0.058,
      0,
    );
  }
  if (route.id === "spiral") {
    box(teal, 3.78, 1.41, 1.16, 0.35, 2.96, 0.35);
    for (let j = 0; j < 5; j++)
      box(white, 3.78, 0.28 + j * 0.54, 1.16, 0.365, 0.18, 0.365);
    oval(stage, gold, 3.78, 3.04, 1.16, 0.29, 0.29, 0.29).material = lamps;
  }
  for (const [x, z, h] of route.trees) {
    for (let j = 0; j < 3; j++)
      mesh(
        stage,
        new T.ConeGeometry(h * (0.29 - j * 0.045), h * 0.55, 12),
        [teal, 0x18aa97, 0x53d2ae][j],
        x,
        h * (0.26 + j * 0.224),
        z,
      );
    oval(stage, white, x, h * 0.93, z, 0.09, 0.12, 0.09);
  }
  box(navy, 3.6, 4, -2.13, 0.06, 1.65, 0.06);
  box(red, 3.12, 4.52, -2.13, 0.96, 0.52, 0.06);
  oval(stage, gold, 3.6, 4.86, -2.13, 0.1, 0.1, 0.1);

  batchStage(stage, lamps, contacts);
  const [launch, landing] = stuntWindow(route);
  return {
    stage,
    path,
    launch,
    landing,
    timing: route.id === "wave" ? waveTiming(path) : undefined,
  };
}
const stages = new Map<Route, ReturnType<typeof buildStage>>();
const routeButton = document.querySelector<HTMLButtonElement>("#route")!;
const routeParam = new URLSearchParams(location.search).get("track");
let routeIndex = Math.max(
  0,
  routes.findIndex((route) => route.id === routeParam),
);
function mountRoute() {
  const route = routes[routeIndex];
  const model = stages.get(route) ?? buildStage(route);
  stages.set(route, model);
  scene.add(model.stage);
  routeButton.querySelector("span")!.textContent = route.name;
  return model;
}
let current = mountRoute();
routeButton.onclick = () => {
  scene.remove(current.stage);
  routeIndex = (routeIndex + 1) % routes.length;
  current = mountRoute();
  for (const b of birds) {
    b.queued ??= b.performing;
    b.performing = undefined;
  }
};
function penguin(i: number) {
  const root = new T.Group(),
    body = new T.Group(),
    c = colors[i % colors.length];

  root.add(body);
  oval(body, navy, 0, 0.42, 0, 0.31, 0.38, 0.29);
  oval(body, white, 0, 0.4, 0.097, 0.278, 0.32, 0.23);
  oval(body, navy, 0, 0.77, 0, 0.335, 0.31, 0.31);
  const eyes = [],
    wings = [],
    feet = [];
  for (const s of [-1, 1]) {
    oval(body, white, s * 0.109, 0.765, 0.186, 0.174, 0.19, 0.126);
    eyes.push(
      oval(body, 0x111726, s * 0.128, 0.798, 0.298, 0.039, 0.052, 0.031),
    );
    eyes.push(oval(body, white, s * 0.12, 0.818, 0.323, 0.013, 0.014, 0.01));
    oval(body, 0xff977d, s * 0.202, 0.73, 0.285, 0.05, 0.025, 0.012);
    feet.push(oval(body, gold, s * 0.132, 0.07, 0.093, 0.119, 0.07, 0.195));
    wings.push(oval(body, navy, s * 0.316, 0.454, 0, 0.077, 0.213, 0.105));
  }
  oval(body, gold, 0, 0.71, 0.326, 0.092, 0.048, 0.072);
  oval(body, c, 0, 0.576, 0, 0.316, 0.067, 0.304);
  oval(body, c, 0, 0.986, 0, 0.285, 0.162, 0.274);
  oval(body, c, 0, 0.966, 0, 0.316, 0.06, 0.312);
  // Every hat uses two instances so picking stays aligned with the flock.
  const trimStart = body.children.length;
  for (const side of [-1, 1]) {
    switch (hatFor(i)) {
      case 0:
        oval(body, white, side * 0.033, 1.158, 0, 0.088, 0.092, 0.09);
        break;
      case 1:
        oval(body, c, side * 0.112, 1.206, 0, 0.067, 0.176, 0.067).rotation.z =
          -side * 0.16;
        break;
      case 2:
        oval(body, c, side * 0.218, 1.11, 0.01, 0.104, 0.109, 0.079);
        break;
      case 3:
        oval(
          body,
          side === 1 ? 0x5ebc37 : 0x9cdc3a,
          side * 0.088,
          1.183,
          0,
          0.063,
          0.136,
          0.052,
        ).rotation.z = -side * 0.93;
        break;
      case 4:
        oval(body, white, side * 0.313, 0.872, 0, 0.065, 0.128, 0.107);
        break;
    }
  }

  return {
    id: i,
    wave: 0,
    eyes,
    trim: body.children.slice(trimStart).map((part) => ({
      part,
      y: part.position.y,
      angle: part.rotation.z,
    })),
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
const parade = createParade(scene, birds.length);

// All parts use the same unit sphere. Keep articulated transforms off-scene
// and submit just one instanced draw per render pass for the whole flock.
const overviewSphere = new T.SphereGeometry(1, 12, 8);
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
  contacts.active.value = count;
  let index = 0;
  for (const bird of birds) {
    if (!bird.root.visible) break;
    bird.root.updateMatrixWorld();
    contacts.centers[bird.id]
      .set(0, 0.035, 0.075)
      .applyMatrix4(bird.body.matrixWorld);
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
  parade.clear();
  count = T.MathUtils.clamp(n, 1, birds.length);
  birds.forEach((b, i) => {
    b.root.visible = i < count;
    b.performing = undefined;
    b.phase = (birds[0].phase + (i * 20) / count) % 20;
    b.lastTime = b.phase;
  });
  el("count").textContent = count + " 隻";
  el("minus").disabled = count === 1;
  el("plus").disabled = count === birds.length;
}
layout(count);
el("plus").onclick = () => layout(count + 1);
el("minus").onclick = () => layout(count - 1);
el("pause").onclick = () => {
  paused = !paused;
  const button = el("pause");
  button.classList.toggle("paused", paused);
  button.title = paused ? "繼續" : "暫停";
  button.setAttribute("aria-label", button.title);
};
function displayTuning() {
  const speed = (Number(el("speed").value) / 100).toFixed(2) + "×";
  const variation = el("variation").value + "%";
  el("speedValue").textContent = speed;
  el("variationValue").textContent = variation;
  el("speed").setAttribute("aria-valuetext", speed);
  el("variation").setAttribute("aria-valuetext", variation);
}
el("speed").oninput = el("variation").oninput = displayTuning;
displayTuning();
let hintTimer: number | undefined;
function hide() {
  if (challenge) return;
  const clean = document.body.classList.toggle("clean");
  const hint = el("restoreHint");
  clearTimeout(hintTimer);
  hint.hidden = !clean;
  if (clean)
    hintTimer = window.setTimeout(() => {
      hint.hidden = true;
    }, 2100);
}
el("hide").onclick = hide;
if (new URLSearchParams(location.search).get("clean") === "1")
  document.body.classList.add("clean");
onkeydown = (e) => {
  if (!book.open && e.key.toLowerCase() === "h") hide();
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
  setTour(false);
  view = (view + 1) % 3;
  resize();
};

let previousCount = count;
const savedCamera = camera.position.clone(),
  savedTarget = controls.target.clone();
let previousView = 0;
let previousPause = false;
let savedAspect = camera.aspect;
const savePositions = () =>
  birds.map(({ phase, seed, lastTime, wave, performing }) => ({
    phase,
    seed,
    lastTime,
    wave,
    performing,
  }));
let previousPositions = savePositions();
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
const bellTarget = el("bellTarget");
const bellCenter = new V();
const tones = { miss: "#ffffff", good: "#34efd3", perfect: "#ffd334" };
function showCue(s: Summit) {
  const zone = timingZone(s.distance);
  const delay = Math.min(1, Math.abs(s.distance) / 1.5);
  bellCenter.copy(bell.position);
  bellCenter.y -= 0.19;
  bellCenter.project(camera);
  bellTarget.hidden =
    bellCenter.z > 1 ||
    Math.abs(bellCenter.x) > 1 ||
    Math.abs(bellCenter.y) > 1;
  bellTarget.style.transform =
    "translate(" +
    ((1 + bellCenter.x) * innerWidth) / 2 +
    "px," +
    ((1 - bellCenter.y) * innerHeight) / 2 +
    "px) translate(-50%,-50%)";
  bellTarget.dataset.cue = zone;
  bellTarget.style.setProperty("--tone", tones[zone]);
  bellTarget.style.setProperty("--radius", String(1 + delay * 0.87));
  bellTarget.style.setProperty("--strength", String(1 - delay));
}
const handoff = document.querySelector<HTMLDialogElement>("#handoff")!;
let opponent: Summit | undefined;
const duel = el("duel");
function stats(s: Summit) {
  if (opponent) {
    const difference = s.score - (opponent.history[s.attempts - 1]?.score ?? 0);
    const lead =
      difference === 0
        ? "平手"
        : (difference > 0 ? "領先 " : "落後 ") + Math.abs(difference) + " 分";
    const winner =
      difference === 0
        ? "平手"
        : difference > 0
          ? "玩家 2 勝出"
          : "玩家 1 勝出";
    duel.textContent = s.finished
      ? "玩家 1　" +
        opponent.score +
        " ： " +
        s.score +
        "　玩家 2　·　" +
        winner
      : "玩家 2　·　目標 " +
        opponent.score +
        " 分　·　" +
        (s.attempts ? "同回合" + lead : "輪到你了");
  }
  el("round").textContent =
    "第 " + Math.min(rounds, s.attempts + 1) + " / " + rounds + " 次";
  el("score").textContent = s.score + " 分";
  el("combo").textContent = s.streak + " 連擊";
}
function renderHistory(s: Summit, player?: string) {
  const grid = el("history");
  if (player) {
    const name = document.createElement("b");
    name.textContent = player;
    grid.append(name);
  }
  s.history.forEach(({ label, symbol, zone, score, offset }, i) => {
    const stamp = document.createElement("span");
    stamp.title = [player, i + 1, label, score]
      .filter((v) => v !== undefined)
      .join(" · ");
    stamp.className = zone;
    stamp.textContent = symbol;
    if (zone === "good") stamp.title += offset! > 0 ? "（偏早）" : "（偏晚）";
    grid.append(stamp);
  });
}
function judge(tap: boolean) {
  const s = challenge;
  if (!s || s.finished) return;
  const result = s.judge(tap);
  if (!result) {
    if (tap && s.attempts === 0)
      el("feedback").textContent = "還沒到！等白線進入金色再敲";
    return;
  }
  const pin = el("lastTap");
  pin.hidden = result.offset === null;
  if (result.offset !== null) pin.style.left = 50 - result.offset * 50 + "%";
  if (result.points) burst = 0;
  ring(!!result.points);
  const msg =
    result.label +
    (result.zone === "good"
      ? result.offset! > 0
        ? " · 偏早"
        : " · 偏晚"
      : "") +
    (result.points ? " ＋" + result.points : "");
  el("feedback").textContent = msg;
  stats(s);
  if (s.finished) {
    el("coach").textContent = (opponent ? "2P · " : "") + coaching(s.history);
    if (opponent) renderHistory(opponent, "1P");
    renderHistory(s, opponent ? "2P" : undefined);
    const fresh = s.score > best;
    if (fresh) {
      best = s.score;
      try {
        localStorage.setItem(recordKey, String(best));
      } catch {}
    }
    el("game").classList.add("done");
    el("pass").hidden = !!opponent;
    el("again").textContent = opponent ? "重新開局" : "再挑戰";
    el("feedback").textContent =
      (fresh ? "新紀錄！" : "最佳 " + best + " 分") +
      " · 完美 " +
      s.perfects +
      " 次";
    el("combo").textContent = "最高 " + s.bestStreak + " 連擊";
    halo.visible = false;
    bellTarget.hidden = true;
  }
}
function start(first?: Summit) {
  el("coach").textContent = "";
  el("lastTap").hidden = true;
  opponent = first;
  duel.textContent = "";
  duel.hidden = !first;
  el("pass").hidden = true;
  if (!challenge) {
    previousPositions = savePositions();
    savedAspect = camera.aspect;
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
  el("history").replaceChildren();
  el("history").classList.toggle("paired", !!first);
  paused = false;
  for (const bird of birds) bird.wave = 0;
  birds[0].phase = 0;
  layout(20 / gap);
  view = 0;
  resize();
  document.body.classList.add("playing");
  el("game").classList.remove("done");
  el("feedback").textContent = "光圈變金色時，點山頂的鈴或按空白鍵！";
  halo.visible = true;
  stats(challenge);
  el("marker").style.left = "0%";
  el("strike").focus({ preventScroll: true });
}
el("start").onclick = el("again").onclick = () => start();
el("pass").onclick = () => {
  if (!challenge?.finished || opponent) return;
  el("targetScore").textContent =
    "玩家 1 得到 " +
    challenge.score +
    " 分，最高 " +
    challenge.bestStreak +
    " 連擊。";
  handoff.showModal();
};
el("playSecond").onclick = () => {
  if (!challenge?.finished || !handoff.open) return;
  handoff.close();
  start(challenge);
};
el("sound").onclick = () => {
  muted = !muted;
  el("sound").textContent = muted ? "音效關" : "音效開";
  if (!muted) ring(true);
};
function leave() {
  if (!challenge) return;
  challenge = undefined;
  opponent = undefined;
  bellTarget.hidden = true;
  halo.visible = false;
  burst = 2;
  paused = previousPause;
  layout(previousCount);
  birds.forEach((b, i) => Object.assign(b, previousPositions[i]));
  view = previousView;
  if (savedAspect !== camera.aspect) resize();
  else {
    camera.position.copy(savedCamera);
    controls.target.copy(savedTarget);
    controls.maxDistance = Math.max(45, camera.position.length() * 1.4);
    controls.update();
  }
  document.body.classList.remove("playing");
}
el("exit").onclick = leave;
for (const target of [el("strike"), bellTarget]) {
  target.onpointerdown = (e) => {
    if (e.isPrimary && e.button === 0) judge(true);
  };
  target.onclick = (e) => {
    if (e.detail === 0) judge(true);
  };
}
addEventListener("keydown", (e) => {
  if (!challenge || handoff.open) return;
  if (e.key === "Escape") leave();
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat && !challenge.finished) judge(true);
  }
});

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
function film(b: Bird, seconds: number, cut = false) {
  const tall = camera.aspect < 0.8;
  focus.copy(b.root.position);
  focus.y += innerHeight < 520 ? 0.16 : 0.54;
  desired.set(
    3.4 - 7.4 * smooth((b.phase - 9.25) / 3.25) * smooth((20 - b.phase) / 2.5),
    2.5,
    5.5,
  );
  if (routes[routeIndex].id === "spiral") {
    const t = b.lastTime;
    const lift = smooth((t - 11.15) / 2.35) * smooth((13.91 - t) / 0.46);
    const side = smooth((t - 11) / 2.5) * smooth((16.6 - t) / 2);
    desired.x =
      3.4 + 2.9 * side - 7.4 * smooth((t - 14.6) / 2) * smooth((20 - t) / 2.5);
    desired.y += 6 * lift - 1.9 * side;
    desired.z -= 6 * side;
    desired.normalize().multiplyScalar(7.2);
  }
  desired.multiplyScalar(tall ? 1.36 : 1).add(focus);
  const alpha = cut
    ? 1
    : 1 - Math.exp(-seconds * (routes[routeIndex].id === "spiral" ? 14 : 8));
  camera.position.lerp(desired, alpha);
  controls.target.lerp(focus, alpha);
  camera.lookAt(controls.target);
}
// Alternate wide shots with close-ups near the summit and the trick ramp.
let tour = false,
  shot = 0,
  elapsed = 0,
  subject: Bird | undefined;
function setTour(enabled: boolean, keepPose = false) {
  if (enabled === tour) return;
  tour = enabled;
  el("tour").setAttribute("aria-pressed", String(tour));
  shot = elapsed = 0;
  subject = undefined;
  if (!enabled && !keepPose) resize();
  if (enabled && paused) el("pause").click();
}
el("tour").onclick = () => setTour(!tour);
setTour(new URLSearchParams(location.search).get("tour") === "1");
window.addEventListener("keydown", (e) => {
  if (
    !e.repeat &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    e.key.toLowerCase() === "c" &&
    !challenge &&
    !featured &&
    !book.open
  )
    setTour(!tour);
});
renderer.domElement.addEventListener(
  "wheel",
  () => {
    if (!challenge && !featured) setTour(false, true);
  },
  { capture: true, passive: true },
);
renderer.domElement.addEventListener(
  "pointermove",
  (e) => {
    if (
      tour &&
      !challenge &&
      !featured &&
      e.buttons &&
      (!startPoint ||
        Math.hypot(e.clientX - startPoint.x, e.clientY - startPoint.y) > 6)
    )
      setTour(false, true);
  },
  true,
);
function direct(seconds: number) {
  elapsed += seconds;
  if (elapsed >= (shot % 2 ? 6 : 10)) {
    shot = (shot + 1) % 4;
    elapsed = 0;
    subject = undefined;
  }
  if (shot % 2) {
    const cut = !subject?.root.visible;
    if (cut) {
      const start = Math.max(
        6,
        (shot === 1 ? 10 : current.launch) -
          (2 * Number(el("speed").value)) / 52,
      );
      subject = birds
        .slice(0, count)
        .reduce((a, b) =>
          Math.abs(a.phase - start) < Math.abs(b.phase - start) ? a : b,
        );
    }
    film(subject!, seconds, cut);
    return;
  }
  const t = elapsed / 10;
  const angle = shot === 0 ? 0.45 - 0.5 * t : -0.52 + 0.46 * t;
  const radius = shot === 0 ? 18 : 16;
  controls.target.set(0, 1.52, 0);
  camera.position
    .set(
      radius * Math.sin(angle),
      shot === 0 ? 7 + 2 * t : 14 - 2 * t,
      radius * Math.cos(angle),
    )
    .multiplyScalar(Math.max(1, 1.34 / camera.aspect))
    .add(controls.target);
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
const portraits = createPortraits(
  renderer,
  birds.map((b) => b.body),
);
const albumKey = "stair-loop.stars.v1";
let saved: unknown;
try {
  saved = JSON.parse(localStorage.getItem(albumKey) ?? "[]");
} catch {}
const hunt = new StarHunt(saved);
let sparkling = hunt.album.size === names.length;
const trailKey = "stair-loop.showTrail";
try {
  if (localStorage.getItem(trailKey) === "off") sparkling = false;
} catch {}
el("invite").onclick = () => {
  layout(birds.length);
  book.close();
};
el("parade").onclick = () => {
  sparkling = !sparkling;
  try {
    localStorage.setItem(trailKey, sparkling ? "on" : "off");
  } catch {}
  parade.clear();
  book.close();
};
el("route").addEventListener("click", parade.clear);
const star = el("star"),
  notice = el("notice");
const book = document.querySelector<HTMLDialogElement>("#book")!;
const starPoint = new V();
const topControls = document.querySelector("aside")!,
  topLeft = document.querySelector("header")!,
  bottomControls = document.querySelector("nav")!;
let feedbackTime = 0;
let message = "";
function updateBadge() {
  el("albumLabel").textContent = hunt.album.size + " / " + names.length;
  el("album").setAttribute(
    "aria-label",
    "幸運星圖鑑，已收集 " + hunt.album.size + " 隻，共 " + names.length + " 隻",
  );
}
updateBadge();
el("album").onclick = () => {
  const roster = el("roster");
  roster.replaceChildren();
  const complete = names.every((_, i) => i >= count || hunt.album.has(i));
  el("invite").hidden = count === names.length;
  el("parade").disabled = hunt.album.size !== names.length;
  if (!el("parade").disabled)
    el("parade").textContent = sparkling ? "關閉星光尾跡" : "開啟星光尾跡";
  el("guide").textContent =
    hunt.album.size === names.length
      ? "全員到齊！十五顆幸運星都收集到了。"
      : complete
        ? "目前隊員已集滿，按「全員出場」讓其他企鵝加入。"
        : "沙盒裡偶爾有星星落在帽子上，點星星或企鵝就能收集。";
  const faces = portraits();
  names.forEach((name, i) => {
    const card = document.createElement("button");
    const hat = document.createElement("span");
    hat.textContent = hats[hatFor(i)];
    card.disabled = i >= count;
    card.classList.toggle("collected", hunt.album.has(i));
    card.append(faces[i], name, hat);
    card.onclick = () => {
      book.close();
      follow(birds[i]);
    };
    roster.append(card);
  });
  book.showModal();
};
function collect(id: number) {
  if (
    challenge ||
    featured ||
    book.open ||
    document.body.classList.contains("clean")
  )
    return false;
  const known = hunt.album.has(id);
  if (!hunt.catch(id)) return false;
  try {
    localStorage.setItem(albumKey, JSON.stringify([...hunt.album]));
  } catch {}
  updateBadge();
  if (!known && hunt.album.size === names.length) {
    sparkling = true;
    burst = 0;
  }
  feedbackTime = 2.5;
  message = known
    ? names[id] + " 向你揮手！"
    : hunt.album.size === names.length
      ? "★ 全員到齊！解鎖星光尾跡"
      : names.every((_, i) => i >= count || hunt.album.has(i))
        ? "★ 本隊集滿！到圖鑑按「全員出場」"
        : "★ 集到" + names[id] + "！ " + hunt.album.size + " / 15";
  birds[id].wave = 2.5;
  star.hidden = true;
  return true;
}
star.onpointerdown = (e) => {
  if (e.isPrimary && e.button === 0) collect(hunt.target);
};
star.onclick = (event) => {
  if (event.detail === 0) collect(hunt.target);
};
// Sample against the most recently displayed positions, even if the next
// frame has moved the star by the time the touch is delivered.
const trail: { x: number; y: number; age: number }[] = [];
function showStar(seconds: number) {
  const active =
    !challenge &&
    !featured &&
    !(tour && subject) &&
    !book.open &&
    !document.body.classList.contains("clean");
  if (!active) {
    trail.length = 0;
    star.hidden = notice.hidden = true;
    return;
  }
  const dt = paused ? 0 : seconds;
  hunt.advance(dt, count);
  feedbackTime -= dt;
  const id = hunt.target;
  star.hidden = id === -1;
  notice.hidden = id === -1 && feedbackTime <= 0;
  const text =
    id === -1
      ? message
      : "★ 點星星收集" + names[id] + "　" + Math.ceil(hunt.remaining) + " 秒";
  if (notice.textContent !== text) notice.textContent = text;
  if (id === -1) {
    trail.length = 0;
    return;
  }
  const b = birds[id];
  starPoint.copy(b.root.position);
  starPoint.y += 1.46;
  starPoint.project(camera);
  const x = T.MathUtils.clamp(
    ((starPoint.x + 1) * innerWidth) / 2,
    23,
    innerWidth - 23,
  );
  const left = topLeft.getBoundingClientRect(),
    right = topControls.getBoundingClientRect();
  const safeTop = Math.max(
    x < left.right + 23 ? left.bottom : 0,
    x > right.left - 23 ? right.bottom : 0,
  );
  const y = T.MathUtils.clamp(
    ((1 - starPoint.y) * innerHeight) / 2,
    safeTop + 36,
    bottomControls.getBoundingClientRect().top - 10,
  );

  for (const sample of trail) sample.age += seconds;
  while (trail.length && trail[0].age > 0.25) trail.shift();
  trail.push({ x, y: y - 13, age: 0 });
  star.style.transform =
    "translate(" + Math.round(x - 23) + "px," + Math.round(y - 36) + "px)";
  star.setAttribute("aria-label", "收集" + names[id] + "的幸運星");
}

const pointer = new T.Vector2();
const raycaster = new T.Raycaster();
const canvas = renderer.domElement;
let startPoint: T.Vector2 | undefined;
let tappedStar = -1;
canvas.addEventListener("pointerdown", (e) => {
  startPoint = e.isPrimary ? new T.Vector2(e.clientX, e.clientY) : undefined;
  tappedStar =
    e.button === 0 &&
    trail.some((p) => Math.hypot(p.x - e.clientX, p.y - e.clientY) < 28)
      ? hunt.target
      : -1;
});
canvas.addEventListener("pointerup", (e) => {
  if (!startPoint || challenge) return;
  pointer.set(e.clientX, e.clientY);
  if (pointer.distanceTo(startPoint) > 6) return;
  if (tappedStar >= 0 && collect(tappedStar)) return;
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
  if (hit?.instanceId !== undefined) {
    const id = Math.floor(hit.instanceId / birds[0].body.children.length);
    if (!collect(id)) follow(birds[id]);
  }
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && featured) follow();
});

// The animation callback still polls the clock while idle, so resuming
// cannot advance by the time spent looking at the album or a paused board.
let dirty = true;
const invalidate = () => {
  dirty = true;
};
controls.addEventListener("change", invalidate);
for (const event of [
  "click",
  "input",
  "keydown",
  "pointerdown",
  "pointerup",
  "resize",
  "visibilitychange",
]) {
  window.addEventListener(event, invalidate, true);
}
book.addEventListener("close", invalidate);
canvas.addEventListener("webglcontextrestored", invalidate);
const clock = new T.Clock();
let cadence = Number(el("variation").value) / 100;
renderer.setAnimationLoop(() => {
  const seconds = Math.min(clock.getDelta(), 0.1);
  if (document.hidden || book.open || handoff.open || (paused && !dirty))
    return;
  dirty = false;
  const s = challenge;
  const { path, launch, landing } = current;
  const dt =
      s && !s.finished
        ? s.advance(seconds)
        : seconds * (paused ? 0 : s ? 1.7 : +el("speed").value / 52),
    r = s ? 0 : +el("variation").value / 100;
  // Limit timing changes even at 0.3x so dragging the slider cannot reverse a hop.
  if (!s && !paused)
    cadence += T.MathUtils.clamp(r - cadence, -seconds * 0.8, seconds * 0.8);
  for (const b of birds) {
    if (!b.root.visible) continue;
    const old = b.phase;
    b.phase = (old + dt) % 20;
    if (b.phase < old) b.seed = Math.random() * 6;
    const t = travelTime(
      b.phase,
      b.seed,
      b.phase < 10 && !s ? cadence : r,
      b.id,
      count,
    );
    if (b.lastTime < launch && t >= launch && !s) {
      b.performing = b.queued;
      b.queued = undefined;
      if (b === featured) showTrick();
    }
    if (b.lastTime < landing && t >= landing) {
      b.performing = undefined;
      if (b === featured) showTrick();
    }
    b.lastTime = t;
    if (old < 10 && b.phase >= 10)
      el("laps").textContent = String(++laps).padStart(3, "0");

    const { root, body, wings, feet, seed } = b;
    let spread = 0.45;
    let stride = 0;
    let flutter = 0;
    let sweep = 0;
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
      flutter = p.flutter;
      sweep = 0.55 * Math.sin(2 * Math.PI * p.flight) - 0.32 * p.squash;
      spread += p.swing * (0.86 + r * 0.24 * Math.cos(seed + 7 * t));
    } else {
      const a = (t - 10) / 10;
      const { u, side } = slidePosition(t, seed, r, current.timing);
      root.position.copy(trackPoint(path, u, side));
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
      const pose = stunt(
        12 + (3.6 * (t - launch)) / (landing - launch),
        trick,
        power,
      );
      root.position.y += pose.lift;
      body.rotation.set(
        -Math.asin(d.y) + pose.pitch,
        pose.yaw,
        -bank + pose.roll,
      );
      spread += blend * (0.86 + r * 0.18 * Math.cos(seed + 7 * t) + pose.flap);
    }
    for (const { part, y, angle } of b.trim) {
      part.position.y = y - 0.038 * flutter;
      part.rotation.z = angle + 0.29 * flutter * Math.sign(part.position.x);
    }
    const blink = Math.min(
      1,
      Math.abs(Math.sin(((t + b.id * 0.39) * Math.PI) / 5)) * 13,
    );
    b.eyes.forEach((eye, j) => {
      eye.scale.y = j % 2 ? 0.014 * blink + 0.0001 : 0.007 + 0.045 * blink;
      eye.position.y = 0.798 + (j % 2 ? 0.02 * blink : 0);
    });
    if (!paused) b.wave = Math.max(0, b.wave - seconds);
    for (let j = 0; j < 2; j++) {
      const sign = j ? 1 : -1;
      wings[j].rotation.x = sweep;
      wings[j].rotation.z =
        sign *
        (b.wave > 0 && j === 1 ? 1.6 + 0.6 * Math.sin(b.wave * 17) : spread);
      // Undo torso compression at the planted feet so the toes don't skid.
      feet[j].scale.set(
        0.119 / body.scale.x,
        0.07 / body.scale.y,
        0.195 / body.scale.z,
      );
      feet[j].position.x = (sign * 0.132) / body.scale.x;
      feet[j].position.z = (0.093 + 0.09 * sign * stride) / body.scale.z;
      feet[j].position.y = (0.07 + 0.035 * Math.abs(stride)) / body.scale.y;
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
  else if (tour && !s) direct(paused ? 0 : seconds);
  const projectedDiameter =
    (0.67 * renderer.domElement.height * camera.projectionMatrix.elements[5]) /
    (2 * Math.max(1, camera.position.distanceTo(controls.target) - 3));
  flock.geometry =
    featured ||
    useDetailedGeometry(projectedDiameter, flock.geometry === sphere)
      ? sphere
      : overviewSphere;
  syncFlock();
  if (sparkling && !s) parade.draw(birds, count, dt, camera);
  else parade.clear();
  effects(seconds);
  lake(paused ? 0 : seconds, camera, !!s);
  camera.updateMatrixWorld();
  if (s && !s.finished) showCue(s);
  showStar(seconds);
  renderer.render(scene, camera);
});
