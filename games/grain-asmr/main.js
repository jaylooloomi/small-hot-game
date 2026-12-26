import * as T from 'three';

const rand = Math.random,
  tau = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos;
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const mix = (a, b, f) => a + (b - a) * f;
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 40);
camera.position.z = 20;
const renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
function resize() {
  const h = Math.max(10, (8.6 * innerHeight) / innerWidth);
  camera.top = h / 2;
  camera.bottom = -h / 2;
  camera.right = (h * innerWidth) / innerHeight / 2;
  camera.left = -camera.right;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
}
onresize = resize;
resize();
scene.add(new T.HemisphereLight(0xfff9ee, 0xffd9b2, 1.53));
const light = new T.DirectionalLight(0xfff2d9, 2.25);
light.position.set(-5, 6, 9);
light.castShadow = true;
light.shadow.mapSize.set(2048, 2048);
light.shadow.normalBias = 0.008;
scene.add(light);
function mesh(geo, color, parent = scene, roughness = 0.55) {
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness }));
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
// Fine stone grain and a soft pool of light on the work surface.
const tile = document.createElement('canvas');
tile.width = tile.height = 1024;
const ctx = tile.getContext('2d');
const pixels = ctx.createImageData(1024, 1024);
for (let i = 0; i < pixels.data.length; i += 4) {
  const v = 34 + rand() * 12;
  pixels.data.set([v - 10, v - 3, v, 255], i);
}
ctx.putImageData(pixels, 0, 0);
const map = new T.CanvasTexture(tile);
map.colorSpace = T.SRGBColorSpace;
map.wrapS = map.wrapT = T.RepeatWrapping;
map.repeat.set(12, 12);
const table = mesh(new T.PlaneGeometry(120, 120), 0xffffff);
table.material.map = map;
table.castShadow = false;
const glow = new T.PointLight(0xffefcd, 18, 12);
glow.position.set(-2, 2, 5);
scene.add(glow);

const sticks = [-1, 1].map(() => {
  const g = new T.Group();
  scene.add(g);
  function section(y, len, r1, r2, color) {
    const m = mesh(new T.CylinderGeometry(r1, r2, len, 24), color, g, 0.32);
    m.position.y = -y - len / 2;
  }
  section(0, 3.6, 0.037, 0.081, 0xc48a51);
  section(3.6, 10, 0.081, 0.126, 0x62261e);
  for (const d of [3.6, 3.72, 3.77, 4.4])
    section(d, 0.029, 0.087, 0.087, 0xefbb62);
  return g;
});
const types = [
  ['白米', 0xffefd0, 0.112, 0.039, 0.036],
  ['玉米', 0xffb315, 0.117, 0.096, 0.071],
  ['紅扁豆', 0xff6924, 0.086, 0.082, 0.042],
  ['綠豆', 0x91ac49, 0.09, 0.066, 0.063],
  ['赤豆', 0xa22f28, 0.112, 0.074, 0.072],
  ['黑米', 0x503444, 0.11, 0.041, 0.037],
  ['豌豆', 0x89bf38, 0.092, 0.091, 0.09],
  ['黃豆', 0xf2bd61, 0.097, 0.085, 0.078],
];
const pairs = [
  [0, 1],
  [0, 2],
  [5, 7],
  [0, 3],
  [1, 4],
  [0, 4],
  [5, 6],
  [2, 3],
];
const count = 1440,
  batches = 24;
const dummy = new T.Object3D();
const grains = types.map(([, color], i) => {
  const geo = new T.SphereGeometry(1, 14, 10);
  const p = geo.attributes.position;
  if (i === 1) {
    const round = (x) => Math.sign(x) * Math.abs(x) ** 0.68;
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j);
      p.setXYZ(
        j,
        round(x),
        round(p.getY(j)) * (0.91 + 0.24 * x),
        round(p.getZ(j)),
      );
    }
    geo.computeVertexNormals();
  }
  const m = new T.InstancedMesh(
    geo,
    new T.MeshStandardMaterial({ color, roughness: 0.39 }),
    count,
  );
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  scene.add(m);
  return m;
});
const el = (id) => document.getElementById(id);
let arrival = 0,
  round = 0,
  time = 0,
  particles = [],
  paths = [],
  pace = 1,
  paused = false,
  previous = -1;
