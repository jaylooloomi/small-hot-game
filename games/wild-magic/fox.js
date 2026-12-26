import * as T from "three";

// Orbit the central meadow until the player answers the fox's call.
export function foxEncounter(
  scene,
  part,
  { ball, cone, gem, ring },
  colors,
  names,
) {
  const fox = new T.Group();
  scene.add(fox);
  const fur = new T.MeshStandardMaterial({ color: 0xf57430 }),
    cream = new T.MeshStandardMaterial({ color: 0xffedcc }),
    black = new T.MeshStandardMaterial({ color: 0x302336 });
  const mark = new T.MeshBasicMaterial();
  const body = part(fox, ball, fur, 0, 0.56, 0, 0.34, 0.36, 0.63);
  part(fox, ball, cream, 0, 0.52, 0.38, 0.29, 0.33, 0.27);
  part(fox, ball, fur, 0, 0.95, 0.47, 0.47, 0.43, 0.39);
  part(fox, ball, cream, 0, 0.84, 0.78, 0.28, 0.18, 0.22);
  part(fox, ball, black, 0, 0.91, 0.98, 0.074, 0.05, 0.05);
  const legs = [];
  for (const side of [-1, 1]) {
    part(fox, cone, fur, 0.28 * side, 1.36, 0.46, 0.19, 0.53).rotation.z =
      -0.19 * side;
    part(fox, cone, black, 0.32 * side, 1.54, 0.46, 0.065, 0.18).rotation.z =
      -0.19 * side;
    part(fox, ball, black, 0.207 * side, 1, 0.813, 0.047, 0.069, 0.036);
    for (const end of [-1, 1])
      legs.push(
        part(fox, ball, black, side * 0.19, 0.26, 0.33 * end, 0.09, 0.26, 0.1),
      );
  }
  const tail = new T.Group();
  tail.position.set(0, 0.52, -0.38);
  fox.add(tail);
  part(tail, ball, fur, 0, 0.18, -0.42, 0.23, 0.24, 0.54).rotation.x = 0.48;
  part(tail, cone, cream, 0, 0.42, -0.87, 0.2, 0.48).rotation.x = -1.07;
  const badge = part(fox, gem, mark, 0, 2.03, 0, 0.2, 0.36, 0.2);
  const hoop = part(fox, ring, mark, 0, 0.025, 0, 1.14);
  hoop.rotation.x = Math.PI / 2;
  const point = fox.position;
  let state, deadline, phase, sign, id, elapsed;
  function clear() {
    state = "waiting";
    fox.visible = false;
    elapsed = 0;
  }
  clear();
  function distance(p) {
    return Math.hypot(point.x - p.x, point.z - p.z);
  }
  function orbit() {
    point.set(10 * Math.sin(phase), 0, 10 * Math.cos(phase));
    fox.rotation.y = phase + (sign * Math.PI) / 2;
  }
  return {
    point,
    clear,
    get active() {
      return state === "wild";
    },
    get friend() {
      return state === "friend";
    },
    get element() {
      return id;
    },
    start(p, time, random = Math.random) {
      if (state !== "waiting") return;
      state = "wild";
      deadline = time + 20;
      fox.visible = true;
      sign = random() < 0.5 ? -1 : 1;
      id = Math.floor(random() * 6);
      phase = Math.atan2(p.x, p.z) + sign * 0.95;
      mark.color.set(colors[id]);
      hoop.visible = true;
      orbit();
    },
    cast(spell, p) {
      if (state !== "wild" || distance(p) > 3 || spell !== id) return false;
      state = "friend";
      hoop.visible = false;
      return true;
    },
    update(p, time, dt) {
      if (state === "waiting") return "";
      if (state === "wild" && time >= deadline) {
        state = "gone";
        fox.visible = false;
      }
      if (state === "gone")
        return time < deadline + 3 ? "星狐已離開 · 下輪再遇" : "";
      const d = distance(p);
      let running = false;
      if (state === "wild") {
        running = d > 2.6;
        if (running) {
          phase += sign * dt * 0.32;
          orbit();
        } else fox.rotation.y = Math.atan2(p.x - point.x, p.z - point.z);
      } else if (d > 1.7) {
        running = true;
        fox.rotation.y = Math.atan2(p.x - point.x, p.z - point.z);
        const step = Math.min(d - 1.7, dt * 12) / d;
        point.x += (p.x - point.x) * step;
        point.z += (p.z - point.z) * step;
      }
      elapsed += dt * (running ? 13 : 3);
      point.y = Math.abs(Math.sin(elapsed)) * (running ? 0.14 : 0.03);
      body.rotation.x = 0.08 * Math.sin(elapsed);
      tail.rotation.y = 0.32 * Math.cos(elapsed);
      legs.forEach(
        (leg, i) =>
          (leg.rotation.x =
            (i === 0 || i === 3 ? 1 : -1) *
            Math.sin(elapsed) *
            (running ? 0.68 : 0.04)),
      );
      badge.rotation.y = time * 2;
      badge.position.y = 1.98 + 0.09 * Math.sin(time * 4);
      if (state === "friend") return "星狐同行 · 奔跑加速";
      return (
        (distance(p) <= 3
          ? "施放「" + names[id] + "」結伴"
          : "追星狐 · " + Math.ceil(distance(p)) + " m") +
        "　" +
        Math.ceil(deadline - time) +
        " 秒"
      );
    },
  };
}
