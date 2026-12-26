import { menu, clearance, exchange } from "./service.js";
import { readPace, challengeLink, comparePace } from "./pace.js";
import { rollStroke, rollingPose, fitGrip } from "./rolling.js";
import { renderer, showFallback } from "./boot.js";
import {
  displaySettings,
  adaptiveQuality,
  trayIndices,
} from "./performance.js";
import {
  readStamps,
  stampKey,
  summarize,
  practiceCode,
  advice,
} from "./review.js";
import { N, M, createPattern, shape, deform, seamPose } from "./dough.js";
import { contact, filling, flourMap } from "./food.js";
import { kitchenAudio } from "./kitchen.js";
import { orderFor, progressFor, previewTime } from "./order.js";
import { createHand } from "./hand.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { judge, cursor } from "./timing.js";
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.1, 80);
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const quality = adaptiveQuality(
  new URLSearchParams(location.search).get("quality"),
);
function settings() {
  return displaySettings(
    quality.tier,
    innerWidth,
    innerHeight,
    devicePixelRatio,
  );
}
let portrait = false;
function resize() {
  portrait = innerWidth / innerHeight < 0.79;
  quality.reset();
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const d = Math.max(13, (portrait ? 13.4 : 11.8) / camera.aspect);
  camera.position.set(0, d * 0.84, d * 0.54);
  camera.lookAt(0, 0.45, portrait ? -1.42 : -0.55);
  renderer.setPixelRatio(settings().ratio);
  renderer.setSize(innerWidth, innerHeight);
  renderer.render(scene, camera);
}
onresize = resize;
resize();
scene.add(new T.HemisphereLight(0xfff7ed, 0xffc193, 1.29));
const rimLight = new T.DirectionalLight(0xfff7df, 1.08);
rimLight.position.set(3, 2, -6);
scene.add(rimLight);
const sun = new T.DirectionalLight(0xffedd5, 2.03);
sun.position.set(-5, 9, -4);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8 });
sun.shadow.mapSize.setScalar(settings().shadow);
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
// Long grain and fine flour noise
function woodTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d"),
    data = ctx.createImageData(1024, 1024);
  for (let i = 0; i < data.data.length; i += 4) {
    const x = (i % 4096) / 4,
      y = i >> 12,
      t = y + 6 * sin(x * 0.009 + y * 0.02) + 3 * sin(x * 0.017 + y * 0.06);
    const n =
      155 +
      12 * sin(t * 0.34 + 2 * sin(t * 0.099 + x * 0.005)) +
      11 * sin(0.031 * t + sin(0.016 * x)) +
      6 * sin(0.64 * t + 0.11 * sin(x * 0.1)) +
      10 * sin(t * 2) +
      8 * sin(t * 0.08) +
      38 * R();
    data.data.set([n, n, n, 255], i);
  }
  ctx.putImageData(data, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(2, 1.2);
  return map;
}
const grain = woodTexture();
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
const incoming = tray.clone();
scene.add(incoming);
incoming.visible = false;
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
function arrangeDishes() {
  const side = portrait ? 2.08 : 5.65;
  const depth = portrait ? -7.2 : 0.25;
  bowl.position.set(-side, 0, depth);
  stack.position.set(side, 0, depth);
}
arrangeDishes();
const wrappers = new T.InstancedMesh(
  new T.CylinderGeometry(1.48, 1.49, 0.047, 80),
  new T.MeshStandardMaterial({ color: ivory }),
  15,
);
wrappers.castShadow = wrappers.receiveShadow = true;
for (let i = 0; i < 15; i++)
  wrappers.setMatrixAt(
    i,
    new T.Matrix4().makeTranslation(R() * 0.08, 0.65 + i * 0.052, R() * 0.08),
  );