function reset() {
  arrival = round ? 1 : 0;
  time = 0;
  previous = -1;
  const pair = pairs[round++ % pairs.length];
  el('next').textContent = pair.map((i) => types[i][0]).join('・') + ' ↻';
  document.querySelector('span').textContent = '第 ' + round + ' 輪';
  grains.forEach((m) => (m.count = 0));
  const tilt = rand() * 0.32 - 0.16;
  paths = Array.from({ length: batches }, (_, i) => {
    const side = i % 2 ? 1 : -1,
      row = Math.floor(i / 2);
    return {
      side,
      x: side * (1.96 + rand() * 0.42),
      y: -2.6 + row * 0.133 + rand() * 0.17,
      bend: rand() * 0.6 - 0.3,
    };
  });
  particles = Array.from({ length: count }, (_, i) => {
    const side = i % 2,
      k = pair[side],
      m = grains[k],
      index = m.count++;
    m.setColorAt(index, new T.Color().setScalar(0.68 + rand() * 0.43));
    const a = rand() * tau,
      r = Math.sqrt(rand()),
      x = 3.16 * r * cos(a),
      y = 2.12 + 1.74 * r * sin(a) + tilt * x;
    const b = rand() * tau,
      s = Math.sqrt(rand());
    return {
      k,
      index,
      x,
      y,
      z: (1 - r * r) * rand() * 0.34,
      a: b,
      scale: 0.84 + rand() * 0.28,
      dx: s * cos(b) * 1.21,
      dy: s * sin(b) * 0.84,
      dz: (1 - s) * rand() * 0.31,
      delay: rand() * 0.14,
      spin: rand() * 5 - 2.5,
      ox: 0,
      oy: 0,
    };
  });
  // Take matching grains from the exposed lower edge first.
  for (let side = 0; side < 2; side++) {
    particles
      .filter((_, i) => i % 2 === side)
      .sort((a, b) => a.y - b.y)
      .forEach((p, i) => {
        p.batch = 2 * Math.floor(i / (count / batches)) + side;
      });
  }
  for (const m of grains) if (m.count) m.instanceColor.needsUpdate = true;
}
reset();
let audio,
  enabled = false;
