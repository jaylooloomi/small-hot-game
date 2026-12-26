import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { judge, cursor } from "./timing.js";
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.1, 80);
const renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const d = Math.max(13, 11.8 / camera.aspect);
  camera.position.set(0, d * 0.84, d * 0.54);
  camera.lookAt(0, 0.45, -0.55);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setSize(innerWidth, innerHeight);
  renderer.render(scene, camera);
}
onresize = resize;
resize();
scene.add(new T.HemisphereLight(0xfff7ed, 0xffc193, 1.65));
const sun = new T.DirectionalLight(0xffedd5, 2.25);
sun.position.set(-5, 9, -4);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8 });
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.014;
scene.add(sun);
const { sin, cos, PI, random: R } = Math;
function put(parent, obj, x = 0, y = 0, z = 0) {
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
function mesh(parent, g, color, x, y, z, opts = {}) {
  const m = put(
    parent,
    new T.Mesh(g, new T.MeshStandardMaterial({ color, ...opts })),
    x,
    y,
    z,
  );
  m.castShadow = m.receiveShadow = true;
  return m;
}
const sphere = new T.SphereGeometry(1, 32, 20);
function oval(p, c, x, y, z, a, b, d) {
  const o = mesh(p, sphere, c, x, y, z, { roughness: 0.47 });
  o.scale.set(a, b, d);
  return o;
}
// Long grain and fine flour noise
function texture(wood) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d"),
    data = ctx.createImageData(1024, 1024);
  for (let i = 0; i < data.data.length; i += 4) {
    const x = (i % 4096) / 4,
      y = i >> 12,
      t = y + 6 * sin(x * 0.009 + y * 0.02) + 3 * sin(x * 0.017 + y * 0.06);
    const n = wood
      ? 170 +
        18 * sin(t * 0.34) +
        10 * sin(t * 2) +
        8 * sin(t * 0.08) +
        25 * R()
      : 255 * R();
    data.data.set([n, n, n, 255], i);
  }
  ctx.putImageData(data, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(wood ? 2 : 3, wood ? 4 : 3);
  return map;
}
const grain = texture(true),
  noise = texture(false);
function board(p, x, y, z, w, h, d, c) {
  return mesh(p, new RoundedBoxGeometry(w, h, d, 3, 0.09), c, x, y, z, {
    map: grain,
    bumpMap: grain,
    bumpScale: 0.05,
  });
}
board(scene, 0, -0.2, 0, 60, 0.4, 42, 0x935032);
board(scene, 0, 0.11, 1, 8, 0.22, 5.8, 0xe8a76c);
const tray = put(scene, new T.Group(), 0, 0.15, -3.55);
board(tray, 0, 0, 0, 9.4, 0.29, 3.27, 0x9b4e25);
board(tray, 0, 0.15, 0, 9, 0.05, 2.94, 0xffefcd);
for (const s of [-1, 1]) {
  board(tray, 0, 0.19, s * 1.54, 9.4, 0.32, 0.19, 0xa75a31);
  board(tray, s * 4.6, 0.19, 0, 0.2, 0.32, 3.15, 0xa75a31);
}
const ivory = 0xffe6b7;
function dish(x, z, r) {
  const p = put(scene, new T.Group(), x, 0, z);
  mesh(p, new T.CylinderGeometry(r, r * 0.74, 0.59, 80), 0x264e50, 0, 0.3, 0);
  mesh(
    p,
    new T.CylinderGeometry(r - 0.06, r - 0.06, 0.03, 80),
    0xf5ebd2,
    0,
    0.6,
    0,
  );
  const rim = mesh(
    p,
    new T.TorusGeometry(r, 0.045, 12, 96),
    0xe9bc77,
    0,
    0.61,
    0,
  );
  rim.rotation.x = PI / 2;
  return p;
}
const bowl = dish(-5.65, 0.25, 1.95),
  stack = dish(5.65, 0.25, 1.88);
for (let i = 0; i < 15; i++)
  mesh(
    stack,
    new T.CylinderGeometry(1.48, 1.49, 0.047, 80),
    ivory,
    R() * 0.08,
    0.65 + i * 0.052,
    R() * 0.08,
  );
const recipes = [
  ["韭菜鮮肉", ivory, 0xa9543d],
  ["菠菜鮮蝦", 0xb5d580, 0xff8654],
  ["南瓜玉米", 0xffbd52, 0xef9e29],
  ["紅麴干貝", 0xffa699, 0xffdbab],
  ["紫薯芋泥", 0xcaa7df, 0x955985],
  ["竹炭香菇", 0x514a49, 0x835034],
];
function filling(p, n, r) {
  const bits = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ roughness: 0.32 }),
    n,
  );
  const o = new T.Object3D();
  for (let i = 0; i < n; i++) {
    const a = R() * PI * 2,
      d = Math.sqrt(R()),
      s = r * (0.075 + 0.115 * R());
    o.position.set(
      r * d * cos(a),
      r * (0.1 + 0.66 * Math.sqrt(1 - d * d) + R() * 0.15),
      r * d * sin(a),
    );
    o.rotation.set(R() * 3, R() * 3, R() * 3);
    o.scale.set(s, s * 0.63, s * 0.79);
    o.updateMatrix();
    bits.setMatrixAt(i, o.matrix);
    bits.setColorAt(
      i,
      new T.Color([0x487123, 0x98b739, 0xffce72, 0xffedbf, 0xd77859][i % 5]),
    );
  }
  bits.castShadow = bits.receiveShadow = true;
  return put(p, bits);
}
filling(bowl, 1150, 1.55).position.y = 0.59;
const flour = new T.InstancedMesh(
  new T.IcosahedronGeometry(0.012),
  new T.MeshBasicMaterial({ color: ivory }),
  2200,
);
for (let i = 0; i < flour.count; i++) {
  const a = R() * PI * 2,
    r = 1 + R() * 1.65;
  flour.setMatrixAt(
    i,
    new T.Matrix4().makeTranslation(1.32 * r * cos(a), 0.228, 1 + r * sin(a)),
  );
}
scene.add(flour);
const work = put(scene, new T.Group());
const stuffing = put(work, new T.Group());
const core = oval(stuffing, 0xffffff, 0, 0.22, 0, 0.56, 0.21, 0.46);
const mince = filling(stuffing, 305, 0.64);
const N = 144,
  M = 36;
