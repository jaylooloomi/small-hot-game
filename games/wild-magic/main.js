import { weather } from "./weather.js";
import { stream, seedFrom, label, following } from "./seasons.js";
import { valleyAudio } from "./sound.js";
import { phase } from "./seals.js";
import { villageLayout, createVillage } from "./village.js";
import { createMage } from "./mage.js";
import { meadowTexture } from "./meadow.js";
import { habitats } from "./habitats.js";
import { foxEncounter } from "./fox.js";
import * as T from "three";
const $ = (id) => document.getElementById(id),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(54, 1, 0.1, 180),
  r = new T.WebGLRenderer({ antialias: true });
document.body.append(r.domElement);
const sound = valleyAudio($("volume"));
$("book").addEventListener("close", () => sound.pause(false));
onresize = () => {
  r.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  r.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
};
onresize();
const climate = weather(scene);
let seed =
  seedFrom(new URL(location.href).searchParams.get("seed")) ??
  Math.floor(Math.random() * 1000000);
let R = stream(94759),
  foxRandom,
  gardenRandom;
const { sin, cos, PI } = Math,
  V = T.Vector3,
  tau = 2 * PI,
  pick = (a) => a[Math.floor(R() * a.length)];
scene.fog = new T.FogExp2(0xffd6bc, 0.026);
scene.background = scene.fog.color;
const sun = new T.DirectionalLight(0xffdec0, 2.4);
sun.position.set(-24, 28, 14);
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFSoftShadowMap;
sun.castShadow = true;
const res = innerWidth < 700 ? 1024 : 2048;
sun.shadow.mapSize.set(res, res);
Object.assign(sun.shadow.camera, {
  left: -34,
  right: 34,
  top: 34,
  bottom: -34,
  near: 0.1,
  far: 92,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = 0.025;
sun.shadow.bias = -0.00024;
scene.add(sun, new T.HemisphereLight(0xfff3ec, 0x9487ba, 1.22));
const ball = new T.IcosahedronGeometry(1, 1),
  cone = new T.ConeGeometry(1, 1, 10),
  tube = new T.CylinderGeometry(1, 1, 1, 16),
  gem = new T.OctahedronGeometry(),
  ring = new T.TorusGeometry(1, 0.035, 6, 48);
const petal = new T.IcosahedronGeometry(1, 0);
const matte = new T.MeshStandardMaterial({ flatShading: true }),
  lit = (c) => new T.MeshBasicMaterial({ color: c });
function part(parent, g, c, x, y, z, w, h = w, d = w) {
  const m = new T.Mesh(
    g,
    typeof c === "number" ? new T.MeshStandardMaterial({ color: c }) : c,
  );
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}
const hero = new T.Group(),
  pos = hero.position;
scene.add(hero);
const { pose, jewel } = createMage(hero, part, { gem, tube });
const floor = part(scene, tube, 0x7da458, 0, -0.2, 0, 55, 0.4);
floor.receiveShadow = true;
floor.material.map = meadowTexture();
const colors = [0xff825e, 0x70ffff, 0xffdf68, 0xd799ff, 0x92ff86, 0xff91cc],
  names = ["焰", "泉", "日", "星", "森", "夢"];
let world,
  shrines,
  round = 0,
  auto = true,
  target,
  angle = 0.26,
  time = 0,
  delay = 0,
  sky,
  magic = 0,
  zoom = 9;
const batches = new Map(),
  dummy = new T.Object3D();
function plant(g, c, x, y, z, w, h = w, d = w, tilt = 0) {
  if (!batches.has(g)) batches.set(g, []);
  dummy.position.set(x, y, z);
  dummy.scale.set(w, h, d);
  dummy.rotation.set(0, R() * tau, tilt);
  dummy.updateMatrix();
  batches.get(g).push([dummy.matrix.clone(), new T.Color(c)]);
}
function flush() {
  for (const [g, list] of batches) {
    const mesh = new T.InstancedMesh(g, matte, list.length);
    list.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
    });
    mesh.castShadow = g !== petal;
    mesh.receiveShadow = true;
    world.add(mesh);
  }
  batches.clear();
}
const sparks = new T.InstancedMesh(gem, lit(0xffffff), 144);
sparks.frustumCulled = false;
scene.add(sparks);
const sparkColor = new T.Color();
let origin = new V(),
  born = -10;
