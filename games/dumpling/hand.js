import * as T from "three";

// Cross sections run from fingertip toward wrist. Keep a shared ring seam so
// lighting stays continuous when the knuckles bend.
function loft(parent, material, rows, folds = 0) {
  const sides = 24,
    g = new T.BufferGeometry(),
    indices = [];
  const p = new T.Float32BufferAttribute(new Float32Array(rows * sides * 3), 3);
  g.setAttribute("position", p);
  for (let j = 1; j < rows; j++)
    for (let i = 0; i < sides; i++) {
      const a = j * sides + i,
        b = j * sides + ((i + 1) % sides);
      indices.push(a - sides, b - sides, a, b - sides, b, a);
    }
  g.setIndex(indices);
  const mesh = new T.Mesh(g, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return (sections) => {
    for (let j = 0; j < rows; j++) {
      const [x, y, z, h, w] = sections[j];
      for (let i = 0; i < sides; i++) {
        const a = (i * 2 * Math.PI) / sides;
        const wrinkle =
          1 + folds * Math.sin(7 * a + j * 0.6) * Math.sin(j * 1.4 + a);
        p.setXYZ(
          j * sides + i,
          x,
          y + h * Math.cos(a) * wrinkle,
          z + w * Math.sin(a) * wrinkle,
        );
      }
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
  };
}

export function createHand(scene, sign) {
  const root = new T.Group();
  root.scale.x = sign;
  scene.add(root);
  const glove = new T.MeshStandardMaterial({
    color: 0xf1d8c9,
    roughness: 0.39,
  });
  const skin = new T.MeshStandardMaterial({ color: 0xc68967, roughness: 0.62 });
  loft(
    root,
    skin,
    6,
  )([
    [1.74, 0, 0, 0.18, 0.22],
    [2.15, 0, 0, 0.26, 0.325],
    [2.35, 0, 0, 0.36, 0.41],
    [3.4, 0.26, 0, 0.46, 0.48],
    [5, 0.73, 0, 0.6, 0.57],
    [16, 1.6, 0, 0.7, 0.65],
  ]);
  loft(
    root,
    glove,
    14,
    0.035,
  )([
    [0.78, 0, 0, 0.04, 0.31],
    [0.92, 0.02, -0.04, 0.18, 0.47],
    [1.08, 0.02, -0.02, 0.235, 0.53],
    [1.3, 0.015, 0, 0.27, 0.55],
    [1.5, 0, 0.04, 0.29, 0.52],
    [1.73, 0, 0.045, 0.28, 0.45],
    [1.92, 0.01, 0, 0.29, 0.396],
    [2.02, 0.01, 0, 0.34, 0.43],
    [2.075, 0.01, 0, 0.318, 0.397],
    [2.13, 0.01, 0, 0.365, 0.43],
    [2.2, 0, 0, 0.345, 0.42],
    [2.23, 0, 0, 0.387, 0.452],
    [2.28, 0, 0, 0.384, 0.45],
    [2.3, 0, 0, 0.34, 0.395],
  ]);
  const fingers = Array.from({ length: 4 }, () => loft(root, glove, 10, 0.017));
  const thumb = loft(root, glove, 9, 0.023);
  const pad = (root.userData.pad = new T.Vector3());
  let prevCurl, prevPinch, prevCup;
  root.userData.pose = (curl, pinch, cup = 0) => {
    if (curl === prevCurl && pinch === prevPinch && cup === prevCup) return;
    prevCup = cup;
    prevCurl = curl;
    prevPinch = pinch;
    for (let i = 0; i < 4; i++) {
      const z = 0.278 - i * 0.231,
        w = [0.135, 0.139, 0.128, 0.112][i];
      const bend = i === 0 ? 0.55 * curl : curl + 0.12 * i;
      const tip = [0, -0.045, 0.06, 0.24][i] + 0.26 * bend;
      const spread = (3 - i) * 0.015 * (1 - curl) - 0.05 * i;
      const joint = (t, h, r) => [
        tip + (1.18 - tip) * t,
        h - 0.31 * cup * (1 - t) ** 2,
        z + spread * (1 - t),
        w * r,
        w * r * 0.94,
      ];
      fingers[i]([
        joint(0, -0.29 * bend, 0.04),
        joint(0.025, -0.29 * bend, 0.6),
        joint(0.085, -0.27 * bend, 0.9),
        joint(0.17, -0.21 * bend, 0.98),
        joint(0.28, -0.1 * bend, 0.94),
        joint(0.34, -0.03 * bend, 1.04),
        joint(0.51, 0.09 * bend, 0.99),
        joint(0.59, 0.105 * bend, 1.09),
        joint(0.77, 0.06 * bend, 1.12),
        joint(1, 0, 1.21),
      ]);
    }
    const gap = 0.22 * cup + 0.62 - 0.26 * curl - 0.05 * pinch;
    const x = 0.18 + 0.08 * curl;
    // Midpoint of the index and thumb pads, at their third loft rings.
    const indexTip = 0.26 * 0.55 * curl;
    pad.set(
      (indexTip + 0.085 * (1.18 - indexTip) + x + 0.12) / 2,
      (-0.27 * 0.55 * curl - 0.08) / 2,
      (0.278 + 0.045 * (1 - curl) * 0.915 + 0.3 + gap) / 2,
    );
    thumb([
      [x, -0.12, 0.29 + gap, 0.012, 0.015],
      [x + 0.035, -0.11, 0.29 + gap, 0.106, 0.105],
      [x + 0.12, -0.08, 0.3 + gap, 0.163, 0.15],
      [x + 0.28, -0.045, 0.32 + gap, 0.17, 0.162],
      [0.71, 0.005, 0.32 + gap * 0.89, 0.156, 0.16],
      [0.85, 0.005, 0.3 + gap * 0.8, 0.175, 0.18],
      [1.07, -0.04, 0.32 + gap * 0.48, 0.215, 0.225],
      [1.31, -0.045, 0.335, 0.236, 0.218],
      [1.59, -0.04, 0.19, 0.205, 0.19],
    ]);
  };
  return root;
}
