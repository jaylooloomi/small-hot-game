import { workshop } from "./workshop.js";
import { makeMoths } from "./moths.js";
import { bindAudio } from "./sound.js";
import { createRiver, lightHarbor, quay } from "./harbor.js";
import { bridge, bridges, sites, waypoint } from "./routes.js";
import { landmarks, makeRescue } from "./rescue.js";
import * as T from "three";
import { blooms, createFestival } from "./festival.js";
const $ = (id) => document.getElementById(id);
const audio = bindAudio($("sound"));
const r = new T.WebGLRenderer(),
  scene = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 150);
document.body.append(r.domElement);
scene.background = new T.Color(0x0b1326);
const sun = new T.DirectionalLight(0xffedcd, 1.65);
sun.position.set(6, 12, 5);
scene.add(sun, new T.HemisphereLight(0xc1dbff, 0x987da0, 0.81));
const cube = new T.BoxGeometry(),
  leaf = new T.IcosahedronGeometry(1, 0),
  round = new T.CylinderGeometry(0.75, 1, 1, 12);
function mesh(parent, x, y, z, w, h, d, color, geo = cube, lit = true) {
  const obj = new T.Mesh(
    geo,
    lit
      ? new T.MeshLambertMaterial({ color })
      : new T.MeshBasicMaterial({ color }),
  );
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  obj.castShadow = lit;
  obj.receiveShadow = lit;
  parent.add(obj);
  return obj;
}
import { makeRandom, nextSeed } from "./night.js";
const params = new URLSearchParams(location.search);
let quality = params.get("mode") || "auto";
let lite = quality === "lite";
let slowFrames = 0;
function updateQuality() {
  $("quality").textContent =
    quality === "auto" ? "自動畫質" : lite ? "流暢" : "精緻";
  $("quality").title = lite ? "流暢模式" : "精緻模式";
}
$("quality").onclick = () => {
  quality = quality === "auto" ? "lite" : quality === "lite" ? "full" : "auto";
  lite = quality === "lite";
  slowFrames = 0;
  resize();
};

let seed = /^\d{1,10}$/.test(params.get("seed"))
  ? Number(params.get("seed")) >>> 0
  : Math.floor(Math.random() * 4294967296);
let rand = makeRandom(seed);
document.body.classList.toggle("clean", params.get("clean") === "1");
$("share").onclick = async () => {
  const url = new URL(location.href);
  url.searchParams.set("seed", String(seed));
  url.searchParams.delete("clean");
  url.searchParams.delete("mode");
  url.hash = "quay=" + studio.plan;
  try {
    await navigator.clipboard.writeText(url.href);
    $("share").textContent = "連結已複製";
    setTimeout(() => ($("share").textContent = "複製地圖"), 1800);
  } catch {
    prompt("複製本夜地圖連結", url.href);
  }
};
const V = T.Vector3,
  pick = (a) => a[Math.floor(rand() * a.length)];
const arch = new T.CircleGeometry(0.5, 16, 0, Math.PI);
const hero = new T.Group(),
  body = new T.Group();
scene.add(hero);
hero.add(body);
mesh(body, 0, 0.88, 0, 0.43, 0.88, 0.38, 0xfde8c4, round);
mesh(body, 0, 1.48, 0, 0.32, 0.34, 0.32, 0x372134, leaf);
mesh(body, 0, 1.75, 0, 0.64, 0.09, 0.64, 0xffbb4e, round);
mesh(body, 0, 1.88, 0, 0.38, 0.24, 0.38, 0xf99337, round);
mesh(body, 0, 1.3, 0, 0.38, 0.16, 0.38, 0xe13931, round);
const lantern = new T.Group();
body.add(lantern);
lantern.position.set(0.62, 1.07, 0.27);
mesh(lantern, 0, -0.24, 0, 0.185, 0.33, 0.185, 0xffdf71, round, false);
for (const y of [-0.43, -0.05])
  mesh(lantern, 0, y, 0, 0.21, 0.07, 0.21, 0x67311b, round);
