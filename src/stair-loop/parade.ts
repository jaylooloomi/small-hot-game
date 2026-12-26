import * as T from "three";

// Keep a bounded history of world positions, sampled in travel time so
// the trail retains its length as the sandbox speed changes.
export function createParade(scene: T.Scene, capacity: number) {
  const shape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.46 : 1;
    const x = Math.sin(a) * r,
      y = Math.cos(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const length = 5;
  const stars = new T.InstancedMesh(
    new T.ShapeGeometry(shape),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    capacity * length,
  );
  stars.frustumCulled = false;
  stars.visible = false;
  scene.add(stars);
  const trail = Array.from({ length: capacity }, () =>
    Array.from({ length }, () => new T.Vector3()),
  );
  const stamp = new T.Object3D();
  const gold = new T.Color(0xffb31c),
    light = new T.Color(0xfffee0);
  for (let i = 0; i < capacity * length; i++)
    stars.setColorAt(i, i % 2 ? light : gold);
  let age = 0,
    head = 0,
    samples = 0;
  function clear() {
    age = head = samples = 0;
    stars.visible = false;
  }
  function draw(
    birds: { root: T.Object3D }[],
    count: number,
    dt: number,
    camera: T.Camera,
  ) {
    age += dt;
    if (age >= 0.16 || !samples) {
      age %= 0.16;
      head = (head + 1) % length;
      samples = Math.min(length, samples + 1);
      for (let i = 0; i < count; i++) {
        trail[i][head].copy(birds[i].root.position);
        trail[i][head].z +=
          0.34 * Math.sin(i * 7 + (head * 2 * Math.PI) / length);
      }
    }
    let n = 0;
    for (let i = 0; i < count; i++)
      for (let j = 0; j < samples; j++) {
        const f = (j + age / 0.16) / length;
        stamp.position.copy(trail[i][(head - j + length) % length]);
        stamp.position.y += 0.25 + f * 0.45;
        stamp.quaternion.copy(camera.quaternion);
        stamp.rotateZ(i + f * 3);
        stamp.scale.setScalar(0.12 * (1 - f));
        stamp.updateMatrix();
        stars.setMatrixAt(n++, stamp.matrix);
      }
    stars.visible = true;
    stars.count = n;
    stars.instanceMatrix.needsUpdate = true;
  }
  return { draw, clear };
}
