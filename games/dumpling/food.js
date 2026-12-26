import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const { cos, sin, PI, random } = Math;
const greens = [0x386027, 0x639838, 0x24491e, 0x96bb52];
const mixes = [
  {
    base: [0xbd6960, 0xde9384, 0xefb296, 0xf8d6bb],
    accent: greens,
    cut: [1.35, 0.27, 0.41],
    leaf: 0.38,
  },
  {
    base: [0xf9bea3, 0xff9975, 0xfce1cd, 0xfcad94],
    accent: greens,
    cut: [0.95, 0.2, 0.39],
    leaf: 0.17,
  },
  {
    base: [0xe59032, 0xfcb135, 0xf79423, 0xffcb51],
    accent: [0xffcf41, 0xffe47d, 0xffbd12],
    cut: [0.88, 0.65, 0.86],
    leaf: 0.42,
  },
  {
    base: [0xd98c71, 0xf2b198, 0xfacbae, 0xf6ddbf],
    accent: [0xfff1dc, 0xf7d6b7, 0xfbe6c5],
    cut: [1.15, 0.36, 0.43],
    leaf: 0.36,
  },
  {
    base: [0xac78a1, 0xbb8ebe, 0x996999, 0xc499c7],
    accent: [0xf8dfce, 0xc7a1c7, 0xe7c4dd],
    cut: [0.85, 0.62, 0.72],
    leaf: 0.2,
  },
  {
    base: [0x5d3927, 0x906041, 0xaa7148, 0x70432b],
    accent: [0xf5e1bc, 0x97512f, 0x6f953e],
    cut: [0.98, 0.48, 0.71],
    leaf: 0.32,
  },
];

function pieces(group, geometry, n, roughness) {
  const m = new T.InstancedMesh(
    geometry,
    new T.MeshStandardMaterial({ roughness }),
    n,
  );
  m.castShadow = m.receiveShadow = true;
  group.add(m);
  return m;
}

// A mound of irregular mince, separate knife cuts and a curled shrimp.
// All changes reuse the initial geometry and GPU instance buffers.
export function filling(parent, n, r) {
  const group = new T.Group();
  parent.add(group);
  const g = new T.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const d =
      1 +
      0.105 * sin(5 * x + 3 * z) * cos(6 * y - 2 * x) +
      0.075 * sin(6 * z + 3 * y);
    p.setXYZ(i, x * d, y * d, z * d);
  }
  // Keep radial normals continuous across the unindexed icosahedron.
  const mince = pieces(group, g, n, 0.34);
  const cuts = pieces(
    group,
    new RoundedBoxGeometry(1.8, 1.8, 1.8, 1, 0.32),
    Math.ceil(n * 0.45),
    0.36,
  );
  const shrimp = pieces(group, new T.SphereGeometry(1, 16, 10), 7, 0.3);
  const detailedCuts = cuts.geometry;
  let smallCuts, smallMince;
  group.userData.setDetail = (tier) => {
    if (tier > 0) {
      smallCuts ??= new T.BoxGeometry(1.72, 1.72, 1.72);
      smallMince ??= new T.IcosahedronGeometry(1, 0);
    }
    cuts.geometry = tier ? smallCuts : detailedCuts;
    mince.geometry = tier ? smallMince : g;
    cuts.castShadow = mince.castShadow = tier === 0;
  };
  const o = new T.Object3D(),
    color = new T.Color();
  function add(batch, tint, brightness = 1) {
    o.updateMatrix();
    batch.setMatrixAt(batch.count, o.matrix);
    batch.setColorAt(
      batch.count,
      color.setHex(tint).multiplyScalar(brightness),
    );
    batch.count++;
  }
  group.userData.prepare = (index) => {
    const { base, accent, cut, leaf } = mixes[index];
    for (const batch of group.children) batch.count = 0;
    for (let i = 0; i < n; i++) {
      const sliced = i < Math.floor(n * leaf);
      const a = random() * 2 * PI,
        d = Math.sqrt(random()),
        h = Math.sqrt(1 - d * d);
      const size = r * (0.049 + 0.073 * random());
      const list = sliced ? accent : base;
      o.position.set(
        r * d * cos(a),
        r * (0.035 + 0.59 * h + random() * 0.09 + (sliced ? 0.052 : 0)),
        r * d * sin(a),
      );
      o.rotation.set(random() * 1.3, random() * PI, random() * 1.3);
      if (sliced) o.scale.set(size * cut[0], size * cut[1], size * cut[2]);
      else
        o.scale.set(
          size,
          size * (0.53 + 0.45 * random()),
          size * (0.65 + 0.33 * random()),
        );
      add(
        sliced ? cuts : mince,
        list[Math.floor(random() * list.length)],
        0.69 + 0.35 * random(),
      );
    }
    if (index === 1) {
      for (let j = 0; j < 7; j++) {
        const a = -1.3 + j * 0.64,
          s = r * (0.19 - 0.012 * j);
        o.position.set(
          r * 0.29 * cos(a),
          r * (0.845 - 0.012 * j),
          r * 0.29 * sin(a),
        );
        o.rotation.set(0, -a, 0.18);
        o.scale.set(s * 1.18, s * 0.91, r * 0.138);
        add(shrimp, [0xffb091, 0xff865f, 0xffc0a1][j % 3]);
      }
    }
    for (const batch of group.children) {
      batch.visible = batch.count > 0;
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
      batch.computeBoundingSphere();
    }
  };
  return group;
}

// A shared falloff underneath the filling helps keep the bottom grounded
// in the diffuse skylight even when the sun shadow falls to one side.
let shadowMaterial;
export function contact(parent) {
  if (!shadowMaterial) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [stop, opacity] of [
      [0, 0.78],
      [0.45, 0.48],
      [0.75, 0.13],
      [1, 0],
    ])
      grad.addColorStop(stop, "rgba(33,12,4," + opacity + ")");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    shadowMaterial = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    });
  }
  const shadow = new T.Mesh(new T.PlaneGeometry(2, 2), shadowMaterial);
  shadow.rotation.x = -PI / 2;
  parent.add(shadow);
  return shadow;
}

export function flourMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#d4c8b4";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 27000; i++) {
    const r = i < 1800 ? random() * 15 : 0.28 + random() * 1.3;
    ctx.fillStyle =
      random() < 0.52 ? "rgba(255,255,247,.14)" : "rgba(122,76,21,.045)";
    ctx.beginPath();
    ctx.arc(random() * 512, random() * 512, r, 0, PI * 2);
    ctx.fill();
  }
  return new T.CanvasTexture(canvas);
}