mesh(body, 0.44, 1.12, 0.12, 0.23, 0.48, 0.22, 0xdda567, round).rotation.z =
  0.97;
const arm = mesh(body, -0.39, 0.97, 0, 0.2, 0.54, 0.23, 0xdda567, round);
const scarf = mesh(body, 0, 1.22, -0.63, 0.26, 0.1, 0.72, 0xde2321);
for (const sign of [-1, 1])
  mesh(
    body,
    0.113 * sign,
    1.49,
    0.294,
    0.055,
    0.092,
    0.055,
    0xffed8a,
    leaf,
    false,
  );
let stride = 0;
const legs = [-1, 1].map((sign) => {
  const hip = new T.Group();
  hip.position.set(0.155 * sign, 0.54, 0);
  mesh(hip, 0, -0.24, 0, 0.17, 0.5, 0.2, 0x53435b);
  mesh(hip, 0, -0.46, 0.06, 0.2, 0.14, 0.32, 0x392730);
  hero.add(hip);
  return hip;
});
const river = createRiver(scene, r);
const lighting = lightHarbor(scene, r, sun, lantern);
const world = new T.Group();
scene.add(world);
let lights = [],
  trees = [],
  night = 0,
  weather,
  clock = 0,
  win = 0,
  auto = true,
  near = false,
  goal = null;
const keys = new Set(),
  pos = hero.position;