const garden = habitats(scene, { ball, cone, gem, tube });
let combo = false;
function cast(i, terrain = true) {
  sound.effect("spell", i);
  if (terrain) garden.cast(i, pos, time, names, gardenRandom);
  combo = i !== magic && time - born < 2.5;
  magic = i;
  born = time;
  jewel.getWorldPosition(origin);
  for (let j = 0; j < 144; j++)
    sparks.setColorAt(j, sparkColor.set(R() < 0.3 ? 0xfffeca : colors[i]));
  sparks.instanceColor.needsUpdate = true;
}
const fox = foxEncounter(scene, part, { ball, cone, gem, ring }, colors, names);
const layout = villageLayout();
const village = createVillage(
  scene,
  layout,
  { tube, cone, gem, ring },
  part,
  colors,
  names,
);
let destination,
  path = [],
  night = 0;
const storm = new T.Color(),
  dayColor = new T.Color(),
  nightColor = new T.Color(0x232455);
const glow = document.createElement("canvas");
glow.width = glow.height = 64;
const brush = glow.getContext("2d"),
  gradient = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
gradient.addColorStop(0, "#ffffff");
gradient.addColorStop(0.1, "#fffcc9");
gradient.addColorStop(0.24, "#ffca6d77");
gradient.addColorStop(1, "#ffae3700");
brush.fillStyle = gradient;
brush.fillRect(0, 0, 64, 64);
const lights = new Float32Array(720 * 3);
for (let i = 0; i < 720; i++) {
  const a = i * 2.4,
    d = R() * 33;
  lights.set([d * cos(a), 0.5 + R() ** 2 * 5, d * sin(a)], 3 * i);
}
const field = new T.BufferGeometry();
field.setAttribute("position", new T.BufferAttribute(lights, 3));
const stars = new T.Points(
  field,
  new T.PointsMaterial({
    map: new T.CanvasTexture(glow),
    size: 0.78,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  }),
);
const lantern = new T.PointLight(0xffbd68, 0, 8);
scene.add(stars, lantern);
// Fade obstructing branches by clipping whole instances in the camera corridor.
matte.onBeforeCompile = (shader) => {
  shader.uniforms.walker = { value: pos };
  shader.vertexShader =
    "uniform vec3 walker;\n" +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      "" +
        `#include <project_vertex>
 vec3 center=instanceMatrix[3].xyz;
 vec2 segment=cameraPosition.xz-walker.xz;
 float along=clamp(dot(center.xz-walker.xz,segment)/max(dot(segment,segment),0.01),0.0,1.0);
 if(center.y>0.8 && length(center.xz-walker.xz-along*segment)<2.7)gl_Position=vec4(2.,2.,2.,1.);
 `,
    );
};
const velocity = new V();
let lift = 0;
function reset(value) {
  seed = value ?? (round ? following(seed) : seed);
  R = stream(seed);
  foxRandom = stream(seed, 1);
  gardenRandom = stream(seed, 4);
  climate.reset(seed);
  magic = 0;
  night = 0;
  time = 0;
  $("worldCode").value = label(seed);
  const url = new URL(location.href);
  url.searchParams.set("seed", label(seed));
  $("shareLink").value = url.href;
  $("share").textContent = "複製連結";
  fox.clear();
  velocity.set(0, 0, 0);
  lift = 0;
  if (world) {
    scene.remove(world);
    world.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.material && o.material !== matte) o.material.dispose();
    });
  }
  world = new T.Group();
  scene.add(world);
  round++;
  garden.clear();
  combo = false;
  delay = 0;
  born = -10;
  target = null;
  pos.set(0, 0, 6);
  sky = pick([0xffc89f, 0xa1def0, 0xe2b5ea, 0x94acde]);
  floor.material.color.set(pick([0x84ae61, 0x689f77, 0x98ad54]));
  const leaves = pick([
    [0x277b61, 0x539f50, 0xb6c846],
    [0xb54a36, 0xe58035, 0xffba40],
    [0xbd6192, 0xf68699, 0x577f70],
  ]);
  for (let j = 0; j < 470; j++) {
    let a = R() * tau,
      b = R() * 45 + 3,
      x = b * cos(a),
      z = b * sin(a),
      h = 2 + R() * 5;
    if (b > 39) {
      plant(cone, 0x665582, x, 3, z, 7, h * 5);
      continue;
    }
    if (b < 24 || (b < 31 && Math.abs(sin(a * 5)) < 0.46)) continue;
    if (layout.towers.some((t) => Math.hypot(x - t.p.x, z - t.p.z) < 5))
      continue;
    plant(ball, 0x476b41, x, 0.01, z, 1.7, 0.04);
    plant(tube, 0x633f36, x, h * 0.3, z, 0.18, h * 0.6);
    let c = pick(leaves);
    if (R() < 0.45)
      for (let k = 0; k < 3; k++)
        plant(
          cone,
          c,
          x,
          h * (0.45 + k * 0.22),
          z,
          h * (0.33 - k * 0.055),
          h * 0.63,
        );
    else
      for (let k = 0; k < 5; k++)
        plant(
          ball,
          c,
          x + sin(k * 2) * 0.84,
          h * 0.68 + R() * 1.7,
          z + cos(k * 2) * 0.84,
          1.45,
          1.65,
        );
  }
  for (let j = 0; j < 6500; j++) {
    let x = R() * 70 - 35,
      z = R() * 70 - 35,
      b = Math.hypot(x, z);
    if (
      b > 22 &&
      layout.towers.some((t) => Math.hypot(x - t.p.x, z - t.p.z) < 3.4)
    )
      continue;
    if (Math.abs(b - 14) < 1.45 || Math.abs(x) < 1.5) continue;
    plant(
      cone,
      pick([0x568442, 0x98c843, 0xbadb66]),
      x,
      0.16,
      z,
      0.08,
      0.2 + R() * 0.46,
      0.08,
      R() - 0.5,
    );
    if (R() < 0.25) {
      const h = 0.23 + R() * 0.33,
        c = pick([0xffcc35, 0xfaf4e9, 0xff785f, 0xba8fff]);
      plant(tube, 0x54832b, x, h / 2, z, 0.016, h);
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5;
        plant(petal, c, x + cos(a) * 0.074, h, z + sin(a) * 0.074, 0.078, 0.05);
      }
      plant(petal, 0xffcc47, x, h + 0.034, z, 0.061, 0.05);
    }
  }
  for (let j = 0; j < 320; j++) {
    let a = j * 0.12,
      b = 14 + R() * 1.8 - 0.9;
    plant(ball, 0xdaa976, b * cos(a), 0, b * sin(a), 0.72, 0.055, 0.53);
  }
  village.reset(stream(seed, 5));
  destination = null;
  R = stream(seed, 6);
  shrines = colors.map((c, i) => {
    let a = (i * PI) / 3 + R() * 0.23,
      b = 13 + R() * 2,
      x = b * sin(a),
      z = -b * cos(a);
    for (let k = 0; k < 3; k++)
      plant(tube, 0x65506a, x, 0.12 + k * 0.25, z, 1.3 - k * 0.22, 0.25);
    const stone = part(world, gem, lit(c), x, 2, z, 0.52, 1, 0.52);
    const halo = part(world, ring, lit(c), x, 2, z, 1.28);
    const beam = part(
      world,
      tube,
      new T.MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
      x,
      6,
      z,
      0.17,
      12,
    );
    return { stone, halo, beam, p: new V(x, 0, z), i, done: false, order: R() };
  });
  flush();
}
reset();
let down,
  keys = {};
