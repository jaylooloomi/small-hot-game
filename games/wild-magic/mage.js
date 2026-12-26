import * as T from "three";

export function createMage(root, part, { gem, tube }) {
  const orb = new T.SphereGeometry(1, 16, 12);
  function joint(parent, x, y, z) {
    const group = new T.Group();
    parent.add(group);
    group.position.set(x, y, z);
    return group;
  }
  function fabric(parent, color, profile) {
    const geometry = new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      32,
    );
    return part(parent, geometry, color, 0, 0, 0, 1);
  }
  const gold = new T.MeshStandardMaterial({
    color: 0xfcbf52,
    metalness: 0.35,
    roughness: 0.36,
  });
  const coat = 0x383068,
    trim = 0x633dac,
    leather = 0x452039;
  const torso = joint(root, 0, 0.68, 0),
    head = joint(torso, 0, 0.84, 0);
  const skirt = fabric(torso, coat, [
    [0.02, -0.22],
    [0.45, -0.22],
    [0.43, -0.12],
    [0.27, 0.16],
    [0.32, 0.49],
    [0.16, 0.62],
    [0, 0.62],
  ]);
  part(torso, tube, gold, 0, -0.19, 0, 0.45, 0.044);
  part(torso, tube, leather, 0, 0.1, 0, 0.306, 0.096);
  part(torso, orb, 0xbc4053, 0, 0.56, 0, 0.39, 0.116, 0.35);
  part(head, orb, 0xffc797, 0, 0, 0, 0.314, 0.345, 0.325);
  part(head, orb, 0x5b302b, 0, 0.012, -0.105, 0.353, 0.36, 0.315);
  for (const side of [-1, 1]) {
    part(head, orb, 0x1c1830, side * 0.124, -0.023, 0.304, 0.032, 0.056, 0.023);
    part(head, orb, 0x713731, side * 0.29, -0.01, 0.082, 0.078, 0.22, 0.116);
  }
  const hat = joint(head, 0, 0.178, 0);
  fabric(hat, coat, [
    [0, -0.044],
    [0.69, -0.012],
    [0.76, 0.05],
    [0.72, 0.075],
    [0.46, 0.044],
    [0.42, 0.1],
    [0, 0.11],
  ]);
  fabric(hat, trim, [
    [0.45, 0.075],
    [0.39, 0.17],
    [0.32, 0.37],
    [0.205, 0.59],
    [0.105, 0.78],
    [0.012, 0.96],
  ]);
  part(hat, tube, gold, 0, 0.15, 0, 0.42, 0.087);
  part(hat, gem, gold, 0, 0.19, 0.439, 0.091, 0.137, 0.05);
  const scarf = joint(torso, 0.12, 0.53, -0.27);
  const ribbon = part(
    scarf,
    new T.BoxGeometry(0.16, 0.66, 0.047),
    0xd34546,
    0,
    -0.29,
    0,
    1,
  );
  const limbs = [];
  for (const side of [-1, 1]) {
    const hip = joint(root, side * 0.174, 0.61, 0),
      knee = joint(hip, 0, -0.25, 0);
    part(hip, orb, coat, 0, -0.125, 0, 0.107, 0.19, 0.105);
    part(knee, tube, leather, 0, -0.117, 0, 0.099, 0.267);
    part(knee, orb, leather, 0, -0.24, 0.054, 0.123, 0.108, 0.184);
    const arm = joint(torso, side * 0.305, 0.454, 0);
    part(arm, orb, trim, 0, -0.17, 0, 0.139, 0.244, 0.14);
    part(arm, tube, gold, 0, -0.32, 0, 0.138, 0.049);
    part(arm, orb, leather, 0, -0.414, 0.032, 0.107, 0.127, 0.105);
    limbs.push({ hip, knee, arm, side });
  }
  const staff = joint(limbs[1].arm, 0, -0.415, 0.082);
  part(staff, tube, 0x753f2f, 0, 0, 0, 0.037, 1.55);
  for (const y of [-0.73, 0.72]) part(staff, tube, gold, 0, y, 0, 0.066, 0.123);
  const jewel = part(
    staff,
    gem,
    new T.MeshBasicMaterial({ color: 0xffeda4 }),
    0,
    0.943,
    0,
    0.112,
    0.225,
  );
  const flash = new T.PointLight(0xffeda4, 0, 4);
  staff.add(flash);
  flash.position.y = 0.95;
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  let stride = 0,
    weight = 0;
  function pose(dt, time, speed, age, color, glide) {
    const { sin, cos, PI } = Math;
    const pulse = age < 0.8 ? sin((PI * age) / 0.8) : 0;
    weight = T.MathUtils.damp(
      weight,
      glide ? 0 : Math.min(1, speed / 3),
      12,
      dt,
    );
    stride += dt * Math.min(16, speed * 3.6);
    torso.position.y =
      0.68 + 0.014 * sin(time * 3) + 0.065 * weight * Math.abs(cos(stride));
    torso.rotation.x = 0.105 * weight - 0.14 * pulse;
    torso.rotation.y = 0.11 * weight * sin(stride);
    head.rotation.y = -torso.rotation.y;
    hat.rotation.z = 0.115 + 0.039 * sin(2 * stride) * weight;
    skirt.rotation.z = 0.05 * weight * sin(stride);
    scarf.rotation.x = 0.43 + 0.75 * weight + 0.13 * sin(time * 7);
    ribbon.rotation.z = 0.16 * sin(time * 5);
    for (const { hip, knee, arm, side } of limbs) {
      const swing = side * sin(stride) * weight;
      hip.rotation.x = 0.62 * swing;
      knee.rotation.x = 0.72 * weight * Math.max(0, -side * cos(stride));
      arm.rotation.z = side * (0.24 + 0.15 * weight + 0.21 * pulse);
      arm.rotation.x = -0.42 * swing - (side === 1 ? 0.47 + 1.35 * pulse : 0);
    }
    staff.rotation.x = -limbs[1].arm.rotation.x - 0.14 + 0.88 * pulse;
    jewel.material.color.set(color);
    flash.color.set(color);
    flash.intensity = 14 * pulse;
    jewel.rotation.y = time * 3;
  }
  return { pose, jewel };
}
