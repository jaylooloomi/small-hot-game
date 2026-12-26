import * as T from "three";
const $ = (id) => document.getElementById(id);
const r = new T.WebGLRenderer(),
  scene = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 150);
document.body.append(r.domElement);
scene.background = new T.Color(0x0b1326);
const sun = new T.DirectionalLight(0xffedcd, 2);
sun.position.set(6, 12, 5);
scene.add(sun, new T.HemisphereLight(0xc1dbff, 0x987da0, 1.45));
const cube = new T.BoxGeometry(),
  leaf = new T.IcosahedronGeometry(1, 0),
  round = new T.CylinderGeometry(0.75, 1, 1, 12);
function mesh(parent, x, y, z, w, h, d, color, geo = cube, lit = true) {
  const obj = new T.Mesh(
    geo,
    lit
      ? new T.MeshStandardMaterial({ color })
      : new T.MeshBasicMaterial({ color }),
  );
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  parent.add(obj);
  return obj;
}
const V = T.Vector3,
  rand = Math.random,
  pick = (a) => a[Math.floor(rand() * a.length)];
const hero = new T.Group();
scene.add(hero);
mesh(hero, 0, 0.88, 0, 0.43, 0.88, 0.38, 0xfde8c4, round);
mesh(hero, 0, 1.48, 0, 0.32, 0.34, 0.32, 0x372134, leaf);
mesh(hero, 0, 1.75, 0, 0.64, 0.09, 0.64, 0xffbb4e, round);
mesh(hero, 0, 1.88, 0, 0.38, 0.24, 0.38, 0xf99337, round);
mesh(hero, 0, 1.3, 0, 0.38, 0.16, 0.38, 0xe13931, round);
mesh(hero, 0.52, 0.94, 0.1, 0.21, 0.34, 0.21, 0xffdf71, round, false);
const legs = [-1, 1].map((i) =>
  mesh(hero, i * 0.16, 0.28, 0, 0.17, 0.6, 0.2, 0x53435b),
);
const water = mesh(scene, 0, -0.45, 0, 130, 0.3, 130, 0x145572);
const world = new T.Group();
scene.add(world);
let lights = [],
  trees = [],
  ripples = [],
  night = 0,
  weather,
  clock = 0,
  win = 0,
  auto = true,
  near = false,
  goal = null;
const keys = new Set(),
  pos = hero.position;