const canvas = r.domElement;
canvas.onpointerdown = (e) => {
  down = [e.clientX, e.clientY, angle];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (down) angle = down[2] - (e.clientX - down[0]) * 0.008;
};
canvas.onwheel = (e) =>
  (zoom = T.MathUtils.clamp(zoom + e.deltaY * 0.01, 5, 21));
canvas.onpointerup = (e) => {
  if (!down) return;
  let tap = Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8;
  down = null;
  if (!tap) return;
  const ray = new T.Raycaster();
  ray.setFromCamera(
    {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: 1 - (e.clientY / innerHeight) * 2,
    },
    cam,
  );
  const hit = ray.intersectObject(floor)[0];
  if (hit) {
    auto = false;
    target = hit.point.setY(0).clampLength(0, 33);
  }
};
onkeydown = (e) => (keys[e.key.toLowerCase()] = true);
onkeyup = (e) => (keys[e.key.toLowerCase()] = false);
onblur = () => (keys = {});
$("auto").onclick = () => {
  auto = !auto;
  target = null;
};
function manualSpell(i) {
  auto = false;
  target = null;
  if (village.inside && village.inside.step < 2) {
    const step = village.inside.step;
    sound.effect(village.cast(i, time));
    if (village.inside.step > step) cast(i, false);
    return;
  }
  if (!village.inside) climate.activate(i, pos, angle);
  const bonded = fox.cast(i, pos);
  if (bonded) sound.effect("bond");
  cast(i, !bonded);
}
$("quest").onclick = () => {
  if (!fox.active) return;
  auto = false;
  if (Math.hypot(pos.x - fox.point.x, pos.z - fox.point.z) <= 3)
    manualSpell(fox.element);
  else target = fox.point;
};
names.forEach((name, i) => {
  const button = document.createElement("button");
  button.textContent = name;
  button.title = i + 1 + " · " + name + "之術";
  button.style.borderColor = "#" + colors[i].toString(16);
  button.onclick = () => manualSpell(i);
  $("spells").append(button);
});
addEventListener("keydown", (e) => {
  if (!$("book").open && !$("world").open && !e.repeat && /^[1-6]$/.test(e.key))
    manualSpell(+e.key - 1);
});
$("next").onclick = () => reset();
$("weather").onclick = () => {
  $("worldCode").value = label(seed);
  $("share").textContent = "複製本輪連結";
  $("shareLink").hidden = true;
  $("weatherList").replaceChildren(
    ...climate.entries().map((text) => {
      const entry = document.createElement("div");
      entry.textContent = text;
      return entry;
    }),
  );
  sound.pause(true);
  $("world").showModal();
};
$("world").onclose = () => sound.pause(false);
$("loadWorld").onsubmit = (e) => {
  e.preventDefault();
  const value = seedFrom($("worldCode").value);
  if (value === null) return;
  auto = true;
  angle = 0.26;
  zoom = 9;
  keys = {};
  hero.rotation.y = 0;
  reset(value);
  $("world").close();
};
$("share").onclick = async () => {
  const field = $("shareLink");
  try {
    await navigator.clipboard.writeText(field.value);
    $("share").textContent = "已複製";
  } catch {
    field.hidden = false;
    field.select();
    $("share").textContent = "請複製下方網址";
  }
};
const radar = $("radar"),
  ctx = radar.getContext("2d");
