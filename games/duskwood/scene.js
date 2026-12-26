import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cells, random } from './rules.js';
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(38, 1, 0.1, 70);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
const canvas = renderer.domElement;
document.body.prepend(canvas);
const orbit = new OrbitControls(camera, canvas);
orbit.enablePan = false;
orbit.enableDamping = true;
orbit.minPolarAngle = 0.24;
orbit.maxPolarAngle = 1.15;
orbit.minAzimuthAngle = -0.9;
orbit.maxAzimuthAngle = 0.9;
function resize() {
  const a = innerWidth / innerHeight;
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = a;
  camera.updateProjectionMatrix();
  const d = Math.max(1, 1.04 / a);
  orbit.target.set(0, 0, a < 1 ? 0 : -0.85);
  camera.position.set(0, 12 * d, 10.5 * d - 1);
  orbit.minDistance = 7;
  orbit.maxDistance = 23 * d;
  orbit.update();
}
resize();
window.addEventListener('resize', resize);
const gold = 0xd5a156,
  blue = 0x38dfff,
  red = 0xff4935,
  rand = random(89);
function add(parent, obj, x = 0, y = 0, z = 0) {
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
const group = (...args) => add(args[0], new T.Group(), ...args.slice(1));
const mat = (color, opts) =>
  new T.MeshStandardMaterial({ color, roughness: 0.54, ...opts });
const lit = (color) => new T.MeshBasicMaterial({ color });
const brass = mat(gold, { metalness: 0.52, roughness: 0.29 });
const coal = mat(0x1d1420),
  materials = new Map();
const sphere = new T.SphereGeometry(1, 24, 16),
  cube = new T.BoxGeometry(),
  gem = new T.OctahedronGeometry();
function part(parent, geo, m, x, y, z, w = 1, h = 1, d = 1) {
  if (typeof m === 'number') {
    if (!materials.has(m)) materials.set(m, mat(m));
    m = materials.get(m);
  }
  const obj = add(parent, new T.Mesh(geo, m), x, y, z);
  obj.scale.set(w, h, d);
  obj.castShadow = obj.receiveShadow = !m.isMeshBasicMaterial && !m.transparent;
  return obj;
}
const box = (p, m, ...a) => part(p, cube, m, ...a),
  ball = (p, m, ...a) => part(p, sphere, m, ...a);
const cylinder = (p, m, x, y, z, r, h, b = r) =>
  part(p, new T.CylinderGeometry(r, b, h, 24), m, x, y, z);
function texture(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const wood = texture(1024, 256, (g) => {
  g.fillStyle = '#63331f';
  g.fillRect(0, 0, 1024, 256);
  for (let j = 0; j < 2600; j++) {
    const y = rand() * 256,
      x = rand() * 1300 - 300;
    g.strokeStyle = rand() < 0.5 ? '#14050a33' : '#ffa55b24';
    g.beginPath();
    for (let k = x; k < x + 320; k += 5)
      g.lineTo(k, y + 3 * Math.sin(k * 0.018 + y * 0.06) + rand());
    g.stroke();
  }
});
const oak = mat(0xffffff, { map: wood, bumpMap: wood, bumpScale: 0.15 });
for (let i = -8; i <= 8; i++) box(scene, oak, 0, -0.64, i * 2, 35, 0.34, 1.984);
box(scene, coal, 0, -0.3, 0, 9.8, 0.33, 7.8);
box(scene, brass, 0, -0.16, 0, 9.72, 0.12, 7.72);
box(scene, oak, 0, -0.09, 0, 9.65, 0.2, 7.65);
for (const s of [-1, 1]) {
  box(scene, brass, 0, 0.025, s * 3.57, 9.3, 0.05, 0.046);
  box(scene, brass, s * 4.57, 0.025, 0, 0.046, 0.05, 7.2);
  for (const j of [-1, 1])
    box(scene, brass, s * 4.65, 0.05, j * 3.65, 0.19, 0.06, 0.19).rotation.y =
      0.785;
}
const grass = texture(256, 256, (g) => {
  g.fillStyle = '#adbbaf';
  g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 16000; j++) {
    g.fillStyle = rand() < 0.5 ? '#15261a55' : '#f5ffcc44';
    g.fillRect(rand() * 256, rand() * 256, 1 + rand() * 3, rand() * 10);
  }
});
const tileGeo = new RoundedBoxGeometry(0.977, 0.16, 0.977, 2, 0.04);
const tiles = cells.map((i) =>
  part(
    scene,
    tileGeo,
    mat(0xffffff, { map: grass, bumpMap: grass, bumpScale: 0.13 }),
    (i % 9) - 4,
    0.01,
    Math.floor(i / 9) - 3,
  ),
);
const rim = new T.EdgesGeometry(new T.PlaneGeometry(0.91, 0.91));
const marks = tiles.map((t) => {
  const m = add(
    t,
    new T.LineSegments(rim, new T.LineBasicMaterial()),
    0,
    0.09,
    0,
  );
  m.rotation.x = -Math.PI / 2;
  return m;
});
const halo = texture(128, 128, (g) => {
  const l = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, a] of [
    [0, 1],
    [0.16, 0.52],
    [0.5, 0.12],
    [1, 0],
  ])
    l.addColorStop(r, 'rgba(255,255,255,' + a + ')');
  g.fillStyle = l;
  g.fillRect(0, 0, 128, 128);
});
function glow(p, color, x, y, z, size) {
  const sprite = add(
    p,
    new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
    x,
    y,
    z,
  );
  sprite.scale.setScalar(size);
  return sprite;
}
// Radial stained glass, with individually leaded panes.
const glass = texture(1024, 512, (g) => {
  g.translate(512, 512);
  g.lineWidth = 6;
  g.strokeStyle = '#3c241d';
  const point = (r, a) => [r * Math.cos(a), -r * Math.sin(a)];
  for (let k = 0; k < 6; k++)
    for (let j = 0; j < 24; j++) {
      const a = (j * Math.PI) / 24,
        b = a + Math.PI / 24,
        r = k * 84;
      g.fillStyle =
        k === 5
          ? '#ffcf56'
          : k < 2
            ? '#ffbd32'
            : ['#198eb5', '#51c5ce', '#8bd6e4', '#b9efe0'][
                Math.floor(rand() * 4)
              ];
      g.beginPath();
      for (const [d, t] of [
        [r, a],
        [r + 84, a],
        [r + 84, b],
        [r, b],
      ])
        g.lineTo(...point(d, t));
      g.closePath();
      g.fill();
      g.stroke();
    }
  g.fillStyle = '#ffe388';
  g.beginPath();
  for (let j = 0; j <= 24; j++)
    g.lineTo(...point(j % 2 ? 168 : j % 4 ? 310 : 423, (j * Math.PI) / 24));
  g.fill();
  g.stroke();
  for (const r of [151, 123, 71]) {
    g.fillStyle = r === 123 ? '#e8790e' : '#ffdb41';
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.fill();
    g.stroke();
  }
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 80000; i++) {
    g.fillStyle = '#ffffff21';
    g.fillRect(rand() * 1024 - 512, -rand() * 512, 3, 3);
  }
});
const arch = group(scene, 0, 0.05, -3.78);
arch.rotation.x = -0.38;
part(arch, new T.CircleGeometry(3.42, 96, 0, Math.PI), oak, 0, 0, -0.12);
part(
  arch,
  new T.PlaneGeometry(6.6, 3.3),
  new T.MeshBasicMaterial({ map: glass, transparent: true }),
  0,
  1.65,
  0,
);
part(
  arch,
  new T.TorusGeometry(3.32, 0.106, 12, 96, Math.PI),
  brass,
  0,
  0,
  0.01,
);
glow(arch, 0xffaa21, 0, 0.4, 0.3, 4);
const sky = add(scene, new T.HemisphereLight(0xc2dcff, 0xff9862, 0.9));
const sun = add(scene, new T.DirectionalLight(0xffdda9, 1.65), -5, 10, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
Object.assign(sun.shadow.camera, { left: -9, right: 9, bottom: -9, top: 9 });
sun.shadow.normalBias = 0.018;
add(scene, new T.PointLight(0xffad46, 27, 8), 0, 2, -3);
const candles = [],
  potions = [];
for (const s of [-1, 1]) {
  const tint = s < 0 ? blue : red;
  const jar = group(scene, s * 5.49, -0.46, -3.31);
  const clear = mat(0xc7efff, {
    transparent: true,
    opacity: 0.19,
    roughness: 0.08,
  });
  ball(jar, clear, 0, 1, 0, 1, 1, 1);
  cylinder(jar, clear, 0, 1.94, 0, 0.45, 0.48);
  cylinder(jar, oak, 0, 2.22, 0, 0.43, 0.39);
  cylinder(jar, brass, 0, 2.09, 0, 0.5, 0.105);
  const liquid = group(jar, 0, 0.13, 0);
  ball(
    liquid,
    mat(tint, { emissive: tint, emissiveIntensity: 0.62, roughness: 0.15 }),
    0,
    0.63,
    0,
    0.91,
    0.69,
    0.91,
  );
  glow(jar, tint, 0, 1, 0.43, 3.15);
  potions.push(liquid);
  add(scene, new T.PointLight(tint, 9, 5), s * 5.16, 1.24, -2.86);
  for (let k = 0; k < 3; k++) {
    const p = group(scene, s * (5.4 + k * 0.49), -0.46, (k % 2) - 0.79),
      h = [1.3, 0.85, 1.75][k];
    cylinder(p, brass, 0, 0.08, 0, 0.32, 0.16);
    cylinder(p, 0xf4c68c, 0, h / 2, 0, 0.21, h);
    cylinder(p, coal, 0, h, 0, 0.022, 0.2);
    candles.push(ball(p, lit(0xffeb99), 0, h + 0.19, 0, 0.074, 0.21, 0.074));
    glow(p, 0xff8a29, 0, h + 0.19, 0, 1.75);
  }
  add(scene, new T.PointLight(0xff8b31, 12, 5), s * 5.45, 1.38, 0);
  for (let k = 0; k < 2; k++) {
    const die = group(scene, s * (5.53 + k * 0.7), -0.06, 2.27 - k * 0.76);
    die.rotation.y = s * 0.46 + k;
    part(die, new RoundedBoxGeometry(0.76, 0.76, 0.76, 3, 0.1), coal, 0, 0, 0);
    for (let j = -1; j <= 1; j++)
      for (const a of [-1, 1]) {
        if (j || k)
          ball(die, brass, j * 0.21, 0.38, a * 0.21, 0.054, 0.014, 0.054);
        ball(die, brass, j * 0.21, j * 0.21, 0.38, 0.054, 0.054, 0.014);
      }
    if (!k) ball(die, brass, 0, 0.38, 0, 0.054, 0.014, 0.054);
  }
}
const models = new Map();
for (const type of [1, 2, 3, 4, 7, 8]) {
  const p = new T.Group();
  models.set(type, p);
  if (type === 1) {
    cylinder(p, oak, 0, 0.23, 0, 0.1, 0.46);
    for (let k = 0; k < 4; k++)
      cylinder(
        p,
        [0x144439, 0x206049, 0x32835a, 0x62ad73][k],
        0,
        0.49 + k * 0.25,
        0,
        0.01,
        0.77,
        0.5 - 0.079 * k,
      );
  } else if (type === 2) {
    for (let k = 0; k < 3; k++)
      for (const s of [-1, 1])
        part(
          p,
          new RoundedBoxGeometry(0.45, 0.24, 0.6, 2, 0.035),
          [0x62565a, 0x887c71, 0x787269][k],
          s * 0.24,
          0.12 + 0.25 * k,
          0,
        );
    box(p, 0x56733a, 0, 0.75, 0, 0.91, 0.05, 0.59);
  } else if (type === 3) {
    for (let k = 0; k < 8; k++)
      ball(
        p,
        0x59403a,
        0.32 * Math.sin(k * 0.785),
        0.09,
        0.32 * Math.cos(k * 0.785),
        0.14,
        0.12,
        0.14,
      );
    for (let k = 0; k < 5; k++)
      part(
        p,
        gem,
        lit(k ? 0xff9922 : 0xffeb6f),
        Math.sin(k * 3) * 0.16,
        0.28,
        Math.cos(k * 3) * 0.1,
        0.15,
        k ? 0.25 : 0.46,
        0.15,
      );
    glow(p, 0xff7022, 0, 0.41, 0, 1.81);
  } else if (type === 8) {
    part(p, new T.TorusGeometry(0.46, 0.05, 8, 32), lit(0x84ffff), 0, 0.51, 0);
    glow(p, blue, 0, 0.51, 0, 1.6);
  } else {
    const color = type === 4 ? 0x54ffef : 0xffbf26;
    part(
      p,
      gem,
      mat(color, { emissive: color, emissiveIntensity: 0.6 }),
      0,
      0.45,
      0,
      0.22,
      0.4,
      0.22,
    );
    glow(p, color, 0, 0.45, 0, 1.45);
  }
}
function pawn(team, mage) {
  const p = new T.Group(),
    color = team ? red : blue,
    cloth = mat(team ? 0xb11429 : 0x12549c),
    light = lit(color);
  cylinder(p, brass, 0, 0.067, 0, 0.34, 0.13, 0.39);
  cylinder(p, light, 0, 0.15, 0, 0.32, 0.05);
  cylinder(p, cloth, 0, 0.36, 0, 0.19, 0.4, 0.3);
  ball(p, cloth, 0, 0.73, 0, 0.32, 0.32, 0.31);
  ball(p, coal, 0, 0.71, 0.15, 0.27, 0.21, 0.19);
  for (const s of [-1, 1]) {
    ball(p, lit(0xffed87), s * 0.095, 0.73, 0.336, 0.028, 0.057, 0.02);
    ball(p, brass, s * 0.24, 0.49, 0, 0.105, 0.118, 0.12);
  }
  cylinder(p, brass, 0, 0.51, 0, 0.225, 0.057);
  if (mage) {
    cylinder(p, cloth, 0, 1.12, 0, 0.02, 0.62, 0.345);
    cylinder(p, brass, 0, 0.89, 0, 0.4, 0.038);
    cylinder(p, oak, 0.34, 0.53, 0.18, 0.035, 0.91);
    part(p, gem, light, 0.34, 1, 0.18, 0.1, 0.2, 0.1);
    glow(p, color, 0.34, 1, 0.18, 0.66);
  } else {
    cylinder(p, brass, 0, 0.92, 0, 0.21, 0.23, 0.35);
    box(p, brass, 0, 0.85, 0.31, 0.061, 0.31, 0.07);
    ball(p, cloth, 0, 1.12, -0.09, 0.063, 0.18, 0.25);
    part(p, gem, 0xe2ebff, 0.36, 0.77, 0.21, 0.087, 0.43, 0.052);
    box(p, brass, 0.36, 0.48, 0.21, 0.27, 0.05, 0.09);
    ball(p, cloth, -0.29, 0.39, 0.19, 0.21, 0.24, 0.085);
    box(p, brass, -0.29, 0.39, 0.275, 0.046, 0.3, 0.04);
  }
  return p;
}
const pieces = [pawn(0, 0), pawn(0, 1), pawn(1, 0), pawn(1, 1)];
pieces.forEach((p) => scene.add(p));
const props = new Map(),
  flames = [0, 1, 2].map(() => add(scene, new T.PointLight(0xff7824, 0, 3.4)));
const sparks = new T.BufferGeometry(),
  dust = Array.from({ length: 155 }, () => [
    rand() * 14 - 7,
    rand() * 4,
    rand() * 9 - 5,
  ]);
const coords = new T.Float32BufferAttribute(dust.flat(), 3);
sparks.setAttribute('position', coords);
const motes = add(
  scene,
  new T.Points(
    sparks,
    new T.PointsMaterial({
      color: 0xffcc59,
      size: 0.054,
      transparent: true,
      opacity: 0.78,
    }),
  ),
);
let climate = 0;
const bolt = add(
  scene,
  new T.Line(
    new T.BufferGeometry().setFromPoints(
      Array.from(
        { length: 18 },
        (_, i) => new T.Vector3(i ? (rand() - 0.5) * 0.45 : 0, i * 0.28, 0),
      ),
    ),
    new T.LineBasicMaterial({ color: 0xe5fcff }),
  ),
);
const flash = add(scene, new T.PointLight(0x89baff, 0, 4));
let flashTime = 0;
export function lightning(i) {
  bolt.position.copy(tiles[i].position);
  flash.position.copy(bolt.position);
  flash.position.y = 1.65;
  flashTime = performance.now() + 330;
}
const orb = glow(scene, blue, 0, 0, 0, 1);
const burst = glow(scene, 0xffed95, 0, 0, 0, 2);
const palettes = [0x40865b, 0x476990, 0xa47c43, 0x635084];
export function sync(s, seed, options, selected) {
  const rng = random(seed);
  climate = seed % 4;
  sky.color.set([0xd3ffec, 0x85bfff, 0xffcc77, 0xb496ff][climate]);
  motes.material.color.set([0xffed65, 0xfaffff, 0xff9627, 0xe3aeff][climate]);
  motes.material.size = [0.049, 0.071, 0.066, 0.045][climate];
  let lights = 0;
  for (const i of cells) {
    const tile = tiles[i],
      item = s.terrain.get(i),
      danger = s.danger.includes(i),
      mark = marks[i];
    tile.material.color
      .set(danger ? 0xaf54bf : palettes[seed % 4])
      .multiplyScalar(0.81 + rng() * 0.48);
    mark.visible = options.has(i) || danger || i === selected;
    mark.material.color.set(
      i === selected ? gold : (options.get(i) ?? 0xff97ff),
    );
    tile.material.emissive
      .set(options.get(i) ?? (danger ? 0xaa26ce : 0))
      .multiplyScalar(0.16);
    const old = props.get(i);
    if (old?.type !== item) {
      if (old) {
        scene.remove(old.p);
        props.delete(i);
      }
      if (item) {
        const p = models.get(item).clone();
        scene.add(p);
        p.position.copy(tile.position);
        p.position.y = 0.1;
        if (item === 2 && i % 2) p.rotation.y = Math.PI / 2;
        props.set(i, { type: item, p });
      }
    }
    if (item === 3 && lights < 3) {
      const l = flames[lights++];
      l.position.copy(tile.position);
      l.position.y = 0.71;
      l.visible = true;
    }
  }
  flames.slice(lights).forEach((l) => (l.visible = false));
  potions.forEach(
    (p, t) =>
      (p.scale.y =
        0.13 +
        (0.87 * s.units.reduce((n, u) => n + (u.team === t ? u.hp : 0), 0)) /
          17),
  );
}
export function render(s, t, action, progress) {
  orbit.update();
  pieces.forEach((p) => (p.visible = false));
  burst.visible = orb.visible = false;
  const remaining = Math.max(0, flashTime - performance.now());
  bolt.visible = remaining > 0;
  flash.intensity = remaining * 0.1;
  for (const u of s.units) {
    const p = pieces[u.team * 2 + u.mage];
    p.visible = true;
    p.position.copy(tiles[u.p].position);
    p.position.y = 0.11;
    if (action?.u === u) {
      const q = Math.sin(progress * Math.PI);
      p.position.lerp(
        tiles[action.v?.p ?? action.p].position,
        action.v ? q * 0.32 : progress,
      );
      p.position.y = 0.11 + q * (action.v?.p != null ? 0.12 : 0.35);
      if (action.v) {
        burst.visible = true;
        burst.position.copy(tiles[action.v.p].position);
        burst.position.y = 0.73;
        burst.scale.setScalar(q * 2.7);
        if (u.mage) {
          orb.visible = true;
          orb.material.color.set(u.team ? red : blue);
          orb.position
            .copy(p.position)
            .lerp(burst.position, Math.min(1, progress * 1.5));
          orb.position.y = 0.8 + q * 0.55;
          burst.scale.setScalar(progress < 0.55 ? 0 : q * 3);
        }
      }
    }
    p.rotation.y = Math.sin(t * 2 + u.p) * 0.12 + (u.team ? -0.43 : 0.43);
  }
  for (const [i, { type, p }] of props) {
    if (type === 3) p.scale.y = 1 + 0.14 * Math.sin(i + t * 12);
    if (type === 4 || type === 7) {
      p.rotation.y = t;
      p.position.y = 0.15 + 0.075 * Math.sin(t * 3 + i);
    }
  }
  candles.forEach((p, i) => (p.scale.y = 0.19 + 0.043 * Math.sin(t * 13 + i)));
  flames.forEach((l, i) => (l.intensity = 3 + 0.56 * Math.sin(t * 10 + i)));
  dust.forEach(([x, y, z], i) =>
    coords.setXYZ(
      i,
      x + 0.22 * Math.sin(i + t),
      climate === 1 || climate === 2
        ? 4 - ((y + t * 0.64) % 4)
        : (y + t * 0.14) % 4,
      z,
    ),
  );
  coords.needsUpdate = true;
  renderer.render(scene, camera);
}
const ray = new T.Raycaster();
export function picking(callback) {
  let start;
  canvas.onpointerdown = (e) => (start = e.isPrimary ? e : null);
  canvas.onpointerup = (e) => {
    if (
      !start ||
      Math.hypot(start.clientX - e.clientX, start.clientY - e.clientY) > 6
    )
      return;
    ray.setFromCamera(
      {
        x: (e.clientX / innerWidth) * 2 - 1,
        y: 1 - (e.clientY / innerHeight) * 2,
      },
      camera,
    );
    const hit = ray.intersectObjects([
      ...tiles,
      ...pieces.filter((p) => p.visible),
      ...[...props.values()].map((o) => o.p),
    ])[0];
    if (!hit) return;
    let node = hit.object;
    while (node.parent !== scene) node = node.parent;
    callback(
      tiles.findIndex(
        (t) =>
          t.position.x === node.position.x && t.position.z === node.position.z,
      ),
    );
  };
}

// Project a board position into CSS pixels after camera movement.
const labelAnchor = new T.Vector3();
export function anchor(node, cell, height) {
  labelAnchor.copy(tiles[cell].position);
  labelAnchor.y = height;
  labelAnchor.project(camera);
  node.style.left = ((labelAnchor.x + 1) * innerWidth) / 2 + 'px';
  node.style.top = ((1 - labelAnchor.y) * innerHeight) / 2 + 'px';
}