const festival = createFestival(scene);
const moths = makeMoths(scene);
let ending = 0;
const journalKey = "glyph-harbor.events.v1";
let seen = 0;
try {
  seen = Number(localStorage.getItem(journalKey)) & 7;
} catch {}
blooms.forEach((b, i) => $("seed").add(new Option(b.name, i)));
function updateJournal() {
  $("journal").textContent =
    "夜景冊　" +
    blooms.map((b, i) => (seen & (1 << i) ? "◆ " : "◇ ") + b.event).join("　");
}
updateJournal();
function tree(x, z, kind) {
  const g = new T.Group();
  world.add(g);
  g.position.set(x, 0, z);
  mesh(g, 0, 1, 0, 0.18, 2, 0.18, 0x764936, round);
  g.userData = { kind, born: clock };
  const color = blooms[kind]?.color ?? pick(weather.colors);
  for (let i = 0; i < 7; i++)
    mesh(
      g,
      rand() * 1.6 - 0.8,
      2 + rand() * 1.4,
      rand() * 1.6 - 0.8,
      1,
      1,
      1,
      color,
      leaf,
    );
  if (kind === undefined) {
    for (const child of [...g.children]) {
      child.position.add(g.position);
      world.add(child);
    }
    world.remove(g);
  }
  return g;
}
const climates = [
  { name: "楓火", colors: [0xe55d36, 0xf89b37, 0xbf3844], sky: 0xffcb98 },
  { name: "霜雪", colors: [0x78beca, 0xbbe3fa, 0x59939d], sky: 0xaadfff },
  { name: "花雨", colors: [0xff98ba, 0xef658c, 0xffcbb2], sky: 0xffc3de },
  { name: "流螢", colors: [0x19836f, 0x56af83, 0x35909d], sky: 0x92deff },
];
// Keep moving lights and player-grown trees independent of the static scenery.
function batchScenery() {
  const groups = new Map();
  const dynamic = new Set([...lights.map((l) => l.bulb)]);
  for (const obj of world.children) {
    if (!obj.isMesh || obj.userData.street || dynamic.has(obj)) continue;
    const key = obj.geometry.uuid + obj.material.type;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(obj);
  }
  for (const items of groups.values()) {
    const material = items[0].material.clone();
    material.color.set(0xffffff);
    const batch = new T.InstancedMesh(
      items[0].geometry,
      material,
      items.length,
    );
    items.forEach((obj, i) => {
      obj.updateMatrix();
      batch.setMatrixAt(i, obj.matrix);
      batch.setColorAt(i, obj.material.color);
      obj.material.dispose();
      world.remove(obj);
    });
    batch.castShadow = batch.receiveShadow = !!material.isMeshLambertMaterial;
    world.add(batch);
  }
}
const rescue = makeRescue(scene, mesh, leaf, round);
const chart = $("chart");
const studio = workshop(scene, audio);
let resumeTour = false;
$("studio").onclick = () => {
  resumeTour = auto;
  keys.clear();
  toggle(false);
  chart.hidden = true;
  studio.open(pos);
  resize();
};
$("done").onclick = () => {
  studio.close();
  toggle(resumeTour);
  resize();
};
$("quest").onclick = () => {
  if (chart.hidden) toggle(false);
  chart.hidden = !chart.hidden;
};
sites.forEach((site) => {
  const b = document.createElement("button");
  b.textContent = site.name;
  b.onclick = () => {
    toggle(false);
    goal = new V(site.x, 0, site.z);
    chart.hidden = true;
  };
  chart.append(b);
});
function reset() {
  world.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    o.material?.dispose();
  });
  world.clear();
  trees = [];
  lights = [];

  win = 0;
  goal = null;
  if (night) seed = nextSeed(seed);
  rand = makeRandom(seed);
  night++;
  rescue.reset(seed);
  chart.hidden = true;
  weather = climates[seed & 3];
  sun.color.set(weather.sky);
  pos.set(-4, 0, -4);
  const box = (...a) => mesh(world, ...a);
  for (const side of [-1, 1]) {
    const road = box(0, -0.5, side * 9, 72, 1, 14, 0x566078);
    road.userData.street = true;
    road.castShadow = false;
    quay(road.material);
    for (let x = -22; x <= 22; x += 4) {
      if (side > 0) {
        // Cargo piers, mooring lamps and skiffs along the south bank.
        for (let i = 0; i < 16; i++)
          box(
            x - 1.875 + i * 0.25,
            0.015,
            12,
            0.235,
            0.05,
            8,
            pick([0x70494a, 0x825949, 0x925b48]),
          );
        for (const dx of [-1.8, 1.8]) {
          box(x + dx, 0.38, 15.8, 0.19, 1.45, 0.19, 0x473036, round);
          box(x + dx, 1.2, 15.8, 0.21, 0.36, 0.21, 0xffc466, round, false);
        }
        if (rand() < 0.55) {
          for (let i = 0; i < 4; i++) {
            const a = x + (i % 2),
              b = 10 + Math.floor(i / 2);
            box(a, 0.52, b, 0.95, 0.95, 0.95, 0xa96637);
            for (const dx of [-0.31, 0.31])
              box(a + dx, 0.54, b, 0.07, 1, 0.97, 0x3a2a35);
          }
        } else {
          for (let i = 0; i < 7; i++) {
            const w = 1.6 - 0.12 * (i - 3) ** 2;
            box(x, 0.07, 16.5 + i * 0.58, w, 0.5, 0.6, 0x9c5940);
            box(x, 0.32, 16.5 + i * 0.58, w * 0.75, 0.06, 0.58, 0x442a31);
          }
          box(x, 0.93, 18.3, 0.09, 1.7, 0.09, 0xffc573);
          box(x + 0.38, 1.4, 18.3, 0.72, 0.47, 0.1, 0xe05436);
        }
        continue;
      }
      const h = 3 + rand() * 4,
        z = side * 12;
      box(
        x,
        h / 2,
        z,
        3.95,
        h,
        5,
        pick([0x68536a, 0x45607a, 0x874753, 0x427578]),
      );
      for (let j = 0; j < 5; j++)
        box(x, h + j * 0.34, z, 4.1, 0.38, 5.8 - j, 0x263752);
      box(x + 1, h + 1.5, z, 0.6, 3, 0.65, 0x4e475b);
      for (let y = 1.4; y < h - 0.4; y += 2)
        for (const a of [-1, 1]) {
          const c = rand() < 0.8 ? 0xffbd62 : 0x406685;
          box(x + a, y - 0.18, -9.47, 1, 1.08, 0.1, c, cube, false);
          box(x + a, y + 0.35, -9.47, 1, 1, 0.1, c, arch, false);
          box(x + a, y - 0.76, -9.35, 1.24, 0.12, 0.35, 0x93684c);
          box(x + a, y, side * 9.38, 0.09, 1.5, 0.1, 0x34293e);
          box(x + a, y + 0.22, side * 9.38, 1, 0.09, 0.1, 0x34293e);
        }
      if (rand() < 0.68) tree(x, side * 8.4);
    }
    for (let x = -35; x <= 35; x++)
      if (Math.abs(x) % 14 > 2 && Math.abs(x) % 14 < 12) {
        box(x, 0.42, side * 2, 0.12, 0.84, 0.12, 0x997254);
        box(x, 0.8, side * 2, 1, 0.09, 0.1, 0xc39b76);
      }
    for (let i = -1; i <= 1; i++) {
      const x = i * 14 + rand() * 3 - 1.5,
        z = side * (3 + rand() * 3);
      box(x, 1, z, 0.11, 2, 0.11, 0x543547);
      const bulb = box(x, 2, z, 0.44, 0.78, 0.44, 0x61fff3, round, false);
      box(x, 2.45, z, 0.5, 0.16, 0.5, 0x413444, round);
      lights.push({ x, z, bulb, on: false });
    }
  }
  // Vary which bridge the tour crosses without changing the two banks.
  if (rand() < 0.5) lights.splice(0, 3, ...lights.slice(0, 3).reverse());
  if (rand() < 0.5) lights.splice(3, 3, ...lights.slice(3).reverse());
  landmarks(box, round, leaf);
  for (const x of bridges)
    for (let i = -8; i <= 8; i++)
      box(x, -0.09, i * 0.25, 4, 0.2, 0.235, i % 2 ? 0x98675a : 0xad8063);
  batchScenery();
}
reset();
const dust = new T.BufferGeometry(),
  coords = new Float32Array(900);