function dot(x, z, c, r) {
  ctx.beginPath();
  ctx.arc(
    60 + 2 * (x * cos(angle) - z * sin(angle)),
    60 + 2 * (x * sin(angle) + z * cos(angle)),
    r,
    0,
    tau,
  );
  ctx.fillStyle = c;
  ctx.fill();
}
radar.onclick = (e) => {
  let x = e.offsetX - 60,
    y = e.offsetY - 60;
  target = [...shrines, ...layout.towers]
    .map((s) => s.p)
    .sort(
      (a, b) =>
        a.distanceToSquared(
          new V(
            (x * cos(angle) + y * sin(angle)) / 2,
            0,
            (y * cos(angle) - x * sin(angle)) / 2,
          ),
        ) -
        b.distanceToSquared(
          new V(
            (x * cos(angle) + y * sin(angle)) / 2,
            0,
            (y * cos(angle) - x * sin(angle)) / 2,
          ),
        ),
    )[0];
  auto = false;
};
$("tower").onclick = () => {
  const sites = village.chambers.filter(
    (c) => c.step < 2 && c !== village.inside,
  );
  const nearest = sites.sort(
    (a, b) =>
      a.tower.p.distanceToSquared(pos) - b.tower.p.distanceToSquared(pos),
  )[0];
  auto = false;
  target = nearest?.tower.p ?? new V();
};
$("hint").onclick = () => {
  $("entries").replaceChildren(
    ...garden.entries(names).map((text) => {
      const el = document.createElement("div");
      el.textContent = text;
      return el;
    }),
  );
  sound.pause(true);
  $("book").showModal();
};
let prev = performance.now();
r.setAnimationLoop((now) => {
  const dt = Math.min(0.08, (now - prev) / 1000);
  prev = now;
  if ($("book").open || $("world").open) return;
  time += dt;
  night = T.MathUtils.damp(night, village.night ? 1 : 0, 2, dt);
  const conditions = climate.update(dt, pos, village.inside);
  $("weather").textContent = climate.text;
  const rain = conditions.index === 0 ? conditions.intensity : 0;
  scene.fog.density = 0.026 + 0.012 * conditions.intensity;
  scene.background.lerp(
    dayColor
      .set(sky)
      .lerp(storm.set(conditions.color), conditions.intensity * 0.82)
      .lerp(nightColor, night),
    dt * 2,
  );
  floor.material.roughness = 1 - 0.64 * rain;
  sun.intensity = (2.4 - night * 1.83) * (1 - rain * 0.54);
  sun.color.set(0xffdec0).lerp(nightColor, night * 0.75);
  stars.visible = night > 0.03;
  stars.rotation.y = time * 0.04;
  stars.position.y = 0.28 * sin(time * 1.7);
  lantern.position.copy(pos);
  lantern.position.y += 2.7;
  lantern.intensity = night * 18;
  stars.material.opacity = night;
  let left = shrines.filter((s) => !s.done).sort((a, b) => a.order - b.order);
  if (!left.length && auto) {
    delay += dt;
    if (delay > 3) return reset();
  } else delay = 0;
  let dir = new V(+!!keys.d - !!keys.a, 0, +!!keys.s - !!keys.w);
  if (dir.length()) {
    auto = false;
    target = null;
    dir.applyAxisAngle(new V(0, 1, 0), angle);
  }
  if (auto) target = left[0]?.p;
  if (target === fox.point && !fox.active) target = null;
  if (destination !== target) {
    destination = target;
    path = target ? layout.route(pos, target) : [];
  }
  if (target) {
    if (
      path.length > 1 &&
      Math.hypot(path[0].x - pos.x, path[0].z - pos.z) < 0.12
    )
      path.shift();
    dir.subVectors(path[0], pos).setY(0);
  }
  if (target === fox.point && path.length === 1)
    dir.setLength(Math.max(0, dir.length() - 2.1));
  const surface = garden.surface(pos);
  const speed =
    (auto ? 3 : fox.friend ? 8 : 6) *
    (surface === 1 ? 1.65 : surface === 3 ? 1.4 : 1);
  if (dir.length() > 0.09) {
    const diff = Math.atan2(dir.x, dir.z) - hero.rotation.y;
    hero.rotation.y +=
      Math.atan2(sin(diff), cos(diff)) * (1 - Math.exp(-dt * 14));
    const speedLimit = target
      ? Math.min(speed, dir.length() / Math.max(dt, 0.001))
      : speed;
    dir.normalize().multiplyScalar(speedLimit);
  } else dir.set(0, 0, 0);
  if (surface === 1 && !target) velocity.lerp(dir, 1 - Math.exp(-dt * 4));
  else velocity.copy(dir);
  const oldX = pos.x,
    oldZ = pos.z;
  const steps = Math.max(1, Math.ceil((velocity.length() * dt) / 0.22));
  for (let i = 0; i < steps; i++) {
    pos
      .addScaledVector(velocity, dt / steps)
      .setY(0)
      .clampLength(0, 33);
    layout.collide(pos);
  }
  lift = T.MathUtils.damp(lift, surface === 3 ? 1.9 : 0, 5, dt);
  pos.y = lift + 0.012;
  const actualSpeed =
    Math.hypot(pos.x - oldX, pos.z - oldZ) / Math.max(dt, 0.001);
  pose(
    dt,
    time,
    actualSpeed,
    time - born,
    colors[magic],
    lift > 0.1 || surface === 1,
  );

  for (const s of shrines) {
    s.stone.rotation.y = time;
    s.halo.rotation.y = time * 0.72;
    s.stone.position.y = 2 + 0.23 * sin(time * 2 + s.i);
    if (!s.done && Math.hypot(pos.x - s.p.x, pos.z - s.p.z) < 1.9) {
      s.done = true;
      fox.start(pos, time, foxRandom);
      s.beam.visible = false;
      s.stone.material.color.set(0xffffff);
      cast(s.i);
      s.halo.rotation.x = PI / 2;
    }
  }
  const quest = fox.update(pos, time, dt);
  $("quest").hidden = !quest;
  $("quest").textContent = quest;
  $("quest").disabled = !fox.active;
  if (target === fox.point && fox.active) {
    const yaw = Math.atan2(pos.x - fox.point.x, pos.z - fox.point.z);
    const delta = yaw + 1.08 - angle;
    if (Math.hypot(pos.x - fox.point.x, pos.z - fox.point.z) > 1)
      angle += Math.atan2(sin(delta), cos(delta)) * (1 - Math.exp(-dt * 6));
  }
  const age = time - born;
  if (age < 0.32) jewel.getWorldPosition(origin);
  const t = Math.max(0, age - 0.26);
  sparks.count = t < 2.5 ? 144 : 95;
  const m = dummy;
  m.rotation.set(0, 0, 0);
  for (let j = 0; j < sparks.count; j++) {
    let a = j * 2.4 + t * (magic + 1),
      u = j / 144,
      b = t * (1 + u * 2);
    if (t < 2.5) {
      let h = [
        6 * t - 3 * t * t,
        9 * t - 5 * t * t,
        0.3,
        5 - t * 2,
        u * 3,
        t * 2,
      ][magic];
      if (combo) {
        b = t * 4;
        h = 2 + sin(a * 3) * 1.4;
        sparks.setColorAt(j, sparkColor.setHSL(j / 144, 1, 0.65));
      } else if (magic === 3) b = 5 * u * Math.min(1, t * 2);
      m.position.set(
        origin.x + b * cos(a),
        Math.max(0.1, h + u * Math.min(1, 3 * t) + origin.y * Math.exp(-t * 2)),
        origin.z + b * sin(a),
      );
      m.scale
        .set(0.09, 0.09 + (magic % 2) * 0.12, 0.09)
        .multiplyScalar((1 - t / 2.5) * Math.min(1, t * 6));
    } else {
      m.scale.setScalar(0.034);
      m.position.set(
        17 * sin(j * 74 + time * 0.04),
        1.6 + sin(time + j),
        17 * cos(j * 32 + time * 0.03),
      );
    }
    if (t >= 2.5) sparks.setColorAt(j, sparkColor.set(0xffef85));
    m.updateMatrix();
    sparks.setMatrixAt(j, m.matrix);
  }
  sparks.instanceMatrix.needsUpdate = true;
  if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
  ctx.clearRect(0, 0, 120, 120);
  for (const s of shrines)
    dot(
      s.p.x,
      s.p.z,
      s.done ? "#ffffff44" : "#" + colors[s.i].toString(16),
      target === s.p ? 7 + sin(time * 6) : 5,
    );
  if (fox.active) {
    dot(fox.point.x, fox.point.z, "#ffda68", 7 + sin(time * 6));
    dot(fox.point.x, fox.point.z, "#773021", 3);
  }
  for (const c of village.chambers) {
    const p = c.tower.p;
    dot(p.x, p.z, c.step === 2 ? "#66ffba" : "#ffd979", target === p ? 6 : 4);
    dot(p.x, p.z, "#30213b", 2);
  }
  dot(pos.x, pos.z, "white", 3);
  cam.position.set(
    pos.x + zoom * sin(angle),
    lift + zoom * (auto ? 0.86 : 0.66),
    pos.z + zoom * cos(angle),
  );
  const focus =
    target === fox.point
      ? Math.max(
          0,
          1 - Math.hypot(pos.x - fox.point.x, pos.z - fox.point.z) / 7,
        ) * 0.68
      : 0;
  cam.lookAt(
    pos.x + (fox.point.x - pos.x) * focus,
    1.25 + lift,
    pos.z + (fox.point.z - pos.z) * focus,
  );
  $("tower").textContent = village.update(pos, cam.position, time);
  const solving = village.inside && village.inside.step < 2;
  $("tower").disabled = !!solving;
  $("status").textContent =
    "第 " +
    round +
    " 輪　✧　" +
    (6 - left.length) +
    " / 6　" +
    (left.length
      ? combo && t < 2.5
        ? "虹光共鳴！"
        : surface === 1
          ? "冰面滑行"
          : surface === 3
            ? "浮空飛行"
            : names[magic] + "之術"
      : auto
        ? "星河重生"
        : "六壇全亮");
  $("auto").textContent = auto ? "Ⅱ 接手探索" : "▷ 自動巡遊";
  const hint = garden.update(time, pos, names);
  $("hint").textContent = solving ? village.clue(time) : hint;
  const inside = village.inside;
  const beat = solving ? phase(inside, time) : -1;
  const cue = inside
    ? beat < 0
      ? ""
      : inside.kind === 1
        ? "echo" + inside.clues[beat]
        : inside.kind === 3
          ? "clock"
          : ""
    : fox.active
      ? "fox"
      : "";
  const dx = fox.point.x - pos.x,
    dz = fox.point.z - pos.z;
  sound.update({
    rain,
    night,
    inside,
    speed: actualSpeed,
    surface,
    height: lift,
    cue,
    pan: (dx * cos(angle) - dz * sin(angle)) / Math.max(1, Math.hypot(dx, dz)),
  });
  r.render(scene, cam);
});
