import { gap, splitAt, gateCenter, type Fork } from "./race";
import { Luge } from "./vehicle";
import * as T from "three";
let forks: Fork[] = [];
export const colors = ["#ff3748", "#168aff", "#ffbf12"];
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(65, 1, 0.08, 1100),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
function resize() {
  renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
addEventListener("resize", resize);
const sun = new T.DirectionalLight(0xffe6bb, 2.1);
sun.position.set(-60, 80, -35);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {
  left: -32,
  right: 32,
  top: 32,
  bottom: -32,
  near: 1,
  far: 170,
});
sun.shadow.camera.updateProjectionMatrix();
export function lightAt(s: number) {
  for (const chunk of forestChunks) {
    const ahead = chunk.center - s;
    chunk.mesh.visible = ahead >= -80 && ahead <= 560;
    chunk.mesh.castShadow = Math.abs(ahead) < 125;
  }
  sun.target.position.copy(point(s + 12));
  sun.position.copy(sun.target.position).add(new T.Vector3(-48, 68, -42));
}
scene.add(sun.target, sun, new T.HemisphereLight(0xe5fbff, 0x999abb, 1.65));
const cube = new T.BoxGeometry(),
  pine = new T.ConeGeometry(0.5, 1, 9),
  rock = new T.DodecahedronGeometry(0.5),
  wheel = new T.CylinderGeometry(0.5, 0.5, 1, 18);