dust.setAttribute("position", new T.BufferAttribute(coords, 3));
const particles = new T.Points(
  dust,
  new T.PointsMaterial({ size: 0.09, color: 0xffdf91 }),
);
scene.add(particles);
for (let i = 0; i < 900; i += 3) {
  coords[i] = rand() * 74 - 37;
  coords[i + 1] = rand() * 10;
  coords[i + 2] = rand() * 20 - 10;
}
function toggle(v) {
  auto = v;
  if (v) chart.hidden = true;
  goal = null;
  $("auto").textContent = v ? "自由探索" : "自動巡遊";
}
toggle(true);
$("auto").onclick = () => toggle(!auto);
$("next").onclick = reset;
$("zoom").onclick = () => {
  near = !near;
  $("zoom").textContent = near ? "回到遠景" : "放大字元";
  resize();
};
$("build").onclick = () => {
  if (Math.abs(pos.z) < 2.5) return;
  const old = trees.find((t) => t.position.distanceTo(pos) < 1.3);
  if (old) {
    world.remove(old);
    old.traverse((o) => o.material?.dispose());
    trees.splice(trees.indexOf(old), 1);
    audio.play("remove");
  } else if (trees.length < 25) {
    trees.push(tree(pos.x, pos.z, Number($("seed").value)));
    audio.play("plant");
  }
};
onkeydown = (e) => {
  if (studio.active) {
    if (e.key === "Escape") $("done").click();
    return;
  }
  if (e.key.toLowerCase() === "h" && !e.repeat)
    document.body.classList.toggle("clean");
  if (e.target.tagName === "SELECT" && e.key.startsWith("Arrow")) return;
  if (/^(w|a|s|d|arrow(up|down|left|right))$/i.test(e.key)) {
    toggle(false);
    keys.add(e.key.toLowerCase());
  }
};
onkeyup = (e) => keys.delete(e.key.toLowerCase());
onblur = () => keys.clear();
const ray = new T.Raycaster();
function point(e) {
  toggle(false);
  ray.setFromCamera(
    {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: 1 - (e.clientY / innerHeight) * 2,
    },
    cam,
  );
  if (studio.active) {
    studio.point(ray);
    return;
  }
  const lamp = lights.find((l) => ray.intersectObject(l.bulb).length);
  if (lamp) {
    goal = new V(lamp.x, 0, lamp.z);
    return;
  }
  goal = ray.ray.intersectPlane(new T.Plane(new V(0, 1, 0)), new V());
}
r.domElement.onpointerdown = point;
r.domElement.onpointermove = (e) => {
  if (e.buttons && !studio.active) point(e);
};
function walk(dt) {
  const left = lights.filter((l) => !l.on);
  if (auto && left.length) goal = new V(left[0].x, 0, left[0].z);
  const down = (a, b) => Number(keys.has(a) || keys.has(b));
  let dir = new V(
    down("d", "arrowright") - down("a", "arrowleft"),
    0,
    down("s", "arrowdown") - down("w", "arrowup"),
  );
  if (goal) {
    const target = waypoint(pos, goal);
    dir.subVectors(target, pos);
    if (dir.length() < 0.001) goal = null;
  }
  const startX = pos.x,
    startZ = pos.z;
  if (dir.length()) {
    hero.rotation.y = Math.atan2(dir.x, dir.z);
    const step = goal ? Math.min(dir.length(), dt * 4) : dt * 4;
    const next = pos.clone().addScaledVector(dir.normalize(), step);
    if (Math.abs(next.z) < 2 && Math.abs(next.x - bridge(next.x)) > 1.85) {
      if (Math.abs(pos.z) < 2) next.x = pos.x;
      else next.z = pos.z;
    }
    pos.copy(next).clamp(new V(-34, 0, -7), new V(34, 0, 7));
  }
  const distance = Math.hypot(pos.x - startX, pos.z - startZ);
  const moving = distance > 0.00001;
  const previousStep = Math.floor(stride / Math.PI);
  stride += distance * 2.75;
  if (Math.floor(stride / Math.PI) !== previousStep)
    audio.play(
      Math.abs(pos.z) < 2 ? "wood" : "stone",
      previousStep % 2 ? 0.16 : -0.16,
    );
  audio.ambience(pos.z, seed & 3);
  const swing = moving ? Math.sin(stride) : 0;
  legs[0].rotation.x = 0.58 * swing;
  legs[1].rotation.x = -0.58 * swing;
  body.position.y = moving
    ? 0.058 * Math.abs(swing)
    : 0.018 * Math.sin(clock * 3);
  arm.rotation.x = -0.48 * swing;
  lantern.rotation.x = 0.25 * swing + 0.06 * Math.cos(clock * 3);
  scarf.rotation.x = (moving ? -0.12 : -0.78) + 0.14 * Math.sin(clock * 6);
  scarf.position.z = -0.34 - 0.31 * Math.cos(scarf.rotation.x);
  scarf.position.y = 1.27 + 0.31 * Math.sin(scarf.rotation.x);
  const following = rescue.following;
  rescue.update(pos, clock, dt, auto);
  if (following !== rescue.following) audio.play(following ? "home" : "found");
  for (const l of left)
    if (Math.hypot(l.x - pos.x, l.z - pos.z) < 1.2) {
      l.on = true;
      l.litAt = clock;
      audio.play("lamp");
      l.bulb.material.color.set(0xff9035);
      if (lights.every((o) => o.on)) {
        win = clock;
        audio.play("festival");
        ending = trees.at(-1)?.userData.kind ?? seed % 3;
        if (trees.length) {
          seen |= 1 << ending;
          try {
            localStorage.setItem(journalKey, String(seen));
          } catch {}
          updateJournal();
        }
      }
    }
  if (
    win &&
    clock - win > 5 &&
    (auto || (!rescue.following && !rescue.celebrating))
  )
    reset();
}
const atlas = document.createElement("canvas");
atlas.width = 256;
atlas.height = 24;
const ctx = atlas.getContext("2d");
ctx.font = "bold 22px monospace";
ctx.fillStyle = "white";
Array.from(" .:-=+<>*/x%@MW#").forEach((c, i) =>
  ctx.fillText(c, i * 16 + 1, 19),
);
const rt = new T.WebGLRenderTarget(1, 1),
  post = new T.Scene(),
  screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