function tree(x, z) {
  const g = new T.Group();
  world.add(g);
  g.position.set(x, 0, z);
  mesh(g, 0, 1, 0, 0.18, 2, 0.18, 0x764936, round);
  const color = pick(weather.colors);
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
  return g;
}
const climates = [
  { name: "楓火", colors: [0xe55d36, 0xf89b37, 0xbf3844], sky: 0xffcb98 },
  { name: "霜雪", colors: [0x78beca, 0xbbe3fa, 0x59939d], sky: 0xaadfff },
  { name: "花雨", colors: [0xff98ba, 0xef658c, 0xffcbb2], sky: 0xffc3de },
  { name: "流螢", colors: [0x19836f, 0x56af83, 0x35909d], sky: 0x92deff },
];
function reset() {
  world.traverse((o) => o.material?.dispose());
  world.clear();
  trees = [];
  lights = [];
  ripples = [];
  win = 0;
  goal = null;
  night++;
  weather = pick(climates.filter((c) => c !== weather));
  sun.color.set(weather.sky);
  pos.set(-4, 0, -4);
  const box = (...a) => mesh(world, ...a);
  for (const side of [-1, 1]) {
    box(0, -0.5, side * 9, 48, 1, 14, 0x566078);
    for (let x = -22; x <= 22; x += 4) {
      const h = side > 0 ? 1 : 3 + rand() * 4,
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
      for (let j = 0; j < (side > 0 ? 0 : 5); j++)
        box(x, h + j * 0.34, z, 4.1, 0.38, 5.8 - j, 0x263752);
      if (side < 0) box(x + 1, h + 1.5, z, 0.6, 3, 0.65, 0x4e475b);
      for (let y = 1.4; y < h - 0.4; y += 2)
        for (const a of [-1, 1]) {
          const c = rand() < 0.8 ? 0xffbd62 : 0x406685;
          box(x + a, y, side * 9.47, 1, 1.45, 0.1, c, cube, false);
          box(x + a, y, side * 9.38, 0.09, 1.5, 0.1, 0x34293e);
          box(x + a, y + 0.22, side * 9.38, 1, 0.09, 0.1, 0x34293e);
        }
      if (side < 0 && rand() < 0.68) tree(x, side * 8.4);
    }
    for (let x = -23; x <= 23; x++)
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
  for (const x of [-14, 0, 14])
    for (let i = -8; i <= 8; i++)
      box(x, -0.09, i * 0.25, 4, 0.2, 0.235, i % 2 ? 0x98675a : 0xad8063);
  for (let i = 0; i < 100; i++)
    ripples.push(
      box(
        rand() * 54 - 27,
        -0.26,
        rand() * 3.8 - 1.9,
        rand() * 1.6,
        0.02,
        0.06,
        pick([0x398ba6, 0x87dad7, 0xffb666]),
      ),
    );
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
  coords[i] = rand() * 50 - 25;
  coords[i + 1] = rand() * 10;
  coords[i + 2] = rand() * 20 - 10;
}
function toggle(v) {
  auto = v;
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
  } else if (trees.length < 25) trees.push(tree(pos.x, pos.z));
};
onkeydown = (e) => {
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
  goal = ray.ray.intersectPlane(new T.Plane(new V(0, 1, 0)), new V());
}
r.domElement.onpointerdown = point;
r.domElement.onpointermove = (e) => {
  if (e.buttons) point(e);
};
function bridge(x) {
  return Math.round(x / 14) * 14;
}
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
    const target = goal.clone();
    target.clamp(new V(-22, 0, -7), new V(22, 0, 7));
    if (Math.abs(target.z) < 2) {
      target.x = bridge(target.x);
      target.z = Math.sign(pos.z || 1) * 2.1;
    }
    if (goal.distanceTo(pos) < 0.32) {
      goal = null;
      return;
    }
    if (Math.abs(pos.z) < 2)
      target.set(bridge(pos.x), 0, Math.sign(target.z || 1) * 2.2);
    else if (pos.z * target.z <= 0 || Math.abs(target.z) < 2) {
      const x = bridge(pos.x);
      if (Math.abs(pos.x - x) > 0.34) target.set(x, 0, pos.z);
      else target.x = x;
    }
    dir.subVectors(target, pos);
    if (dir.length() < 0.13) {
      goal = null;
      dir.setScalar(0);
    }
  }
  if (dir.length()) {
    hero.rotation.y = Math.atan2(dir.x, dir.z);
    const next = pos.clone().addScaledVector(dir.normalize(), dt * 4);
    if (Math.abs(next.z) < 2 && Math.abs(next.x - bridge(next.x)) > 1.85) {
      if (Math.abs(pos.z) < 2) next.x = pos.x;
      else next.z = pos.z;
    }
    pos.copy(next).clamp(new V(-22, 0, -7), new V(22, 0, 7));
  }
  legs.forEach(
    (o, i) =>
      (o.rotation.x = dir.length()
        ? Math.sin(clock * 11 + i * Math.PI) * 0.55
        : 0),
  );
  for (const l of left)
    if (Math.hypot(l.x - pos.x, l.z - pos.z) < 1.2) {
      l.on = true;
      l.bulb.material.color.set(0xff9035);
      if (lights.every((o) => o.on)) win = clock;
    }
  if (win && clock - win > 5) reset();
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
      fragmentShader: `varying vec2 v; uniform sampler2D tex,atlas;uniform vec2 grid;
void main(){
 vec2 p=v*grid;
 vec3 c=texture2D(tex,(floor(p)+.5)/grid).rgb;
 float b=max(c.r,max(c.g,c.b));
 float id=floor(clamp(pow(b,.35)*14.,0.,15.));
 float ink=texture2D(atlas,(fract(p)+vec2(id,0.))/vec2(16.,1.)).a;
 gl_FragColor=vec4((c*(.29+ink*2.4)+.003)*(1.-.85*dot(v-.5,v-.5)),1.);
 #include <colorspace_fragment>
}`,
    }),
  ),
);
function resize() {
  r.setSize(innerWidth, innerHeight);
  rt.setSize(innerWidth, innerHeight);
  uniforms.grid.value.set(innerWidth, innerHeight).divideScalar(near ? 10 : 5);
  const h = (near ? 4 : 10) * Math.max(1, (0.85 * innerHeight) / innerWidth);
  cam.top = h;
  cam.bottom = -h;
  cam.right = (h * innerWidth) / innerHeight;
  cam.left = -cam.right;
  cam.updateProjectionMatrix();
}
onresize = resize;
resize();
let last = 0;
r.setAnimationLoop((ms) => {
  const dt = Math.min(0.08, (ms - last) / 1000);
  last = ms;
  clock += dt;
  walk(dt);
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
  $("build").disabled = Math.abs(pos.z) < 2.5;
  $("build").textContent = trees.some((t) => t.position.distanceTo(pos) < 1.3)
    ? "移除樹"
    : trees.length >= 25
      ? "已種滿"
      : "種樹";
  ripples.forEach((o, i) => {
    o.position.x += dt * (0.4 + (i % 4) * 0.3);
    if (o.position.x > 27) o.position.x = -27;
  });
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
  cam.position.copy(pos).add(new V(6, 21, 26));
  cam.lookAt(pos);
  $("score").textContent =
    "第 " +
    night +
    " 夜 ・ " +
    weather.name +
    "　✦ " +
    lights.filter((l) => l.on).length +
    "/6";
  $("hint").textContent = win
    ? "六燈齊明 ✦ 即將啟程"
    : (auto ? "巡遊中 ・ 點地面接手" : "WASD 或點地面") +
      "　靠近青燈點亮它　" +
      arrow;
  r.setRenderTarget(rt);
  r.render(scene, cam);
  r.setRenderTarget(null);
  r.render(post, screen);
});