// Stagger the branch tips and vary the pitch of each crown.
function crownGeometry() {
  const v: number[] = [];
  const ring = (j: number) => {
    const angle = (j * Math.PI) / 10;
    const radius = j % 2 ? 0.29 : 0.45 + 0.06 * Math.cos(3 * angle);
    return [
      radius * Math.cos(angle),
      -0.38 + 0.1 * Math.sin(angle * 7) + (j % 2 ? 0.17 : 0),
      radius * Math.sin(angle),
    ];
  };
  for (let j = 0; j < 20; j++) {
    const a = ring(j),
      b = ring(j + 1);
    v.push(...a, 0, 0.5, 0, ...b, ...b, 0, -0.2, 0, ...a);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
const foliage = crownGeometry();
const mat = new T.MeshStandardMaterial({ roughness: 0.75 });
const temp = new T.Object3D();
export function cart(color: string, number: number) {
  const g = new Luge(color, number);
  scene.add(g);
  return g;
}
let phase = 0,
  amp = 1;
export function center(s: number) {
  return amp * (17 * Math.sin(s / 42 + phase) + 4 * Math.sin(s / 17));
}
export function point(s: number, x = 0) {
  return new T.Vector3(
    center(s) + x + Math.sign(x) * gap(s, forks),
    -0.135 * s + 2 * Math.sin(s / 29),
    -s,
  );
}
export function pose(o: T.Object3D, s: number, x: number) {
  o.position.copy(point(s, x));
  const dir = point(s + 1, x).sub(point(s - 1, x));
  o.rotation.set(
    Math.atan2(dir.y, Math.hypot(dir.x, dir.z)),
    -Math.atan2(dir.x, -dir.z),
    0,
    "YXZ",
  );
}
const forestChunks: { center: number; mesh: T.InstancedMesh }[] = [];
const level = new T.Group();
scene.add(level);
export function build(n: number, random: () => number, layout: Fork[]) {
  forks = layout;
  for (const m of level.children) {
    if (m instanceof T.InstancedMesh) m.dispose();
    else if (m instanceof T.Mesh) m.geometry.dispose();
  }
  forestChunks.length = 0;
  level.clear();
  phase = random() * 6.28;
  amp = 0.7 + random() * 0.48;
  const theme = n % 3;
  const haze = [0xbbeaff, 0xffc395, 0xd6e4f4][theme];
  const sky = document.createElement("canvas");
  sky.width = 2;
  sky.height = 512;
  const ctx = sky.getContext("2d")!,
    grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, ["#228dec", "#a77ab0", "#7896bf"][theme]);
  grad.addColorStop(0.32, "#" + haze.toString(16));
  grad.addColorStop(0.75, "#" + haze.toString(16));
  grad.addColorStop(1, "#127295");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2, 512);
  if (scene.background instanceof T.Texture) scene.background.dispose();
  scene.background = new T.CanvasTexture(sky);
  scene.background.colorSpace = T.SRGBColorSpace;
  scene.fog = new T.FogExp2(haze, 0.004);
  sun.color.set([0xffebcf, 0xffab69, 0xffffff][theme]);
  const batches = new Map<T.BufferGeometry, [T.Matrix4, T.Color][]>();
  function add(
    shape: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rot = 0,
  ) {
    temp.position.set(x, y, z);
    temp.rotation.set(0, rot, 0);
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    if (!batches.has(shape)) batches.set(shape, []);
    batches.get(shape)!.push([temp.matrix.clone(), new T.Color(c)]);
  }
  add(cube, 0x169fc0, 0, -153, -530, 2600, 1, 3000);
  for (let i = 0; i < 85; i++)
    add(
      rock,
      0x326273,
      random() * 700 - 350,
      -155,
      -random() * 1300,
      80,
      random() * 50,
      125,
    );
  const verts: number[] = [],
    tints: number[] = [];
  function strip(
    s: number,
    a: number,
    b: number,
    y: number,
    h: number,
    c: number,
    endHeight = h,
  ) {
    const col = new T.Color(c);
    for (const [z, x, v] of [
      [s, a, y],
      [s, b, h],
      [s + 1, b, endHeight],
      [s, a, y],
      [s + 1, b, endHeight],
      [s + 1, a, y],
    ]) {
      const p = point(z, x);
      verts.push(p.x, p.y + v, p.z);
      tints.push(col.r, col.g, col.b);
    }
  }
  const pads: number[] = [],
    cones: number[] = [];
  for (let s = -40; s < 1040; s++) {
    const p = point(s);
    if (s === 899 || s === 900) {
      for (let tile = -7; tile < 7; tile++) {
        strip(
          s,
          tile * 0.625,
          (tile + 1) * 0.625,
          0.022,
          0.022,
          (tile + s) % 2 ? 0xf8fafc : 0x101626,
        );
      }
    }
    const fork = splitAt(s, forks);
    const road = random() < 0.5 ? 0x475060 : 0x495261;
    if (fork) {
      strip(s, -5, -0.001, 0, 0, road);
      strip(s, 0.001, 5, 0, 0, road);
      strip(s, -0.001, 0.001, 0, 0, theme === 2 ? 0xe2ecff : 0x729944);
      if (gap(s, forks) > 1.65 && s % 6 === 0) {
        add(rock, 0x587362, p.x, p.y - 0.3, -s, 2.2, 1.7, 3, s);
        add(
          foliage,
          0x297451,
          p.x + Math.sin(s) * 0.63,
          p.y + 0.6,
          -s,
          2.8,
          1.6 + 0.6 * Math.cos(s * 1.3),
          2.8,
          s,
        );
      }
    } else strip(s, -5, 5, 0, 0, road);
    for (const k of [-1, 1]) {
      const approaching = forks.find(
        (f) => f.start - s > 0 && f.start - s < 26,
      );
      if (fork || approaching) {
        const fast = (fork || approaching)!.fast === k;
        const paint = fast ? 0xffb122 : 0x20f4bd;
        strip(s, k * 0.21, k * 0.34, 0.025, 0.025, paint);
        if (fork) {
          strip(s, k * 0.095, k * 0.095, 0, 0.49, 0x23334b);
          strip(
            s,
            k * 0.005,
            k * 0.115,
            0.49,
            0.49,
            s % 4 < 2 ? paint : 0xf1f7ff,
          );
          strip(s, k * 4.02, k * 4.18, 0.024, 0.024, paint);
        } else {
          strip(
            s,
            k * 1.25,
            k * 3.65,
            0.018,
            0.018,
            fast ? 0x895128 : 0x186b6e,
          );
          if (s % 6 === 0)
            for (const dir of [-1, 1]) {
              const q = point(s, k * 2.45 + dir * 0.47);
              add(
                cube,
                paint,
                q.x,
                q.y + 0.09,
                q.z,
                1.18,
                0.055,
                0.23,
                -dir * 0.47,
              );
            }
        }
      }
      strip(s, k * 4.22, k * 4.34, 0.012, 0.012, 0xffffff);
      strip(s, k * 4.45, k * 5, 0.015, 0.015, s % 4 < 2 ? 0xff5439 : 0xfff3de);
      strip(s, k * 4.96, k * 4.96, 0, 0.54, 0x203044);
      strip(s, k * 4.95, k * 5.15, 0.54, 0.54, 0xf8faff);
      const slope =
        k < 0
          ? 1
          : T.MathUtils.smoothstep(Math.sin(s / 65 + phase), 0.23, 0.73);
      const forest = slope > 0.8;
      strip(
        s,
        k * 5,
        k * 55,
        -0.04,
        -46 + 63 * slope,
        theme === 2 ? 0xd9eaf1 : 0x78a849,
        k < 0
          ? 17
          : -46 +
              63 *
                T.MathUtils.smoothstep(
                  Math.sin((s + 1) / 65 + phase),
                  0.23,
                  0.73,
                ),
      );
      if (s % 5 === 0) {
        const edge = point(s, k * 0.001);
        add(
          cube,
          0x25364a,
          edge.x + k * 4.92,
          p.y + 0.45,
          -s,
          0.14,
          0.92,
          0.14,
        );
        add(
          cube,
          0xffba12,
          edge.x + k * 4.92,
          p.y + 0.88,
          -s,
          0.18,
          0.15,
          0.18,
        );
        if (forest) {
          for (let j = 0; j < 3; j++) {
            const dx = 7 + random() * 25,
              x = edge.x + k * dx,
              y = p.y + ((dx - 5) * (-46 + 63 * slope)) / 50,
              h = 4 + random() * 10;
            add(cube, 0x674738, x, y, -s, 0.4, h * 0.52, 0.4);
            for (let t = 0; t < 6; t++)
              add(
                foliage,
                theme === 2 && t >= 4
                  ? 0xffffff
                  : [
                      0x123f37, 0x185041, 0x205e43, 0x286948, 0x357953,
                      0x538850,
                    ][t],
                x,
                y + h * (0.29 + 0.108 * t),
                -s,
                h * (0.5 - 0.056 * t),
                h * 0.39,
                h * (0.5 - 0.056 * t),
                t * 1.73 + x,
              );
          }
          add(
            rock,
            0x788079,
            edge.x + k * 8,
            p.y,
            -s,
            5,
            random() * 6,
            6,
            random() * 3,
          );
        } else add(rock, 0x506773, edge.x + k * 6, p.y - 14, -s, 9, 26, 14);
      }
    }
    if (s > 0 && s < 880 && s % 80 === 0) {
      const lane = (Math.floor(random() * 3) - 1) * 2.8;
      const obstacle = fork ? fork.fast * (s === 160 ? 3.5 : 1.5) : lane;
      cones.push(obstacle);
      const cone = point(s, obstacle);
      add(cube, 0x22272c, cone.x, p.y + 0.06, -s, 0.8, 0.12, 0.8);
      add(pine, 0xff5511, cone.x, p.y + 0.57, -s, 0.72, 1.12, 0.72);
      add(wheel, 0xffffff, cone.x, p.y + 0.52, -s, 0.43, 0.14, 0.43);
    }
    if (s % 80 === 40 && s < 880) {
      const lane = (Math.floor(random() * 3) - 1) * 2.8;
      pads.push(lane);
      if (forks.length && s === 120) continue;
      if (fork) {
        for (const k of [-1, 1]) {
          const fast = k === fork.fast;
          const offset = fast ? gateCenter(s) : 2.5;
          for (let j = 0; j < 4; j++) {
            const a = fast ? 0.84 : 1.7;
            const stripe = fast ? 0xffaf12 : 0x11ffbc;
            strip(
              s + j,
              k * (offset - a),
              k * (offset + a),
              0.035,
              0.035,
              j % 2 ? 0x122039 : stripe,
            );
            if (fast) {
              strip(s + j, k * 0.35, k * (offset - a), 0.029, 0.029, 0x993d29);
              strip(s + j, k * (offset + a), k * 4, 0.029, 0.029, 0x993d29);
            }
          }
        }
        continue;
      }
      for (let j = 0; j < 4; j++)
        for (const k of [-1, 1]) {
          const q = point(s + j, lane + k * 0.52);
          add(
            cube,
            0x00fadc,
            q.x,
            q.y + 0.065,
            q.z,
            1.26,
            0.07,
            0.3,
            -k * 0.48,
          );
        }
    }
    if (s === 900 || s % 180 === 90) {
      for (let j = 0; j < (s === 900 ? 1 : 5); j++) {
        const q = point(s + j * 4);
        const c = s === 900 ? 0xffffff : theme === 1 ? 0xff5544 : 0x02c5bd;
        for (const k of [-1, 1])
          add(cube, c, q.x + k * 4.78, q.y + 2.45, q.z, 0.32, 5, 0.42);
        add(cube, c, q.x, q.y + 5, q.z, 10, 0.45, 0.44);
        if (s === 900)
          for (let x = -5; x < 5; x += 0.5)
            for (let r = 0; r < 2; r++)
              add(
                cube,
                (x * 2 + r) % 2 ? 0xffffff : 0x101520,
                q.x + x + 0.25,
                q.y + 4.9 + r * 0.5,
                q.z + 0.25,
                0.5,
                0.5,
                0.1,
              );
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  geo.computeVertexNormals();
  const track = new T.Mesh(geo, ground);
  track.receiveShadow = true;
  track.geometry.setAttribute(
    "uv",
    new T.Float32BufferAttribute(
      verts.flatMap((v, i) => (i % 3 === 1 ? [] : [v / 5])),
      2,
    ),
  );
  level.add(track);
  for (const [shape, items] of batches) {
    const chunks = new Map<number, typeof items>();
    for (const item of items) {
      const index =
        shape === foliage ? Math.floor(-item[0].elements[14] / 72) : 0;
      if (!chunks.has(index)) chunks.set(index, []);
      chunks.get(index)!.push(item);
    }
    for (const [index, chunk] of chunks) {
      const mesh = new T.InstancedMesh(shape, mat, chunk.length);
      if (shape === foliage)
        forestChunks.push({ center: index * 72 + 36, mesh });
      chunk.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color);
      });
      mesh.castShadow =
        shape === foliage || shape === pine || shape === cube || shape === rock;
      level.add(mesh);
    }
  }
  return { pads, cones };
}
const noise = new Uint8Array(256 * 256 * 4);
for (let i = 0; i < noise.length; i += 4) {
  noise.fill(175 + Math.random() * 80, i, i + 3);
  noise[i + 3] = 255;
}
const grain = new T.DataTexture(noise, 256, 256);
grain.wrapS = grain.wrapT = T.RepeatWrapping;
grain.generateMipmaps = true;
grain.minFilter = T.LinearMipmapLinearFilter;
grain.needsUpdate = true;
const ground = new T.MeshStandardMaterial({
  map: grain,
  vertexColors: true,
  side: T.DoubleSide,
});
