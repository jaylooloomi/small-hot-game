import * as T from "three";

// One shared draw call for the two wings of every moth and the lantern sparks.
export function makeMoths(scene) {
  const swarm = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    6 * (2 * 5 + 16),
  );
  swarm.frustumCulled = false;
  scene.add(swarm);
  const pose = new T.Object3D(),
    color = new T.Color();
  let count = 0;
  function blade(x, y, z, w, h, angle, tint) {
    pose.position.set(x, y, z);
    pose.rotation.set(-0.67, 0.22, angle, "YXZ");
    pose.scale.set(w, h, 1);
    pose.updateMatrix();
    swarm.setMatrixAt(count, pose.matrix);
    swarm.setColorAt(count++, color.set(tint));
  }
  return function animate(lights, t, player) {
    count = 0;
    for (const l of lights) {
      const age = l.on ? t - l.litAt : Infinity;
      const startle =
        age < 2
          ? Math.sin(age * Math.PI * 0.5) * Math.exp(-age * 0.95) * 3.6
          : 0;
      const approach = Math.max(
        0,
        1 - Math.hypot(player.x - l.x, player.z - l.z) / 3,
      );
      for (let i = 0; i < 5; i++) {
        const phase = i * 2.399 + l.x;
        const orbit = phase + t * (1.2 + i * 0.15);
        const radius =
          0.69 + 0.22 * Math.cos(t + phase) + 0.28 * approach + startle;
        const x = l.x + radius * Math.cos(orbit);
        const y = 2 + 0.43 * Math.sin(orbit * 1.72) + 0.5 * startle;
        const z = l.z + radius * Math.sin(orbit);
        const flap = 0.74 * Math.sin(t * 21 + phase);
        for (const side of [-1, 1]) {
          blade(
            x + side * 0.064 * Math.cos(flap),
            y + 0.055 * Math.sin(flap),
            z,
            0.12,
            0.086,
            side * flap,
            l.on ? 0xffdc93 : 0x9beadd,
          );
        }
      }
      if (age < 1.2) {
        for (let i = 0; i < 16; i++) {
          const angle = i * 2.399;
          const radius = (1.7 + (i % 4) * 0.42) * age;
          const k = 1 - age / 1.2;
          blade(
            l.x + Math.cos(angle) * radius,
            2 + age * (4 + (i % 3)) - 4 * age * age,
            l.z + Math.sin(angle) * radius,
            0.12 * k,
            0.33 * k,
            angle + age * 3,
            0xffc653,
          );
        }
      }
    }
    swarm.count = count;
    swarm.instanceMatrix.needsUpdate = true;
    if (swarm.instanceColor) swarm.instanceColor.needsUpdate = true;
  };
}