function wrapper(parent) {
  const g = new T.PlaneGeometry(1, 1, N, M);
  return mesh(parent, g, ivory, 0, 0, 0, {
    side: T.DoubleSide,
    bumpMap: noise,
    bumpScale: 0.022,
    roughness: 0.56,
  });
}
// Map concentric rings of dough onto a gathered pouch or a folded crescent.
function fold(m, s, f) {
  const g = m.geometry,
    pos = g.attributes.position;
  for (let j = 0; j <= M; j++)
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * PI * 2,
        r = j / M,
        u = r * cos(a),
        v = r * sin(a);
      const pleat = sin(s.count * a + s.seed + 2 * r);
      let x, y, z;
      if (s.round) {
        const radius = 0.89 * sin(PI * r * 0.99) * (1 + 0.087 * pleat * r);
        x = radius * cos(a + 0.47 * r);
        z = radius * sin(a + 0.47 * r);
        y = 0.56 * (1 - cos(PI * r)) + 0.09 * r ** 6 * pleat;
      } else {
        const wave = sin(u * s.count * 2 + s.seed + r * 2);
        x = u * 1.39;
        y = 1.04 * r ** 3 * (1 - 0.55 * u * u) + 0.05 * wave * r ** 6;
        z =
          0.44 * u * u -
          0.14 +
          v * (1 - r ** 5) * 1.06 +
          0.108 * wave * r ** 5 +
          0.025 * sin(5 * a + s.seed) * r * (1 - r);
      }
      pos.setXYZ(
        j * (N + 1) + i,
        1.58 * u * (1 - f) + x * f,
        0.03 + y * f * (s.height ?? 1),
        1.58 * v * (1 - f) + z * f * (s.fullness ?? 1),
      );
    }
  pos.needsUpdate = true;
  g.computeVertexNormals();
}
const skin = wrapper(work),
  slots = Array.from({ length: 8 }, () => wrapper(tray));
function sample(i) {
  return {
    round: R() < 0.48,
    count: 9 + Math.floor(R() * 6),
    seed: R() * 6,
    angle: R() * 0.36 - 0.18,
    recipe: recipes[i % 6],
    duration: 5.5 + R() * 1.4,
  };
}
function seat(i, s) {
  const m = slots[i];
  m.visible = true;
  m.position.set(((i % 4) - 1.5) * 2.24, 0.19, i < 4 ? -0.71 : 0.71);
  m.rotation.y = s.angle;
  m.scale.setScalar(0.72);
  m.material.color.set(s.recipe[1]);
  fold(m, s, 1);
}
slots.forEach((m) => (m.visible = false));
for (let i = 0; i < 5; i++) seat(i, sample(i));
let total = 5,
  slot = 5,
  state,
  time = 0,
  paused = false,
  speed = 1;
