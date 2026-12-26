import * as T from "three";
import { climates, forecast, stream } from "./seasons.js";
const { sin, cos, PI } = Math;
const mod = (n, span) => n - span * Math.floor(n / span);
export function weather(scene) {
  const dummy = new T.Object3D(),
    points = [],
    found = new Set();
  const storage = "wild-magic.weather.v1";
  try {
    const ids = JSON.parse(localStorage.getItem(storage));
    if (Array.isArray(ids))
      for (const id of ids)
        if (Number.isInteger(id) && climates[id]) found.add(id);
  } catch {}
  function cloud(geometry, count) {
    const m = new T.InstancedMesh(
      geometry,
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      count,
    );
    m.frustumCulled = false;
    scene.add(m);
    return m;
  }
  const drops = cloud(new T.OctahedronGeometry(), 1200);
  const ripples = cloud(new T.RingGeometry(0.84, 1, 12), 120);
  const embers = cloud(new T.IcosahedronGeometry(1, 0), 180);
  const rainbow = new T.Group();
  for (let i = 0; i < 7; i++) {
    const arc = new T.Mesh(
      new T.RingGeometry(3.5 - i * 0.13, 3.64 - i * 0.13, 64, 1, 0, PI),
      new T.MeshBasicMaterial({
        color: new T.Color().setHSL(i * 0.124, 1, 0.69),
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    rainbow.add(arc);
  }
  scene.add(rainbow);
  let seed,
    event = -1,
    age = 0,
    current,
    elapsed = 0;
  function reset(value) {
    seed = value;
    elapsed = 0;
    event = -1;
    current = forecast(seed, 0);
    const random = stream(seed, 3);
    points.length = 0;
    for (let i = 0; i < 1200; i++)
      points.push([random() * 24, random() * 24, random() * 10, random()]);
  }
  function activate(id, pos, angle) {
    if (
      id !== current.spell ||
      current.intensity < 0.25 ||
      (event === current.index && age < 1)
    )
      return;
    event = current.index;
    age = 0;
    found.add(event);
    try {
      localStorage.setItem(storage, JSON.stringify([...found]));
    } catch {}
    rainbow.rotation.y = angle;
    rainbow.position.set(pos.x - 4 * sin(angle), 0.12, pos.z - 4 * cos(angle));
    embers.position.copy(pos);
  }
  function update(dt, pos, inside) {
    elapsed += dt;
    age += dt;
    current = forecast(seed, elapsed);
    const { index, intensity } = current;
    const rain = index === 0,
      snow = index === 1;
    const amount = inside ? 0 : intensity;
    drops.visible = amount > 0.01;
    drops.count = rain ? 1200 : snow ? 660 : 360;
    drops.material.opacity = amount * (rain ? 0.52 : 0.87);
    drops.material.color.set(rain ? 0xc7eaff : snow ? 0xfaffff : 0xff9dc7);
    ripples.visible = rain && drops.visible;
    ripples.material.opacity = amount * 0.53;
    if (drops.visible) {
      for (let i = 0; i < drops.count; i++) {
        const [u, v, w, k] = points[i];
        const speed = rain ? 13 + k * 3 : snow ? 1.35 + k : 1 + k;
        const y = mod(w - speed * elapsed, 10);
        const sway = rain ? 0 : sin(w + elapsed * 1.6) * 0.55;
        const x =
          pos.x + mod(u + elapsed * (rain ? 2.4 : 1) + sway - pos.x, 24) - 12;
        const z = pos.z + mod(v + sway - pos.z, 24) - 12;
        dummy.position.set(x, y, z);
        dummy.rotation.set(
          rain ? 0 : elapsed * 2 + u,
          rain ? 0 : w + elapsed,
          rain ? 0.17 : sway,
        );
        if (rain) dummy.scale.set(0.016, 0.28, 0.016);
        else if (snow) dummy.scale.setScalar(0.024 + 0.035 * k);
        else dummy.scale.set(0.068, 0.034, 0.115);
        dummy.updateMatrix();
        drops.setMatrixAt(i, dummy.matrix);
        if (rain && i < ripples.count) {
          const a = 1 - y / 10;
          dummy.position.set(x - (2.4 * a * 10) / speed, 0.035, z);
          dummy.rotation.set(-PI / 2, 0, 0);
          dummy.scale.setScalar(0.04 + 0.19 * a);
          dummy.updateMatrix();
          ripples.setMatrixAt(i, dummy.matrix);
        }
      }
      drops.instanceMatrix.needsUpdate = true;
      if (rain) ripples.instanceMatrix.needsUpdate = true;
    }
    const fade = Math.max(0, Math.min(1, age * 3, (7 - age) / 1.5));
    rainbow.visible = event === 0 && fade > 0;
    if (rainbow.visible)
      rainbow.children.forEach((mesh) => (mesh.material.opacity = 0.75 * fade));
    embers.visible = event > 0 && fade > 0;
    if (embers.visible) {
      const butterfly = event === 2;
      embers.material.color.set(butterfly ? 0xffec85 : 0xff812c);
      embers.material.opacity = fade;
      for (let i = 0; i < embers.count; i++) {
        const [a, b, h, k] = points[butterfly ? i >> 1 : i];
        if (butterfly) {
          const side = i % 2 ? 1 : -1;
          const radius = 1 + k * 3,
            theta = a + age * 0.8;
          dummy.position.set(
            cos(theta) * radius + side * 0.085,
            1.7 + sin(b + age * 2),
            sin(theta) * radius,
          );
          dummy.rotation.set(0, 0, side * sin(age * 17 + b));
          dummy.scale.set(0.104, 0.025, 0.135);
        } else {
          // Three staggered launches. Stretch each spark along its velocity.
          const t = mod(age, 2.2) - k * 0.32;
          const vy = 6 + 0.33 * h,
            speed = 1 + b * 0.082;
          const y = 0.2 + vy * t - 4.905 * t * t;
          dummy.position.set(cos(a) * speed * t, y, sin(a) * speed * t);
          dummy.rotation.set(
            0,
            PI / 2 - a,
            Math.atan2(vy - 9.81 * t, speed),
            "YXZ",
          );
          if (t < 0 || y <= 0) dummy.scale.setScalar(0);
          else
            dummy.scale.set(
              0.075 + Math.abs(vy - 9.81 * t) * 0.014,
              0.023,
              0.023,
            );
        }
        dummy.updateMatrix();
        embers.setMatrixAt(i, dummy.matrix);
      }
      embers.instanceMatrix.needsUpdate = true;
    }
    return current;
  }
  return {
    reset,
    update,
    activate,
    entries: () =>
      climates.map(
        (c, i) =>
          c.name +
          " ＋ " +
          "焰泉日星森夢"[c.spell] +
          "　" +
          (found.has(i) ? c.discovery : "未發現"),
      ),
    get text() {
      return event >= 0 && age < 6
        ? climates[event].discovery + " ✦ " + found.size + "/3"
        : current.intensity < 0.25
          ? current.secondsLeft === 18
            ? "天氣轉換"
            : "晴間 · " + current.secondsLeft + " 秒"
          : current.name + " ＋ " + "焰泉日星森夢"[current.spell];
    },
  };
}