function rustle() {
  if (!enabled) return;
  const n = Math.floor(audio.sampleRate * 0.53),
    buf = audio.createBuffer(1, n, audio.sampleRate);
  const data = buf.getChannelData(0);
  for (let j = 0; j < 65; j++) {
    const start = Math.floor(rand() ** 2 * n * 0.85),
      freq = ((j ? 3200 + rand() * 4000 : 1130) * tau) / audio.sampleRate;
    for (let i = 0; i < n * 0.06; i++)
      data[start + i] +=
        (sin(freq * i) + rand() - 0.5) *
        Math.exp(-i / (n * 0.008)) *
        (j ? 0.019 : 0.14);
  }
  const source = audio.createBufferSource();
  source.buffer = buf;
  source.playbackRate.value = 0.89 + rand() * 0.23;
  source.connect(audio.destination);
  source.start();
}
function draw() {
  const lift = camera.top + 5;
  const step = Math.min(batches - 1, Math.floor(time)),
    path = paths[step];
  const f = time - step,
    back = smooth((time - batches) / 2.35);
  if (!paused && step !== previous && f > 0.22) {
    rustle();
    previous = step;
  }
  const progress = smooth((f - 0.21) / 0.61);
  const reach = smooth(f / 0.18) - smooth((f - 0.76) / 0.24);
  const edge = 0.39 + step * 0.125;
  const cx = path.x * progress + sin(progress * Math.PI) * path.bend;
  const cy = mix(edge, path.y, progress);
  sticks.forEach((g, i) => {
    const sign = i * 2 - 1;
    g.position.set(
      (cx + sign * (1.05 - 0.54 * reach)) * (1 - back),
      mix(mix(-0.4, cy + 0.18, reach), -5, back),
      0.12 + 0.59 * (1 - reach),
    );
    g.rotation.set(-0.13, 0, sign * 0.19 - cx * 0.073);
  });
  for (const p of particles) {
    const target = paths[p.batch];
    const t = smooth((time - p.batch - 0.14 - p.delay) / 0.61);
    const wave = sin(Math.PI * t);
    const u = smooth((time - batches - p.delay * 4) / 2.1);
    const arc = sin(Math.PI * u);
    const gather = smooth(t * 3) * (1 - smooth((t - 0.65) * 3));
    let x = mix(p.x, target.x + p.dx, t);
    x = mix(x, target.x * t + target.bend * wave + p.dx * 0.38, gather);
    const y = mix(p.y, target.y + p.dy, t);
    const [, , sx, sy, sz] = types[p.k];
    if (!paused) {
      p.ox *= 0.965;
      p.oy *= 0.965;
    }
    dummy.position.set(
      mix(x, p.x, u) + arc * p.spin * 0.52 + p.ox,
      mix(y, p.y, u) +
        arc * p.dx +
        p.oy +
        lift * (smooth((time - batches - 2) / 0.8) + arrival),
      sz * p.scale + mix(p.z, p.dz, t) * (1 - wave) + 0.09 * wave + 0.29 * arc,
    );
    dummy.rotation.set(
      0.19 * sin(p.a + t * 6),
      wave * p.spin * 0.34,
      p.a + p.spin * (t + u),
    );
    dummy.scale.set(sx, sy, sz).multiplyScalar(p.scale);
    dummy.updateMatrix();
    grains[p.k].setMatrixAt(p.index, dummy.matrix);
    p.screenX = dummy.position.x;
    p.screenY = dummy.position.y;
  }
  for (const m of grains) if (m.count) m.instanceMatrix.needsUpdate = true;
  renderer.render(scene, camera);
}
const clean = () => document.body.classList.toggle('clean');
if (new URLSearchParams(location.search).get('clean') === '1') clean();
el('hide').onclick = clean;
el('pause').onclick = () => {
  paused = !paused;
  el('pause').textContent = paused ? '繼續' : '暫停';
};
el('next').onclick = reset;
el('speed').onclick = () => {
  pace = pace === 1 ? 2 : pace === 2 ? 0.5 : 1;
  el('speed').textContent = pace + '×';
};
el('sound').onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  enabled = !enabled;
  el('sound').textContent = enabled ? '靜音' : '開聲音';
  rustle();
};
onkeydown = (e) => {
  if (e.key.toLowerCase() === 'h') clean();
};
renderer.domElement.onpointerdown = (e) => {
  if (document.body.classList.contains('clean')) clean();
  stir(e);
  rustle();
};
renderer.domElement.onpointermove = (e) => {
  if (e.buttons) stir(e);
};
function stir(e) {
  for (const p of particles) {
    const x = p.screenX - ((2 * e.clientX) / innerWidth - 1) * camera.right;
    const y = p.screenY - (1 - (2 * e.clientY) / innerHeight) * camera.top;
    const d = Math.hypot(x, y);
    if (d < 0.86) {
      p.ox += x * (1 - d / 0.86);
      p.oy += y * (1 - d / 0.86);
    }
  }
}
let last = performance.now();
renderer.setAnimationLoop((now) => {
  if (!paused) {
    const dt = Math.min(0.08, (now - last) / 1000) * pace;
    if (arrival) arrival = Math.max(0, arrival - dt * 1.1);
    else time += dt;
  }
  last = now;
  if (time > batches + 2.8) reset();
  draw();
});