function begin() {
  work.visible = true;
  hands.forEach((hand) => (hand.visible = true));
  state = sample(total + 1 + (run?.piece ?? 0));
  const [name, dough, meat] = state.recipe;
  skin.material.color.set(dough);
  core.material.color.set(meat);
  for (let i = 0; i < mince.count; i++)
    if (i % 3)
      mince.setColorAt(i, new T.Color(meat).multiplyScalar(0.75 + R() * 0.6));
  mince.instanceColor.needsUpdate = true;
  document.querySelector("#dish").textContent =
    name + (state.round ? "・福袋" : "・月牙") + "　" + (total - 4) + " 顆";
}
const hands = [-1, 1].map((sign) => {
  const p = put(scene, new T.Group());
  p.scale.x = sign;
  const glove = 0xffe6d4;
  oval(p, glove, 1.05, 0, 0.32, 0.68, 0.35, 0.88);
  oval(p, 0xcb8963, 2.42, -0.08, 2.44, 0.57, 0.47, 2.32).rotation.y = 0.57;
  oval(p, glove, 1.5, 0, 1, 0.59, 0.43, 0.72);
  for (let j = 0; j < 4; j++) {
    const finger = oval(
      p,
      glove,
      0.53 + j * 0.265,
      0,
      -0.49 + j * 0.09,
      0.166,
      0.18,
      0.67 - j * 0.055,
    );
    finger.rotation.y = 0.63;
  }
  oval(p, glove, 0.36, 0.19, 0.34, 0.58, 0.21, 0.22).rotation.y = -0.25;
  return p;
});
const smooth = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
function frame(t) {
  const step = (a, b) => smooth(t, a, b);
  const lift = step(0.7, 0.88),
    release = step(0.87, 0.98),
    f = step(0.26, 0.67);

  const x = ((slot % 4) - 1.5) * 2.24 * lift,
    z = 1 + ((slot < 4 ? -4.26 : -2.84) - 1) * lift;
  const y =
    0.23 +
    0.46 * step(0.17, 0.37) * (1 - lift) +
    0.98 * sin(lift * PI) +
    0.11 * lift;
  work.position.set(x, y, z);
  work.rotation.y = state.angle + 0.17 * sin(f * PI * 2);
  work.scale.setScalar(1 - 0.28 * lift);
  const pickup = 1 - step(0, 0.16);
  skin.position.set(
    5.65 * pickup,
    1.22 * pickup + 0.48 * sin(PI * pickup),
    -0.75 * pickup,
  );
  skin.rotation.y = -work.rotation.y * pickup;
  if (skin.userData.lastFold !== f || skin.userData.state !== state) {
    fold(skin, state, f);
    skin.userData.lastFold = f;
    skin.userData.state = state;
  }
  stuffing.position.set(
    -4.9 * (1 - step(0.04, 0.24)),
    1.55 * (1 - step(0.14, 0.27)) + 0.07,
    0,
  );
  stuffing.scale.setScalar(1 - 0.999 * step(0.42, 0.65));
  stuffing.visible = f < 0.999;
  hands.forEach((p, i) => {
    const sign = i * 2 - 1;
    const reach = i ? 0 : 1 - step(0.04, 0.24);
    const pinch = sin(f * PI) * sin(f * 31);
    p.position.set(
      x +
        sign * (1.27 - 0.65 * f + 0.09 * pinch + release * 3) -
        3.2 * reach +
        i * 4.15 * pickup,
      y + 0.28 + 0.46 * f + 0.77 * reach + i * 1.4 * pickup + release,
      z + 0.15 * pinch + release * 5 - i * 0.75 * pickup,
    );
    p.rotation.y = sign * (0.11 + 0.24 * f);
    p.rotation.x = 0.12 * pinch;
  });
  tray.position.x =
    slot === 7 ? 14 * step(0.9, 1) : slot === 0 ? -14 * (1 - step(0, 0.16)) : 0;
  if (slot === 7 && t > 0.9) work.position.x += tray.position.x;
}

