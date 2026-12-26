import * as T from "three";

export const blooms = [
  { name: "螢柳", color: 0x35ba8e, event: "流螢之舞" },
  { name: "鷺松", color: 0x739bd5, event: "白鷺歸巢" },
  { name: "燈楓", color: 0xed6040, event: "天燈祭" },
];

export function createFestival(scene) {
  const batch = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial(),
    256,
  );
  batch.frustumCulled = false;
  scene.add(batch);
  const shape = new T.Object3D(),
    tint = new T.Color();
  let count = 0;
  function piece(x, y, z, w, h, d, color, angle = 0) {
    shape.position.set(x, y, z);
    shape.scale.set(w, h, d);
    shape.rotation.z = angle;
    shape.updateMatrix();
    batch.setMatrixAt(count, shape.matrix);
    batch.setColorAt(count++, tint.set(color));
  }
  function flight(kind, center, t, spread, n) {
    for (let i = 0; i < n; i++) {
      const phase = i * 2.4,
        a = phase + t * 0.7;
      const radius = spread * (0.4 + (0.6 * (i % 7)) / 7);
      const x = center.x + radius * Math.cos(a),
        z = center.z + radius * Math.sin(a);
      const y = 2.3 + 0.8 * Math.sin(t * 2 + phase);
      if (kind === 0) {
        const size = 0.12 + 0.08 * Math.cos(t * 5 + i);
        piece(x, y, z, size, size, size, 0xfaff75);
      } else if (kind === 1) {
        const flap = 0.85 * Math.sin(9 * t + i);
        for (const side of [-1, 1])
          piece(
            x + side * 0.25 * Math.cos(flap),
            y + 1 + 0.25 * Math.sin(flap),
            z,
            0.54,
            0.11,
            0.27,
            0xe7ffff,
            side * flap,
          );
        piece(x, y + 1, z, 0.16, 0.16, 0.55, 0xfff6d9);
      } else {
        const rise = (t * 0.85 + i * 1.76) % 6;
        piece(x, rise + 0.85, z, 0.44, 0.6, 0.44, 0xff652d);
        piece(x, rise + 0.65, z, 0.46, 0.17, 0.46, 0xffed96);
      }
    }
  }
  return (trees, clock, win, hero, kind) => {
    count = 0;
    if (win) flight(kind, hero, clock - win, 8, [145, 32, 52][kind]);
    else
      for (const tree of trees) {
        const age = clock - tree.userData.born;
        tree.scale.setScalar(Math.min(1, age * 2));
        flight(
          tree.userData.kind,
          tree.position,
          age,
          2.4,
          [10, 2, 3][tree.userData.kind],
        );
      }
    batch.count = count;
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
  };
}