stack.add(wrappers);
const recipes = [
  ["韭菜鮮肉", ivory],
  ["菠菜鮮蝦", 0xb5d580],
  ["南瓜玉米", 0xffbd52],
  ["紅麴干貝", 0xffa699],
  ["紫薯芋泥", 0xcaa7df],
  ["竹炭香菇", 0x514a49],
];
const ingredients = filling(bowl, 1650, 1.62);
ingredients.position.y = 0.59;
const flour = new T.InstancedMesh(
  new T.PlaneGeometry(0.014, 0.014).rotateX(-PI / 2),
  new T.MeshBasicMaterial({ color: ivory, transparent: true, opacity: 0.53 }),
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
const mince = filling(stuffing, 305, 0.64);
const fillingShadow = contact(work);
fillingShadow.position.y = 0.036;
// A rolled edge catches the light on the single sheet as the two lips meet.
function rolledEdge(parent) {
  const g = new T.BufferGeometry(),
    indices = [];
  g.setAttribute(
    "position",
    new T.BufferAttribute(new Float32Array(N * 8 * 3), 3),
  );
  for (let i = 0; i < N; i++)
    for (let k = 0; k < 8; k++) {
      const next = (i + 1) % N;
      const a = i * 8 + k,
        b = i * 8 + ((k + 1) % 8),
        c = next * 8 + k,
        d = next * 8 + ((k + 1) % 8);
      indices.push(a, b, c, b, d, c);
    }
  g.setIndex(indices);
  const lip = new T.Mesh(g, parent.material.clone());
  lip.material.vertexColors = false;
  lip.material.bumpMap = null;
  lip.material.map = null;
  lip.material.color = parent.material.color;
  lip.castShadow = lip.receiveShadow = true;
  parent.add(lip);
  return lip;
}
const tangent = new T.Vector3(),
  normal = new T.Vector3(),
  across = new T.Vector3();
function updateEdge(m, f) {
  const { position: p, normal: n } = m.geometry.attributes;
  const edge = m.userData.lip.geometry;
  const dst = edge.attributes.position;
  const base = M * (N + 1);
  for (let i = 0; i < N; i++) {
    const j = base + i;
    const prev = base + ((i + N - 1) % N),
      next = base + ((i + 1) % N);
    tangent
      .set(
        p.getX(next) - p.getX(prev),
        p.getY(next) - p.getY(prev),
        p.getZ(next) - p.getZ(prev),
      )
      .normalize();
    normal.fromBufferAttribute(n, j);
    across.crossVectors(tangent, normal).normalize();
    for (let k = 0; k < 8; k++) {
      const angle = (k * PI) / 4,
        r = 0.022 + 0.012 * f;
      const c = r * cos(angle),
        s = r * sin(angle);
      dst.setXYZ(
        i * 8 + k,
        p.getX(j) + c * normal.x + s * across.x,
        p.getY(j) + c * normal.y + s * across.y,
        p.getZ(j) + c * normal.z + s * across.z,
      );
    }
  }
  dst.needsUpdate = true;
  edge.computeVertexNormals();
  edge.computeBoundingSphere();
}
const flourSkin = flourMap();

function wrapper(parent) {
  const g = new T.PlaneGeometry(1, 1, N, M);
  const colors = new T.Float32BufferAttribute(
    new Float32Array((N + 1) * (M + 1) * 3),
    3,
  );
  for (let j = 0; j <= M; j++)
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * 2 * PI,
        r = j / M;
      g.attributes.uv.setXY(
        j * (N + 1) + i,
        0.5 + 0.49 * r * cos(a),
        0.5 + 0.49 * r * sin(a),
      );
      const light =
        0.84 +
        0.15 * r +
        0.016 * sin(17 * r * cos(a) + sin(9 * r * sin(a))) +
        0.014 * cos(25 * r * sin(a) + cos(8 * r * cos(a)));
      colors.setXYZ(j * (N + 1) + i, light + 0.05, light, light - 0.045);
    }
  g.setAttribute("color", colors);
  const sheet = mesh(parent, g, ivory, 0, 0, 0, {
    side: T.DoubleSide,
    map: flourSkin,
    bumpMap: flourSkin,
    bumpScale: 0.046,
    roughness: 0.44,
    vertexColors: true,
  });
  sheet.userData.lip = rolledEdge(sheet);
  // Diffuse warm light through the thin outer rim. Avoid a transparency
  // pass, which would reveal the far wall of the folded wrapper.
  sheet.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying float edgeLight;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n edgeLight=smoothstep(.33,.49,length(uv-.5));",
      );
    shader.fragmentShader =
      "varying float edgeLight;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      float backLight = pow(1.0 - abs(dot(normal,normalize(vViewPosition))),2.0);
      outgoingLight += diffuseColor.rgb*vec3(1.0,.75,.49)*(.13*edgeLight + .19*backLight);
      #include <opaque_fragment>
    `,
      );
  };
  if (parent === tray) sheet.userData.shadow = contact(sheet);
  return sheet;
}
const coarseTray = new T.Uint16BufferAttribute(trayIndices(N, M), 1);
const activePattern = createPattern(),
  trayPattern = createPattern();
function fold(m, s, f) {
  const g = m.geometry,
    pos = g.attributes.position;
  const pattern = m === skin ? activePattern : trayPattern;
  if (
    m !== skin ||
    skin.userData.state !== s ||
    skin.userData.lastFold === null
  )
    shape(pattern, s);
  deform(pattern, pos.array, f);
  pos.needsUpdate = true;
  // Normals are also used by the high-detail result plate after a quality switch.
  const coarse = g.index === coarseTray;
  if (coarse) g.setIndex(fullIndices[slots.indexOf(m)]);
  g.computeVertexNormals();
  if (coarse) g.setIndex(coarseTray);
  g.computeBoundingSphere();
  m.userData.lip.visible = !s.rolled || f < 0.985;
  if (m.userData.lip.visible) updateEdge(m, f);
}
const skin = wrapper(work),
  slots = Array.from({ length: 8 }, () => wrapper(tray));
const fullIndices = slots.map((slot) => slot.geometry.index);
function applyQuality() {
  const tier = quality.tier;
  const { shadow, ratio } = settings();
  if (sun.shadow.mapSize.x !== shadow) {
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.setScalar(shadow);
  }
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  slots.forEach((item, i) => {
    item.geometry.setIndex(tier === 0 ? fullIndices[i] : coarseTray);
    item.userData.lip.castShadow = tier === 0;
  });
  ingredients.userData.setDetail(tier);
  mince.userData.setDetail(tier);
}
applyQuality();
const method = document.getElementById("method");
method.value = new URLSearchParams(location.search).get("style") ?? "mix";
if (method.selectedIndex < 0) method.value = "mix";
method.onchange = () => {
  const url = new URL(location.href);
  if (method.value === "mix") url.searchParams.delete("style");
  else url.searchParams.set("style", method.value);
  history.replaceState(null, "", url);
  document.getElementById("dish").textContent =
    "下一顆起・" + method.selectedOptions[0].textContent;
  method.blur();
};
const flavors = menu(recipes.length);
function sample() {
  const mixed = method.value === "mix";
  const rolled = mixed ? R() < 0.33 : method.value === "roll";
  return {
    rolled,
    round: rolled || (mixed ? R() < 0.5 : method.value === "pouch"),
    count: 9 + Math.floor(R() * 6),
    seed: R() * 6,
    angle: R() * 0.36 - 0.18,
    recipe: recipes[flavors.take()],
    duration: (rolled ? 7 : 5.5) + R() * 1.4,
  };
}
function seat(i, s) {
  const m = slots[i];
  m.userData.spec = s;
  m.visible = true;
  m.position.set(((i % 4) - 1.5) * 2.24, 0.19, i < 4 ? -0.71 : 0.71);
  m.rotation.y = s.angle;
  m.userData.shadow.scale.set(s.round ? 1.1 : 1.47, s.round ? 1.06 : 0.83, 1);
  m.userData.shadow.position.set(0, -0.012, s.round ? 0 : -0.08);
  m.scale.setScalar(0.72);
  m.material.color.set(s.recipe[1]);
  fold(m, s, 1);
}
slots.forEach((m) => (m.visible = false));
for (let i = 0; i < 5; i++) seat(i, sample());
let total = 5,
  slot = 5,
  state,
  time = 0,
  paused = false,
  speed = 1;
let prepared, nextFlavor, savedAuto;
function stock(index, seed) {
  if (prepared === index && seed === undefined) return;
  prepared = index;
  ingredients.userData.prepare(index, seed);
  wrappers.material.color.set(recipes[index][1]);
}
function begin(resume) {
  work.visible = true;
  hands.forEach((hand) => (hand.visible = true));
  if (run) {
    const spec = run.order[run.piece - 1];
    state = { ...spec, recipe: recipes[spec.flavor] };
  } else state = resume ?? sample();
  nextFlavor = run ? run.order[run.piece]?.flavor : flavors.peek();
  const [name, dough] = state.recipe;
  skin.material.color.set(dough);
  const index = recipes.indexOf(state.recipe);
  mince.userData.prepare(index, Math.floor(state.seed * 1e8));
  if (resume) stock(savedAuto.prepared, savedAuto.seed);
  else stock(index);
  document.querySelector("#dish").textContent =
    name +
    (state.rolled ? "・手搓圓餃" : state.round ? "・福袋" : "・月牙") +
    "　" +
    (total - 4) +
    " 顆";
}
const hands = [-1, 1].map((sign) => createHand(scene, sign));
const smooth = T.MathUtils.smoothstep;
const ballCenter = new T.Vector3(),
  ballSize = new T.Vector3();
const rimTarget = new T.Vector3(),
  padOffset = new T.Vector3();
function frame(t) {
  const step = (a, b) => smooth(t, a, b);
  const lift = step(0.7, 0.88),
    release = step(0.87, 0.98),
    f = step(0.26, state.rolled ? 0.603 : 0.67);
  const {
    contact: rolling,
    slide,
    turn,
  } = state.rolled
    ? rollingPose(t, state.seed)
    : { contact: 0, slide: 0, turn: 0 };

  const x = ((slot % 4) - 1.5) * 2.24 * lift,
    z = 1 + ((slot < 4 ? -4.26 : -2.84) - 1) * lift;
  const y =
    0.23 +
    0.14 * step(0.26, 0.42) * (1 - lift) +
    0.98 * sin(lift * PI) +
    0.11 * lift;
  work.position.set(x, y + 0.43 * rolling, z);
  // Rotate around the centre of the ball, rather than its bottom vertex.
  const pivot = 0.74 * (state.height ?? 1);
  skin.rotation.x = 0.33 * turn;
  skin.rotation.z = 0.27 * slide;
  work.rotation.y = state.angle * f + 0.09 * sin(f * PI * 2) + 0.54 * slide;
  work.scale.setScalar(1 - 0.28 * lift);
  const pickup = 1 - step(0, 0.16);
  const scoop = 1 - step(0.015, 0.205);
  const extraHeight = portrait ? 1.24 : 0;
  // Move both dishes clear of the camera before restocking. All preparation
  // starts after the last gesture preview so scrubbing never swaps the food.
  const change = nextFlavor !== undefined && t > 0.67 && t < 0.89;
  arrangeDishes();
  if (change) {
    const offset = clearance(camera, portrait ? 9.2 : 2, 2) - stack.position.x;
    const shift = offset * (step(0.67, 0.765) - step(0.795, 0.89));
    stack.position.x += shift;
    bowl.position.x -= shift;
  }
  if (nextFlavor !== undefined && t >= 0.78) stock(nextFlavor);
  const stackZ = (stack.position.z - 1) * pickup;
  const bowlZ = (bowl.position.z - 1) * scoop;
  skin.position.set(
    stack.position.x * pickup + pivot * sin(skin.rotation.z),
    1.22 * pickup + (0.48 + extraHeight) * sin(PI * pickup),
    stackZ - pivot * sin(skin.rotation.x),
  );
  skin.rotation.y = -work.rotation.y * pickup;
  if (skin.userData.lastFold !== f || skin.userData.state !== state) {
    fold(skin, state, f);
    skin.userData.lastFold = f;
    skin.userData.state = state;
  }
  stuffing.position.set(
    (bowl.position.x + 0.75) * scoop,
    1.55 * (1 - step(0.12, 0.23)) + 0.07 + extraHeight * sin(PI * scoop),
    bowlZ,
  );
  const squeeze =
    state.round || state.rolled ? step(0.42, 0.605) : step(0.36, 0.567);
  const fullness = 1 + ((state.fullness ?? 1) - 1) * step(0.215, 0.34);
  stuffing.scale.set(
    fullness * (1 - 0.32 * squeeze),
    1 - 0.4 * squeeze,
    fullness * (1 - 0.86 * squeeze),
  );
  stuffing.visible = f < 0.975;
  const grounded = step(0.15, 0.23) * (1 - step(0.32, 0.49));
  fillingShadow.visible = grounded > 0.01;
  fillingShadow.scale.set(0.85 * grounded, 0.77 * grounded, 1);
  fillingShadow.position.x = stuffing.position.x;
  if (state.rolled) {
    ballCenter.copy(work.position);
    ballCenter.y += pivot * work.scale.y;
    ballSize.set(0.79, pivot, 0.79 * fullness).multiplyScalar(work.scale.y);
  }
  const seam = state.round || state.rolled ? null : seamPose(f);
  const track = seam ? seam.weight * (1 - step(0.87, 0.97)) : 0;
  if (track) skin.updateWorldMatrix(true, false);
  hands.forEach((p, i) => {
    const sign = i * 2 - 1;
    const reach = i ? 0 : 1 - step(0.215, 0.292);
    const returning = step(0.885, 1);
    const pinch = seam ? track * seam.press : sin(f * PI) * sin(f * 31);
    const rub = sign * slide;
    const close = step(0.18, 0.34) * (1 - release);
    const grip =
      (close * (0.47 + 0.45 * f + 0.08 * pinch) + 0.42 * reach) *
        (1 - returning) +
      returning * (i ? 0 : 0.42);
    const take = i ? pickup : scoop;
    const baseYaw = 0.85 + (portrait ? 0.47 : 0);
    const yaw =
      0.85 +
      (baseYaw - 0.85) * (take + returning) -
      0.21 * close +
      0.72 * rolling +
      (0.69 + sign * x * 0.089) * lift * (1 - returning);
    // Anchor the pinch between the index finger and thumb to the folding edge.
    const edge = 1.45 * (1 - f) + (state.round ? 0.62 : 1.04) * f;
    const gripDistance =
      (edge - (state.round ? 0.4 : 0.27) * sin(PI * f)) * (1 - 0.28 * lift);
    const grasp = gripDistance * (1 - reach) + 0.41 * reach;
    const toBowl = i ? 0 : stuffing.position.x;
    const toStack = stack.position.x * pickup;
    const handY = i ? skin.position.y : stuffing.position.y * reach;
    p.position.set(
      x + sign * (grasp + 0.47 * sin(yaw) - 0.17) + toBowl + i * toStack,
      y +
        0.21 +
        0.43 * f * (state.height ?? 1) +
        0.08 * pinch +
        handY +
        0.22 * reach +
        release * 0.25,
      z - 0.51 * cos(yaw) - 0.12 + 0.12 * pinch + (i ? stackZ : bowlZ),
    );
    // Return along an elevated arc to the same position used on the next pickup.
    p.position.x +=
      ((i ? stack.position.x + 1.45 : bowl.position.x + 0.34) +
        sign * (0.47 * sin(baseYaw) - 0.17) -
        p.position.x) *
      returning;
    p.position.y +=
      ((i ? 1.66 : 2.28) - p.position.y) * returning +
      0.86 * sin(PI * returning);
    p.position.z +=
      (stack.position.z - 0.51 * cos(baseYaw) - 0.12 - p.position.z) *
      returning;
    p.position.x -= sign * 0.34 * rolling;
    p.position.z += rub * 0.33 - 0.49 * rolling;
    p.position.y += 0.72 * rolling + 0.14 * turn * sign;
    p.rotation.set(
      0.12 * pinch - 0.57 * rolling + sign * 0.19 * turn,
      -sign * (yaw + track * (0.38 + 0.38 * lift - yaw)),
      sign * (0.055 + 0.09 * lift * (1 - returning)),
      "YXZ",
    );
    p.userData.pose(
      grip + track * (1 - grip) * (0.68 + 0.32 * (seam?.press ?? 0)),
      pinch,
      rolling,
    );
    if (track) {
      const angle = (Math.acos(sign * seam.u) * N) / (2 * PI);
      const j = Math.floor(angle);
      const positions = skin.geometry.attributes.position;
      const base = M * (N + 1);
      // Interpolate the two lips independently, including the work rotation.
      rimTarget.set(0, 0, 0);
      for (let k = 0; k <= 1; k++) {
        const w = 0.5 * (k ? angle - j : 1 - angle + j);
        for (const idx of [base + j + k, base + N - j - k])
          rimTarget.addScaledVector(
            padOffset.fromBufferAttribute(positions, idx),
            w,
          );
      }
      rimTarget.applyMatrix4(skin.matrixWorld);
      rimTarget.y += 0.035 - 0.065 * seam.press;
      padOffset
        .copy(p.userData.pad)
        .multiply(p.scale)
        .applyQuaternion(p.quaternion);
      p.position.lerp(rimTarget.sub(padOffset), track);
      p.position.y += 0.36 * sin(PI * seam.weight);
    }
    if (state.rolled)
      fitGrip(
        p,
        sign,
        ballCenter,
        ballSize,
        step(0.51, 0.58) * (1 - step(0.875, 0.92)),
      );
  });
  if (!run && slot === 0 && t < 0.22) {
    const rail = exchange(t, clearance(camera, 5.2, 4.7));
    tray.position.x = rail.full;
    incoming.visible = true;
    incoming.position.x = rail.empty;
  } else {
    incoming.visible = false;
    tray.position.x = 0;
    if (slot === 0) slots.forEach((m) => (m.visible = false));
  }
}

const $ = (id) => document.getElementById(id);
const playSound = kitchenAudio($("sound"));
const actions = ["放餡", "捏褶", "封口"];
function rollingStep() {
  return state.rolled && run.stage === 2;
}
function action(index, rolled = state.rolled) {
  return rolled && index === 2 ? "搓圓" : actions[index];
}
function instruction() {
  return rollingStep() ? "來回滑動搓圓，金色放開" : instructions[run.stage];
}
const stops = [0.215, 0.38, 0.55];
let run = null;
const recordKey = "dumpling.best.v2";
let stamps = new Set(),
  canSave = true;
try {
  stamps = readStamps(localStorage.getItem(stampKey));
} catch {
  canSave = false;
}
function bookLabel() {
  $("bookLabel").textContent = "集章冊 " + stamps.size + "/18";
}
bookLabel();
function nameFor(id) {
  if (id >= 12) return recipes[id - 12][0] + "・圓餃";
  return recipes[Math.floor(id / 2)][0] + "・" + (id % 2 ? "福袋" : "月牙");
}
function showBook() {
  $("albumTitle").textContent = "手作金印　" + stamps.size + " / 18";
  $("storage").textContent = canSave
    ? "進度保存在這個瀏覽器。"
    : "無法寫入瀏覽器，目前只保留本次進度。";
  $("stamps").replaceChildren(
    ...Array.from({ length: 18 }, (_, id) => {
      const btn = document.createElement("button");
      btn.dataset.earned = String(stamps.has(id));
      btn.textContent = (stamps.has(id) ? "★ " : "○ ") + nameFor(id);
      btn.onclick = () => {
        $("album").close();
        start(practiceCode(id));
      };
      return btn;
    }),
  );
  $("album").showModal();
}
$("book").onclick = $("openBook").onclick = showBook;
$("closeBook").onclick = () => $("album").close();
let previous = null;
const gradeButtons = servingsButtons();
function servingsButtons() {
  return Array.from({ length: 4 }, (_, index) => {
    const btn = document.createElement("button");
    btn.onclick = () => choose(index);
    $("grades").append(btn);
    return btn;
  });
}
function choose(index) {
  const row = run.review.rows[index];
  gradeButtons.forEach((btn, i) =>
    btn.setAttribute("aria-pressed", String(index === i)),
  );
  $("steps").textContent =
    nameFor(row.id) +
    "　" +
    row.steps
      .map((step, i) => action(i, row.id >= 12) + " " + step.points)
      .join(" · ");
  if (run.pace) {
    const benchmark = run.pace
      .slice(index * 3, index * 3 + 3)
      .reduce((a, b) => a + b, 0);
    $("steps").textContent += "　這顆" + gapText(row.score - benchmark);
  }
  $("tip").textContent = advice(row.steps);
}
function positionGrades() {
  const point = new T.Vector3();
  plate.updateMatrixWorld(true);
  servings.forEach((copy, i) => {
    point.copy(copy.position);
    point.z += i < 2 ? 0.61 : 0.81;
    point.applyMatrix4(plate.matrixWorld).project(camera);
    gradeButtons[i].style.left = (point.x + 1) * 50 + "%";
    gradeButtons[i].style.top = (1 - point.y) * 50 + "%";
  });
}
function reviewPlate(best) {
  run.review = summarize(run.order, run.attempts, stamps);
  stamps = run.review.stamps;
  try {
    localStorage.setItem(stampKey, JSON.stringify([...stamps]));
  } catch {
    canSave = false;
  }
  bookLabel();
  $("openBook").textContent =
    "★ " +
    stamps.size +
    "/18" +
    (run.review.added ? "　+" + run.review.added : "") +
    "　›";
  $("openBook").setAttribute(
    "aria-label",
    "集章冊 " + stamps.size + " 枚，這盤新增 " + run.review.added,
  );
  const change =
    previous?.code === run.code ? run.score - previous.score : null;
  previous = {
    code: run.code,
    score: run.score,
    points: run.attempts.map((a) => a.points),
  };
  $("copy").textContent = "分享 " + run.score + " 分挑戰";
  $("summary").textContent = run.score + " / 1200　最佳 " + best;
  $("comparison").textContent =
    change === null
      ? "點餃子看分數"
      : change === 0
        ? "同題平手"
        : "比上次 " + (change > 0 ? "+" : "") + change + " 分";
  if (run.sharedTarget) {
    const { total, delta } = comparePace(run.pace, 12, run.score);
    $("comparison").textContent = "目標 " + total + " · " + gapText(delta);
  }
  $("receipt").hidden = false;
  document.body.classList.add("finished");
  run.review.rows.forEach((row, i) => {
    const btn = gradeButtons[i];
    btn.textContent = (row.score === 300 ? "★ " : "") + row.score;
    btn.setAttribute(
      "aria-label",
      nameFor(row.id) + " " + row.score + " 分，查看步驟",
    );
  });
  choose(run.review.weakest);
}
function hideReview() {
  document.body.classList.remove("finished");
  $("grades").hidden = $("receipt").hidden = true;
}
const query = new URLSearchParams(location.search);
const shared = query.get("order");
const fixedOrder = /^R?[0-9]{6}$/.test(shared ?? "");
const sharedPace = fixedOrder ? readPace(location.hash) : null;
const instructions = [
  "白線到金色，點一下放餡",
  "左右滑動捏褶，金色放開",
  "按住料理台，金色放開",
];
let gesture = null;
let toast;
$("copy").onclick = async () => {
  $("copy").blur();
  const source = run;
  const points = run.done
    ? run.attempts.map((a) => a.points)
    : run.code === shared
      ? sharedPace
      : null;
  const link = challengeLink(location.href, run.code, points);
  clearTimeout(toast);
  try {
    await navigator.clipboard.writeText(link);
    if (run !== source) return;
    $("shareStatus").textContent = points
      ? "已複製同題與分數目標"
      : "同題連結已複製";
    toast = setTimeout(() => ($("shareStatus").textContent = ""), 2200);
  } catch {
    if (run === source) $("shareStatus").textContent = link;
  }
};
// Show the four actual folds on a smaller serving plate without mutating the
// automatic tray. The display meshes share the slots' geometry and materials.
const plate = dish(0, 0, 2.86);
plate.visible = false;
plate.position.y = 0.23;
plate.children[1].material.color.set(0x23565a);
plate.children[1].material.roughness = 0.29;
for (const radius of [2.52, 2.59]) {
  const band = mesh(
    plate,
    new T.TorusGeometry(radius, 0.012, 6, 96),
    0xf1c37a,
    0,
    0.619,
    0,
  );
  band.rotation.x = PI / 2;
}
const servings = slots.slice(0, 4).map((source, i) => {
  const copy = new T.Mesh(source.geometry, source.material);
  copy.add(source.userData.lip.clone());
  copy.userData.shadow = contact(copy);
  copy.castShadow = copy.receiveShadow = true;
  copy.position.set(((i % 2) - 0.5) * 2.24, 0.63, i < 2 ? -0.91 : 0.91);
  plate.add(copy);
  return copy;
});
function clearPlate() {
  hideReview();
  plate.visible = false;
  bowl.visible = stack.visible = true;
  tray.visible = true;
}
function present() {
  tray.visible = false;
  plate.visible = true;
  servings.forEach((copy, i) => {
    copy.children[0].visible = !run.order[i].rolled;
    copy.userData.shadow.scale.copy(slots[i].userData.shadow.scale);
    copy.userData.shadow.position.copy(slots[i].userData.shadow.position);
    copy.rotation.y = slots[i].rotation.y + (i < 2 ? 0 : PI);
    copy.scale.setScalar(run.order[i].round ? 0.98 : 0.79);
  });
  run.reveal = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0;
  reveal(0);
}
function reveal(dt) {
  run.reveal = Math.min(1, run.reveal + dt * 1.8);
  const progress = smooth(run.reveal, 0, 1);
  plate.position.z = -3.8 * (1 - progress) - 0.06;
  plate.rotation.y = (progress - 1) * 0.22;
  const wideShort = innerHeight <= 500 && innerWidth >= 570;
  bowl.visible = stack.visible = !wideShort;
  plate.position.x = wideShort ? (-innerWidth / innerHeight) * 1.93 : 0;
  if (!wideShort && innerHeight >= 720) plate.position.z -= 0.4 * progress;
  if (!wideShort && innerHeight < 720) plate.position.z -= 0.68 * progress;
  if (run.reveal === 1) {
    positionGrades();
    $("grades").hidden = false;
  }
}
window.addEventListener("resize", () => {
  arrangeDishes();
  if (!run?.done) {
    if (gesture) resetGesture();
    frame(time);
    renderer.render(scene, camera);
  }
  if (run?.done) {
    reveal(0);
    renderer.render(scene, camera);
  }
});
function start(code) {
  if (!run)
    savedAuto = {
      prepared,
      seed: ingredients.userData.seed,
      slot,
      state,
      time,
      paused,
      items: slots.map((m) => (m.visible ? m.userData.spec : null)),
    };
  incoming.visible = false;
  clearPlate();
  run = { piece: 1, stage: 0, score: 0, chain: 0, waiting: false, done: false };
  run.code = code ?? "R" + String(Math.floor(100000 + 900000 * R()));
  run.sharedTarget = run.code === shared && !!sharedPace;
  run.pace = run.sharedTarget
    ? sharedPace
    : previous?.code === run.code
      ? previous.points
      : null;
  run.attempts = [];
  run.order = orderFor(run.code);
  run.perfect = 0;
  $("ticket").hidden = false;
  $("shareStatus").textContent = "";
  $("copy").textContent = "複製同題 #" + run.code;
  document.body.classList.add("playing");
  $("panel").hidden = false;

  $("result").textContent = "白線到金色時點按，或按空白鍵";
  paused = false;
  $("pause").setAttribute("aria-pressed", "false");
  $("pauseLabel").textContent = "暫停";
  slots.forEach((m) => (m.visible = false));
  slot = 0;
  time = 0;
  begin();
  updateScore();
  $("tap").disabled = true;
  $("tap").textContent = "取皮中…";
  $("play").blur();
}
function paintSteps() {
  const done = run.attempts.length - (run.piece - 1) * 3;
  for (let i = 0; i < 3; i++) {
    const element = $("stages").children[i];
    const points = run.attempts[(run.piece - 1) * 3 + i]?.points;
    element.textContent = action(i) + (points ? " +" + points : "");
    element.dataset.state = i < done ? "done" : i === done ? "now" : "later";
  }
}
function gapText(delta) {
  return delta === 0
    ? "平手"
    : (delta > 0 ? "領先 " : "落後 ") + Math.abs(delta);
}
function updateScore() {
  $("pace").hidden = !run.pace;
  if (run.pace) {
    const { total, delta, next } = comparePace(
      run.pace,
      run.attempts.length,
      run.score,
    );
    $("goalScore").textContent = (run.sharedTarget ? "目標 " : "上次 ") + total;
    $("gap").textContent = gapText(delta);
    $("gap").dataset.lead = String(delta > 0);
    $("nextScore").textContent = !next
      ? ""
      : next === 100
        ? "拚滿分"
        : (delta < 0 ? "可追 " : "可多拿 ") + (100 - next);
  }
  paintSteps();
  $("score").textContent = run.score + " 分　" + run.chain + " 連擊";
  $("dish").textContent =
    state.recipe[0] +
    (state.rolled ? "・手搓圓餃" : state.round ? "・福袋" : "・月牙") +
    "　" +
    run.piece +
    " / 4";
}
function finish() {
  playSound(3);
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
  reviewPlate(best);
  $("tap").disabled = false;
  $("dish").textContent =
    run.perfect === 12
      ? "十二次完美・滿分出餐"
      : "完美 " + run.perfect + " / 12　・　四味拼盤";
  present();
}
function advance(dt) {
  if (run.done) return;
  if (!run.waiting) {
    time += dt / 3.5;
    if (run.stage < stops.length && time >= stops[run.stage]) {
      time = stops[run.stage];
      run.waiting = true;
      run.elapsed = 0;
      run.center = state.targets[run.stage];
      $("guide").hidden = false;
      $("guide").style.setProperty("--target", run.center * 100 + "%");
      $("instruction").textContent = instruction();
      $("result").textContent = matchMedia("(pointer:coarse)").matches
        ? "也可直接點下方按鈕"
        : "也可按空白鍵";

      $("tap").disabled = false;
      $("tap").textContent =
        action(run.stage) + "　·　" + (run.stage + 1) + " / 3";
    } else return;
  }
  if (gesture) {
    gesture.seconds += dt;
    run.position = gesture.roll
      ? gesture.roll(gesture.dx)
      : progressFor(
          run.stage,
          gesture.dx,
          gesture.seconds,
          innerWidth,
          run.piece,
        );
    $("guide").style.setProperty("--position", run.position * 100 + "%");
    return;
  }
  run.elapsed += dt;
  run.position = cursor(run.elapsed, run.piece);
  $("guide").style.setProperty("--position", run.position * 100 + "%");
}
const canvas = renderer.domElement;
const picker = new T.Raycaster();
canvas.onclick = (e) => {
  if (!run?.done || run.reveal !== 1) return;
  picker.setFromCamera(
    {
      x: (2 * e.clientX) / innerWidth - 1,
      y: 1 - (2 * e.clientY) / innerHeight,
    },
    camera,
  );
  const hit = picker.intersectObjects(servings, false)[0];
  if (hit) choose(servings.indexOf(hit.object));
};
canvas.onpointerdown = (e) => {
  if (
    lost ||
    document.hidden ||
    !run?.waiting ||
    gesture ||
    !e.isPrimary ||
    e.button !== 0
  )
    return;
  e.preventDefault();
  if (run.stage === 0) return tap();
  canvas.setPointerCapture(e.pointerId);
  gesture = {
    id: e.pointerId,
    x: e.clientX,
    dx: 0,
    seconds: 0,
    roll: rollingStep() ? rollStroke(0, innerWidth) : null,
  };
  $("instruction").textContent = rollingStep()
    ? "來回滑動，金色放開"
    : run.stage === 1
      ? "滑到金色區放開"
      : "保持按壓，金色放開";
  $("tap").disabled = true;
  $("result").textContent = "白線進到金色中央時放開";
  advance(0);
};
canvas.onpointermove = (e) => {
  if (gesture?.id === e.pointerId) {
    gesture.dx = e.clientX - gesture.x;
    gesture.roll?.(gesture.dx);
  }
};
function resetGesture() {
  if (!gesture) return;
  gesture = null;
  $("tap").disabled = false;
  $("instruction").textContent = instruction();
  $("result").textContent = "動作已取消，再試一次";
  if (lost) return;
  frame(time);
  renderer.render(scene, camera);
}
canvas.onpointerup = (e) => {
  if (gesture?.id !== e.pointerId) return;
  gesture.dx = e.clientX - gesture.x;
  advance(0);
  if (run.position < 0.04) {
    resetGesture();
    $("result").textContent = "再試一次，或用下方按鈕";
    return;
  }
  time = previewTime(run.stage, run.position);
  gesture = null;
  tap(true);
};
canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
  if (gesture?.id === e.pointerId) resetGesture();
};
window.addEventListener("blur", resetGesture);
function tap(byGesture = false) {
  if (lost || document.hidden) return;
  if (!run) return;
  if (run.done) return start(run.code);
  if (!run.waiting || gesture) return;
  $("guide").hidden = true;
  playSound(run.stage);
  const points = judge(run.position, run.center);
  run.chain = points >= 70 ? run.chain + 1 : 0;
  run.score += points;
  run.attempts.push({
    points,
    gesture: byGesture,
    rolled: state.rolled,
    delta: run.position - run.center,
  });
  if (points === 100) run.perfect++;
  const quality = points / 100;
  if (run.stage === 0) state.fullness = 0.68 + 0.38 * quality;
  if (run.stage === 1) state.count = Math.round(5 + 8 * quality);
  if (run.stage === 2) state.height = 0.75 + 0.29 * quality;
  skin.userData.lastFold = null;
  $("result").textContent =
    action(run.stage) +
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
    const flash = $("flash");
    flash.textContent = $("result").textContent;
    flash.getAnimations().forEach((animation) => animation.cancel());
    flash.animate(
      [
        { opacity: 0, transform: "translate(-50%,10px)" },
        { opacity: 1, offset: 0.18 },
        { opacity: 1, offset: 0.7 },
        { opacity: 0, transform: "translate(-50%,-16px)" },
      ],
      { duration: 660 },
    );
    $("result").animate(
      [{ transform: "scale(1.18)", color: "white" }, { transform: "scale(1)" }],
      { duration: 360 },
    );
    $("tap").animate(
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
    run.stage === 3 ? "裝盤中…" : "準備" + action(run.stage);
  updateScore();
}
$("tap").onclick = () => tap();
$("play").onclick = () => start(fixedOrder ? shared : undefined);
$("watch").onclick = () => $("exit").click();
$("retry").onclick = () => start(run.code);
$("next").onclick = () => start();
$("exit").onclick = () => {
  clearPlate();
  gesture = null;
  $("ticket").hidden = true;
  $("guide").hidden = true;
  run = null;
  document.body.classList.remove("playing");
  $("panel").hidden = true;
  ({ time, slot, paused } = savedAuto);
  savedAuto.items.forEach((spec, i) => {
    if (spec) seat(i, spec);
    else slots[i].visible = false;
  });
  begin(savedAuto.state);
  savedAuto = null;
  $("pause").setAttribute("aria-pressed", String(paused));
  $("pauseLabel").textContent = paused ? "繼續" : "暫停";
  frame(time);
  renderer.render(scene, camera);
};
begin();
const clock = new T.Clock();
let lost = false,
  wasRendered = false,
  recovery;
function restartClock() {
  clock.start();
  wasRendered = false;
  quality.reset();
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) resetGesture();
  restartClock();
});
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  lost = true;
  $("graphics").hidden = false;
  $("graphics").querySelector("span").textContent = "正在恢復 3D 場景…";
  $("graphics").querySelector("div").hidden = true;
  recovery = setTimeout(showFallback, 8000);
  resetGesture();
});
canvas.addEventListener("webglcontextrestored", () => {
  clearTimeout(recovery);
  lost = false;
  if (!run?.done) frame(time);
  restartClock();
  resize();
  $("graphics").hidden = true;
});

renderer.setAnimationLoop(() => {
  const elapsed = clock.getDelta();
  const dt = Math.min(elapsed, 0.08);
  const active = wasRendered;
  wasRendered = false;
  if (lost || document.hidden || paused || $("album").open) return;
  const changed = active && quality.sample(elapsed);
  if (changed) applyQuality();
  if (run?.done) {
    if (changed || run.reveal < 1) {
      reveal(dt);
      renderer.render(scene, camera);
    }
    return;
  }
  const holding = run?.waiting;
  if (run) advance(dt);
  else {
    const before = time;
    time += (dt * speed) / state.duration;
    for (const [index, mark] of [0.23, 0.45, 0.65, 0.88].entries()) {
      if (before < mark && time >= mark) playSound(index);
    }
  }
  if (gesture) {
    const preview = previewTime(run.stage, run.position);
    wasRendered = true;
    frame(preview);
    renderer.render(scene, camera);
    return;
  }
  if (holding) {
    if (changed) renderer.render(scene, camera);
    return;
  }
  if (run && !run.done && time >= 0.98 && run.piece === 4) {
    time = 0.98;
    finish();
  }
  if (time >= 1) {
    seat(slot, state);
    slot = (slot + 1) % 8;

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
  wasRendered = true;
  if (!run?.done) frame(time);
  renderer.render(scene, camera);
});
document.querySelector("#pause").onclick = (e) => {
  paused = !paused;
  $("pauseLabel").textContent = paused ? "繼續" : "暫停";
  $("pause").setAttribute("aria-pressed", String(paused));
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
  if (lost || $("album").open) return;
  if (run) {
    if (
      e.code === "Space" &&
      (e.target.tagName !== "BUTTON" || e.target === $("tap"))
    ) {
      e.preventDefault();
      if (!e.repeat) tap();
    }
    if (e.key === "Escape") $("exit").click();
    return;
  }
  if (e.key.toLowerCase() === "h") toggle();
};
if (query.get("clean") === "1") toggle();
else if (fixedOrder) start(shared);
