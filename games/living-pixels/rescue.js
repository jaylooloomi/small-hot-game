import * as T from "three";
import { sites, mission } from "./routes.js";

export function landmarks(box, round, leaf) {
  const red = 0xd84631,
    wood = 0x703938,
    cream = 0xffedce;
  for (const { x, z } of sites) {
    for (let i = 0; i < 3; i++)
      box(
        x,
        0.04 + i * 0.04,
        z,
        2.6 - i * 0.4,
        0.06,
        2.6 - i * 0.4,
        0x9d7b65,
        round,
      );
  }
  for (let i = 0; i < 6; i++)
    box(
      -30,
      i + 0.5,
      -10,
      2.3 - i * 0.17,
      1,
      2.3 - i * 0.17,
      i % 2 ? red : cream,
      round,
    );
  box(-30, 6, -10, 2, 0.26, 2, wood, round);
  box(-30, 6.8, -10, 1, 1.4, 1, 0xffdf77, round, false);
  box(-30, 7.7, -10, 1.7, 0.55, 1.7, red, round);
  for (const sign of [-1, 1]) {
    box(30 + sign * 2, 2.3, -8, 0.38, 4.6, 0.38, red, round);
    box(30 + sign * 2, 0.35, -8, 0.5, 0.7, 0.5, wood, round);
    box(30 + sign * 1.35, 3, -8, 0.25, 0.6, 0.25, 0xffca62, round, false);
  }
  box(30, 3.5, -8, 5.8, 0.27, 0.35, red);
  box(30, 4.6, -8, 6.8, 0.4, 0.7, wood);
  box(30, 4.28, -8, 6.4, 0.23, 0.5, red);
  for (let i = 0; i < 19; i++) {
    const x = -35 + i * 0.55,
      z = 10 + Math.sin(i) * 1.5,
      h = 2 + Math.cos(i * 4) * 1.5;
    box(x, h / 2, z, 0.095, h, 0.095, 0x76a155, round);
    for (const side of [-1, 1])
      box(x + side * 0.32, h, z, 0.68, 0.15, 0.3, 0x469e78, leaf).rotation.z =
        side * 0.45;
  }
  box(34, 2, 9, 1.8, 4, 1.8, cream, round);
  box(34, 4.35, 9, 1.9, 0.9, 1.9, red, round);
}