const $ = (id) => document.getElementById(id);
const actions = ["放餡", "捏褶", "封口"];
const stops = [0.215, 0.38, 0.55];
let run = null;
const recordKey = "dumpling.best.v1";
function start() {
  run = { piece: 1, stage: 0, score: 0, chain: 0, waiting: false, done: false };
  document.body.classList.add("playing");
  $("panel").hidden = false;
  $("rail").hidden = false;
  $("result").textContent = "白線進入金色區時點按，或按空白鍵";
  paused = false;
  $("pause").textContent = "暫停";
  slots.forEach((m) => (m.visible = false));
  slot = 0;
  time = 0;
  begin();
  updateScore();
  $("tap").disabled = true;
  $("tap").textContent = "取皮中…";
  $("play").blur();
}
function updateScore() {
  $("score").textContent = run.score + " 分　" + run.chain + " 連擊";
  $("dish").textContent =
    state.recipe[0] +
    (state.round ? "・福袋" : "・月牙") +
    "　" +
    run.piece +
    " / 4";
}
function finish() {
  run.done = true;
  seat(slot, state);
  slot++;
  work.visible = false;
  hands.forEach((hand) => (hand.visible = false));
  let best = run.score;
  try {
    best = Math.max(best, Number(localStorage.getItem(recordKey)) || 0);
    localStorage.setItem(recordKey, String(best));
  } catch {}
  $("score").textContent = "出餐！ " + run.score + " / 1200 分";
  $("result").textContent = "個人最佳 " + best + " 分";
  $("tap").textContent = "再包一盤";
  $("tap").disabled = false;
  $("rail").hidden = true;
}
function advance(dt) {
  if (run.done) return;
  if (!run.waiting) {
    time += dt / 3.5;
    if (run.stage < stops.length && time >= stops[run.stage]) {
      time = stops[run.stage];
      run.waiting = true;
      run.elapsed = 0;
      run.center = 0.32 + 0.36 * R();
      $("zone").style.left = run.center * 100 + "%";
      $("tap").disabled = false;
      $("tap").textContent =
        actions[run.stage] + "　·　" + (run.stage + 1) + " / 3";
    } else return;
  }
  run.elapsed += dt;
  run.position = cursor(run.elapsed, run.piece);
  $("needle").style.left = run.position * 100 + "%";
}
function tap() {
  if (!run) return;
  if (run.done) return start();
  if (!run.waiting) return;
  const points = judge(run.position, run.center);
  run.chain = points >= 70 ? run.chain + 1 : 0;
  run.score += points;
  const quality = points / 100;
  if (run.stage === 0) state.fullness = 0.68 + 0.38 * quality;
  if (run.stage === 1) state.count = Math.round(5 + 8 * quality);
  if (run.stage === 2) state.height = 0.75 + 0.29 * quality;
  skin.userData.lastFold = null;
  $("result").textContent =
    actions[run.stage] +
    (points === 100
      ? " 完美！"
      : points === 70
        ? " 漂亮！"
        : run.position < run.center
          ? " 偏左"
          : " 偏右") +
    "　+" +
    points;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("result").animate(
      [{ transform: "scale(1.18)", color: "white" }, { transform: "scale(1)" }],
      { duration: 360 },
    );
    $("rail").animate(
      [
        {
          boxShadow:
            "0 0 20px " +
            (points === 100
              ? "#ffce41"
              : points === 70
                ? "#b9fa86"
                : "#ff7338"),
        },
        { boxShadow: "none" },
      ],
      { duration: 440 },
    );
  }
  run.stage++;
  run.waiting = false;
  $("tap").disabled = true;
  $("tap").textContent =
    run.stage === 3 ? "裝盤中…" : "準備" + actions[run.stage];
  updateScore();
}
$("tap").onclick = tap;
$("play").onclick = start;
$("exit").onclick = () => {
  run = null;
  document.body.classList.remove("playing");
  $("panel").hidden = true;
  time = 0;
  begin();
};
begin();
const clock = new T.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.08);
  if (paused || run?.done) return;
  if (run) advance(dt);
  else time += (dt * speed) / state.duration;
  if (run && !run.done && time >= 0.98 && run.piece === 4) {
    time = 0.98;
    finish();
  }
  if (time >= 1) {
    seat(slot, state);
    slot = (slot + 1) % 8;
    if (!slot) slots.forEach((m) => (m.visible = false));
    if (!run) total++;
    else run.piece++;
    time %= 1;
    begin();
    if (run) {
      run.stage = 0;
      updateScore();
      $("tap").textContent = "取皮中…";
    }
  }
  if (!run?.done) frame(time);
  renderer.render(scene, camera);
});
document.querySelector("#pause").onclick = (e) => {
  paused = !paused;
  e.target.textContent = paused ? "繼續" : "暫停";
};
document.querySelector("#speed").onclick = (e) => {
  speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
  e.target.textContent = speed + "×";
};
const toggle = () => document.body.classList.toggle("clean");
document.querySelector("#hide").onclick = toggle;
ondblclick = (e) => {
  if (!run && e.target === renderer.domElement) toggle();
};
onkeydown = (e) => {
  if (run) {
    if (e.code === "Space" && e.target !== $("exit")) {
      e.preventDefault();
      if (!e.repeat) tap();
    }
    if (e.key === "Escape") $("exit").click();
    return;
  }
  if (e.key.toLowerCase() === "h") toggle();
};
if (new URLSearchParams(location.search).get("clean") === "1") toggle();