const uniforms = {
  lite: { value: false },
  cell: { value: new T.Vector2() },
  viewport: { value: new T.Vector2() },
  tex: { value: rt.texture },
  atlas: { value: new T.CanvasTexture(atlas) },
  grid: { value: new T.Vector2() },
};
post.add(
  new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader:
        "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 v; uniform bool lite; uniform sampler2D tex,atlas;uniform vec2 grid,cell,viewport;
void main(){
 // Keep whole glyphs aligned with physical pixels at every viewport width.
 vec2 p=(v*viewport+.5*(grid*cell-viewport))/cell;
 vec3 c=texture2D(tex,(floor(p)+.5)/grid).rgb;
 float b=max(c.r,max(c.g,c.b));
 float id=floor(clamp(pow(b,.45)*15.,0.,15.));
 vec3 glow=vec3(0.);
 if(!lite)for(int i=0;i<8;i++){
   float angle=float(i)*2.39996;
   vec2 offset=vec2(cos(angle),sin(angle))*(1.+float(i)*.35);
   vec3 neighbor=texture2D(tex,(floor(p)+.5+offset)/grid).rgb;
   glow+=max(neighbor-.42,vec3(0.))*.058;
 }
 // Explicit LOD prevents the derivative across adjacent atlas glyphs
 // from pulling unrelated letters into a cell.
 float ink=textureLod(atlas,(fract(p)+vec2(id,0.))/vec2(16.,1.),cell.x>6.?1.:2.).a;
 gl_FragColor=vec4((c*(.16+ink*3.25)+vec3(.001,.002,.005)+glow)*(1.-1.13*dot(v-.5,v-.5)),1.);
 #include <colorspace_fragment>
}`,
    }),
  ),
);
function resize() {
  updateQuality();
  uniforms.lite.value = lite;
  r.setPixelRatio(lite ? Math.min(1, 1100 / innerWidth) : 1);
  r.setSize(innerWidth, innerHeight);

  r.getDrawingBufferSize(uniforms.viewport.value);
  uniforms.cell.value.set(
    near && !studio.active ? 8 : 4,
    near && !studio.active ? 12 : 6,
  );
  uniforms.grid.value
    .copy(uniforms.viewport.value)
    .divide(uniforms.cell.value)
    .ceil();
  const factor = lite ? 1 : 2;
  rt.setSize(uniforms.grid.value.x * factor, uniforms.grid.value.y * factor);
  const h = studio.active
    ? Math.max(
        10,
        (5.8 * innerHeight) / innerWidth,
        Math.min(16, 6600 / innerHeight),
      )
    : (near ? 4 : 10) * Math.max(1, (0.85 * innerHeight) / innerWidth);
  cam.top = h;
  cam.bottom = -h;
  cam.right = (h * innerWidth) / innerHeight;
  cam.left = -cam.right;
  cam.updateProjectionMatrix();
}
onresize = resize;
resize();
let last = 0;
document.addEventListener("visibilitychange", () => {
  last = 0;
});
r.setAnimationLoop((ms) => {
  const dt = last ? Math.min(0.25, (ms - last) / 1000) : 0;
  last = ms;
  if (quality === "auto" && !lite) {
    slowFrames = dt > 0.05 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames >= 18) {
      lite = true;
      resize();
    }
  }
  // Keep movement and bridge collision checks stable during slow renders.
  const steps = Math.max(1, Math.ceil(dt / 0.06));
  for (let i = 0; i < steps; i++) {
    if (!studio.active) {
      clock += dt / steps;
      walk(dt / steps);
    }
  }
  studio.update(pos);
  moths(lights, clock, pos);
  festival(trees, clock, win, pos, ending);
  for (const t of trees) {
    const dx = t.position.x - pos.x,
      dz = t.position.z - pos.z;
    const hide = dz > -0.6 && dz < 4.6 && Math.abs(dx - 0.23 * dz) < 1.55;
    t.scale.multiplyScalar(hide ? 0.28 : 1);
  }
  const nearest = lights
    .filter((l) => !l.on)
    .sort(
      (a, b) =>
        Math.hypot(a.x - pos.x, a.z - pos.z) -
        Math.hypot(b.x - pos.x, b.z - pos.z),
    )[0];
  const arrow = nearest
    ? "→↘↓↙←↖↑↗"[
        (8 +
          Math.round(
            ((Math.atan2(nearest.z - pos.z, nearest.x - pos.x) + 0.22) * 4) /
              Math.PI,
          )) %
          8
      ]
    : "✦";
  $("build").disabled = !!win || Math.abs(pos.z) < 2.5;
  $("seed").disabled = !!win;
  $("build").textContent = trees.some((t) => t.position.distanceTo(pos) < 1.3)
    ? "移除樹"
    : trees.length >= 25
      ? "已種滿"
      : "種樹";
  for (let i = 0; i < 900; i += 3) {
    coords[i + 1] = (coords[i + 1] + 10 - (win ? -4 : 1) * dt) % 10;
    coords[i] += dt * Math.sin(i + clock);
  }
  dust.attributes.position.needsUpdate = true;
  particles.material.color.set(win ? 0xffb532 : weather.colors[0]);
  particles.material.size = win ? 0.23 : 0.1;
  lights.forEach(
    (l) =>
      (l.bulb.scale.x = l.bulb.scale.z =
        l.on ? 0.42 : 0.49 + 0.09 * Math.sin(clock * 5)),
  );
  const zoomTarget = rescue.celebrating && !near ? 1.75 : 1;
  cam.zoom = T.MathUtils.damp(cam.zoom, zoomTarget, 4, dt);
  cam.updateProjectionMatrix();
  cam.position.copy(pos).add(new V(6, 21, 26));
  cam.lookAt(pos);
  if (studio.active) {
    cam.zoom = 1;
    cam.updateProjectionMatrix();
    cam.position.copy(studio.focus).add(new V(0, 27, 22));
    cam.lookAt(studio.focus);
  }
  $("score").textContent =
    "第 " +
    night +
    " 夜 ・ " +
    weather.name +
    "　✦ " +
    lights.filter((l) => l.on).length +
    "/6";
  $("hint").textContent = win
    ? blooms[ending].event +
      (trees.length ? " ✦ 已收入夜景冊" : " ✦ 下次種樹收藏")
    : (auto ? "巡遊中 ・ 點地面接手" : "WASD 或點地面") +
      "　靠近青燈點亮它　" +
      arrow;
  if (!win)
    $("hint").textContent +=
      " ｜ " +
      (trees.length
        ? "今夜 " + blooms[trees.at(-1).userData.kind].event
        : "種樹決定結局");
  if (win && rescue.following && !auto)
    $("hint").textContent = "六燈齊明　送小橘回家後換夜";
  lighting(lights, clock, lite || studio.active);
  river(cam, clock, lite || studio.active);
  r.setRenderTarget(rt);
  r.render(scene, cam);
  r.setRenderTarget(null);
  r.render(post, screen);
});