export function makeRescue(scene, mesh, leaf, round) {
  const cat = new T.Group(),
    rotor = new T.Group(),
    marker = new T.Group();
  scene.add(cat, rotor, marker);
  rotor.position.set(34, 3.8, 10.8);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    mesh(
      rotor,
      1.5 * Math.cos(a),
      1.5 * Math.sin(a),
      0,
      2.9,
      0.46,
      0.15,
      0xe1b37b,
    ).rotation.z = a;
  }
  mesh(rotor, 0, 0, 0.2, 0.45, 0.45, 0.4, 0xa94329, leaf);
  const fur = 0xff9135;
  const part = (x, y, z, w, h, d, c = fur) => mesh(cat, x, y, z, w, h, d, c);
  part(0, 0.42, 0, 0.55, 0.45, 0.9);
  part(0, 0.78, 0.4, 0.76, 0.61, 0.58);
  part(0, 0.64, 0.71, 0.41, 0.22, 0.08, 0xffefcf);
  const paws = [];
  for (const s of [-1, 1]) {
    part(0.23 * s, 1.13, 0.36, 0.2, 0.28, 0.25);
    part(0.2 * s, 0.85, 0.71, 0.1, 0.14, 0.06, 0x142434);
    for (const dir of [-1, 1])
      paws.push(part(0.17 * s, 0.17, 0.31 * dir, 0.18, 0.34, 0.18, 0xffe2be));
  }
  const tail = part(0, 0.75, -0.48, 0.14, 0.86, 0.14);
  part(0, 0.6, 0.12, 0.62, 0.14, 0.17, 0xe73b32);
  mesh(marker, 0, 0, 0, 0.32, 0.48, 0.32, 0xffcc54, leaf, false);
  const heart = new T.Group();
  scene.add(heart);
  const pattern = [
    "0110110",
    "1111111",
    "1111111",
    "0111110",
    "0011100",
    "0001000",
  ];
  pattern.forEach((row, j) =>
    [...row].forEach((bit, i) => {
      if (bit === "1")
        mesh(
          heart,
          (i - 3) * 0.13,
          -j * 0.13,
          0,
          0.14,
          0.14,
          0.14,
          0xff4876,
          undefined,
          false,
        );
    }),
  );
  heart.rotation.order = "YXZ";
  heart.rotation.set(-0.67, 0.22, 0);
  let arrival = -Infinity,
    celebrating = false;
  const key = "glyph-harbor.rescues.v1";
  let saved = 0,
    route,
    stage,
    trail = [];
  try {
    saved = Number(localStorage.getItem(key)) & 15;
  } catch {}
  const button = document.getElementById("quest"),
    hint = document.getElementById("clue");
  const target = () => sites[stage === 1 ? route.to : route.from];
  function reset(seed) {
    route = mission(seed);
    stage = 0;
    arrival = -Infinity;
    trail = [];
    cat.position.set(target().x, 0.14, target().z);
    cat.rotation.y = 0;
    hint.textContent = "";
  }
  function update(pos, t, dt, auto) {
    rotor.rotation.z = t * 0.65;
    const here = target(),
      d = Math.hypot(pos.x - here.x, pos.z - here.z);
    if (!auto && d < 1.65 && stage < 2) {
      stage++;
      if (stage === 2) {
        saved |= 1 << route.to;
        try {
          localStorage.setItem(key, String(saved));
        } catch {}
        arrival = t;
        cat.rotation.y = 0.2;
      }
    }
    if (stage === 1) {
      const last = trail.at(-1) ?? cat.position;
      if (Math.hypot(pos.x - last.x, pos.z - last.z) > 0.19)
        trail.push(pos.clone());
      if (trail.length > 4) {
        const dest = trail[0],
          delta = dest.clone().sub(cat.position);
        delta.y = 0;
        cat.rotation.y = Math.atan2(delta.x, delta.z);
        const step = Math.min(dt * 6, delta.length());
        if (step >= delta.length()) trail.shift();
        cat.position.addScaledVector(delta.normalize(), step);
        cat.position.y = 0.12 + Math.abs(Math.sin(t * 11)) * 0.1;
      }
    }
    const elapsed = t - arrival;
    celebrating = elapsed < 3.4;
    if (stage === 2) {
      const home = sites[route.to];
      cat.position.x = T.MathUtils.damp(
        cat.position.x,
        home.x - Math.sign(home.x) * 1.65,
        6,
        dt,
      );
      cat.position.z = T.MathUtils.damp(cat.position.z, home.z, 6, dt);
      cat.position.y =
        0.14 +
        (elapsed < 1.2
          ? 0.64 * Math.abs(Math.sin((elapsed * Math.PI) / 0.6))
          : 0);
    }
    heart.visible = celebrating;
    if (celebrating) {
      heart.position.copy(cat.position);
      heart.position.y += 2.55;
      heart.scale.setScalar(1 + 0.12 * Math.sin(t * 8));
    }
    tail.rotation.z = Math.sin(t * 3) * 0.42;
    paws.forEach(
      (p, i) =>
        (p.rotation.x =
          stage === 1 && trail.length > 4
            ? Math.sin(t * 13) * (i === 0 || i === 3 ? 0.6 : -0.6)
            : 0),
    );
    marker.visible = stage < 2;
    marker.position.set(target().x, 2.3 + 0.23 * Math.sin(t * 4), target().z);
    marker.rotation.y = t;
    button.textContent =
      (stage === 2 ? "已送達" : stage === 1 ? "帶貓回家" : "尋貓") +
      " " +
      saved.toString(2).replaceAll("0", "").length +
      "/4";
    hint.textContent =
      stage === 2
        ? "小橘已回到" + sites[route.to].name + "　◆"
        : auto
          ? ""
          : stage === 1
            ? "帶小橘去" + target().name + " ・ " + target().clue
            : "找小橘 ・ " + target().clue;
  }
  return {
    reset,
    update,
    target,
    get following() {
      return stage === 1;
    },
    get celebrating() {
      return celebrating;
    },
  };
}
