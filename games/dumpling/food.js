import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const { cos, sin, PI, random } = Math;
const greens = [0x386027, 0x639838, 0x24491e, 0x96bb52];
const mixes = [
  {
    meat: 0xa9543d,
    base: [0xbd6960, 0xde9384, 0xefb296, 0xf8d6bb],
    accent: greens,
    cut: [1.35, 0.27, 0.41],
    leaf: 0.38,
  },
  {
    meat: 0xff8654,
    base: [0xf9bea3, 0xff9975, 0xfce1cd, 0xfcad94],
    accent: greens,
    cut: [0.95, 0.2, 0.39],
    leaf: 0.17,
  },
  {
    meat: 0xef9e29,
    base: [0xe59032, 0xfcb135, 0xf79423, 0xffcb51],
    accent: [0xffcf41, 0xffe47d, 0xffbd12],
    cut: [0.88, 0.65, 0.86],
    leaf: 0.42,
  },
  {
    meat: 0xffdbab,
    base: [0xd98c71, 0xf2b198, 0xfacbae, 0xf6ddbf],
    accent: [0xfff1dc, 0xf7d6b7, 0xfbe6c5],
    cut: [1.15, 0.36, 0.43],
    leaf: 0.36,
  },
  {
    meat: 0x955985,
    base: [0xac78a1, 0xbb8ebe, 0x996999, 0xc499c7],
    accent: [0xf8dfce, 0xc7a1c7, 0xe7c4dd],
    cut: [0.85, 0.62, 0.72],
    leaf: 0.2,
  },
  {
    meat: 0x835034,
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

// The same surface supports both the solid filling and its loose garnish.
function surface(x, z, h) {
  return (
    0.067 +
    h *
      (0.59 +
        0.044 * sin(10 * x + 4 * z) * cos(13 * z) +
        0.026 * sin(19 * x - 7 * z))
  );
}
function mound(width = 64, height = 40) {
  const geo = new T.SphereGeometry(1, width, height),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i);
    p.setY(i, h < 0 ? 0.067 + 0.061 * h : surface(p.getX(i), p.getZ(i), h));
  }
  geo.computeVertexNormals();
  return geo;
}

// Sweep a tapered, ribbed cross-section along the peeled prawn's spine.
function prawn() {
  const pos = [],
    rgb = [],
    faces = [],
    shade = new T.Color(),
    pearl = new T.Color(0xffedda),
    coral = new T.Color(0xf46642);
  const sides = 16,
    rings = 72;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings,
      a = -1.54 + t * 4.55,
      radius = 0.352 - 0.08 * t,
      cap = Math.sqrt(
        Math.max(0.001, 1 - Math.max(0, 1 - t * 8, t * 10 - 9) ** 2),
      );
    for (let j = 0; j < sides; j++) {
      const b = (j * PI * 2) / sides,
        ridge = (0.5 + 0.5 * cos(2 * PI * (6 * t + 0.09 * cos(b)))) ** 4;
      const w = (0.224 - 0.143 * t ** 1.65) * cap * (1 - 0.13 * ridge);
      const d = radius + w * cos(b);
      pos.push(d * cos(a), 0.74 - 0.05 * t + w * 0.84 * sin(b), d * sin(a));
      shade
        .copy(pearl)
        .lerp(coral, (0.48 + 0.32 * cos(b)) * (1 - ridge) + 0.19 * t);
      rgb.push(shade.r, shade.g, shade.b);
      if (i) {
        const k = i * sides + j,
          l = i * sides + ((j + 1) % sides);
        faces.push(k - sides, l - sides, k, k, l - sides, l);
      }
    }
  }
  const end = rings * sides;
  for (let j = 1; j < sides - 1; j++)
    faces.push(0, j + 1, j, end, end + j, end + j + 1);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}
function kernel() {
  const geo = new RoundedBoxGeometry(1.9, 1.7, 1.8, 1, 0.62),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) * (0.86 + 0.2 * y));
    p.setZ(i, p.getZ(i) + 0.18 * y * y);
  }
  geo.computeVertexNormals();
  return geo;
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
  const mince = pieces(group, g, n, 0.38);
  const normals = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    normals.setXYZ(
      i,
      x + 0.26 * sin(7 * y + 4 * z),
      y + 0.25 * sin(6 * z - 5 * x),
      z + 0.25 * cos(6 * x + 5 * y),
    );
  }
  g.normalizeNormals();

  const cuts = pieces(
    group,
    new RoundedBoxGeometry(1.8, 1.8, 1.8, 1, 0.32),
    Math.ceil(n * 0.45),
    0.36,
  );
  const shrimp = pieces(group, prawn(), 1, 0.265);
  shrimp.material.vertexColors = true;
  const body = pieces(group, mound(), 1, 0.46);
  const corn = kernel();
  let maize = false;
  const detailedCuts = cuts.geometry;
  const detailedBody = body.geometry;
  let smallCuts, smallMince, smallBody;
  group.userData.setDetail = (tier) => {
    if (tier > 0) {
      smallBody ??= mound(24, 14);
      smallCuts ??= new T.BoxGeometry(1.72, 1.72, 1.72);
      smallMince ??= new T.IcosahedronGeometry(1, 0);
    }
    body.geometry = tier ? smallBody : detailedBody;
    cuts.geometry = tier ? smallCuts : maize ? corn : detailedCuts;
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
  group.userData.prepare = (
    index,
    seed = Math.floor(Math.random() * 4294967296),
  ) => {
    // Keep the tiny cuts in place when a suspended serving is restored.
    group.userData.seed = seed;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const { base, accent, cut, leaf, meat } = mixes[index];
    for (const batch of group.children) batch.count = 0;
    const low = mince.geometry !== g;
    maize = index === 2;
    cuts.geometry = low ? smallCuts : maize ? corn : detailedCuts;
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.scale.setScalar(r);
    add(body, meat, 0.66);
    for (let i = 0; i < n; i++) {
      const sliced = i < Math.floor(n * leaf);
      const a = random() * 2 * PI,
        d = Math.sqrt(1 - (0.03 + 0.97 * random()) ** 1.45),
        h = Math.sqrt(1 - d * d);
      const size = r * (0.057 + 0.084 * random());
      const list = sliced ? accent : base;
      o.position.set(
        r * d * cos(a),
        r * surface(d * cos(a), d * sin(a), h) +
          size * (random() * 0.48 + (sliced ? 0.42 : -0.13)),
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
        (0.56 + 0.46 * random()) * (0.74 + 0.28 * h),
      );
    }
    if (index === 1) {
      o.position.set(0, 0, 0);
      o.rotation.set(0, random() * 2 * PI, 0);
      o.scale.setScalar(r);
      add(shrimp, 0xffffff);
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
