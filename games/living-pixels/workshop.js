import * as T from "three";
import { districts, slots, names, workshopState } from "./plan.js";

function furniture(kind, part) {
  const oak = 0xa06037,
    ink = 0x432439,
    light = 0xffc452,
    teal = 0x338f83,
    red = 0xee4836;
  const post = (x, h) => part(x, h / 2, 0, 0.13, h, 0.13, oak);
  const sides = [-1, 1];
  switch (kind) {
    case 1:
      post(0, 2.35);
      part(0, 2.32, 0, 2, 0.1, 0.12, ink);
      for (const i of sides) {
        part(i * 0.68, 1.91, 0, 0.5, 0.64, 0.5, red);
        part(i * 0.68, 1.91, 0, 0.53, 0.26, 0.53, light);
        part(i * 0.68, 1.46, 0, 0.08, 0.3, 0.08, red);
      }
      break;
    case 2:
      part(0, 0.57, 0, 1.9, 0.42, 0.92, oak);
      for (const i of sides) part(i * 0.67, 0.28, 0.38, 0.55, 0.55, 0.19, ink);
      for (let i = 0; i < 6; i++) {
        const x = i * 0.29 - 0.73,
          y = 1.12 + 0.18 * Math.cos(i * 2);
        part(x, 0.91, 0, 0.09, 0.49, 0.09, teal);
        part(x, y, 0, 0.33, 0.31, 0.4, [0xff7495, 0xffc040, 0xf8ddff][i % 3]);
      }
      break;
    case 3:
      part(0, 0.45, 0, 1.95, 0.9, 1, teal);
      part(0, 0.93, 0, 2.15, 0.12, 1.1, oak);
      for (const i of sides) post(i * 0.89, 2.18);
      for (let i = 0; i < 7; i++)
        part((i - 3) * 0.31, 2.21, 0, 0.31, 0.27, 1.44, i % 2 ? red : 0xffdab1);
      for (let i = -1; i <= 1; i++)
        part(i * 0.34, 1.12, 0.26, 0.19, 0.23, 0.19, light);
      break;
    case 4:
      for (const i of sides) part(i * 0.77, 0.26, 0, 0.17, 0.52, 0.68, ink);
      for (let i = -1; i <= 1; i++) part(0, 0.53, i * 0.25, 2, 0.12, 0.21, oak);
      part(0, 0.88, -0.36, 2, 0.38, 0.12, oak);
      break;
    case 5:
      for (const i of sides) post(i * 0.85, 2.58);
      part(0, 2.58, 0, 2.24, 0.24, 0.4, teal);
      for (let i = -1; i <= 1; i++) {
        part(i * 0.48, 2.15, 0, 0.23, 0.45, 0.25, light);
        part(i * 0.48, 1.72, 0, 0.11, 0.44, 0.09, i ? 0x67ffda : 0xfd7a86);
      }
      break;
    case 6:
      part(0, 0.25, 0, 1.37, 0.5, 0.94, 0xd77544);
      post(0, 1.65);
      for (let i = 0; i < 3; i++)
        part(
          [-0.32, 0.35, 0][i],
          1 + 0.45 * i,
          0,
          1.33 - 0.22 * i,
          0.43,
          0.82,
          [0x2e7768, teal, 0x7abe86][i],
        );
  }
}

export function workshop(scene, audio) {
  const $ = (id) => document.getElementById(id);
  let storage;
  try {
    storage = localStorage;
  } catch {}
  const load = () =>
    workshopState(
      storage,
      new URLSearchParams(location.hash.slice(1)).get("quay"),
    );
  let state = load();
  window.addEventListener("hashchange", () => {
    state = load();
    render();
  });
  const group = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    slots.length * 20,
  );
  scene.add(group);
  group.frustumCulled = false;
  group.castShadow = group.receiveShadow = true;
  const pose = new T.Object3D(),
    tint = new T.Color();
  const focus = new T.Vector3();
  const pads = slots.map((slot) => {
    const pad = new T.Mesh(
      new T.RingGeometry(0.95, 1.06, 32),
      new T.MeshBasicMaterial({ color: 0x78efd4, side: T.DoubleSide }),
    );
    pad.position.set(slot.x, 0.06, slot.z);
    pad.rotation.x = -Math.PI / 2;
    scene.add(pad);
    return pad;
  });
  let active = false,
    district = 1,
    index = 7;
  let cutaway = 0;
  function render() {
    let count = 0;
    slots.forEach(({ x, z, side }, i) => {
      furniture(Number(state.plan[i]), (dx, y, dz, w, h, d, color) => {
        const scale = !active && cutaway & (1 << i) ? 0.18 : 1;
        pose.position.set(x + dx, y * scale, z - side * dz);
        pose.scale.set(w, h * scale, d);
        pose.updateMatrix();
        group.setMatrixAt(count, pose.matrix);
        group.setColorAt(count++, tint.set(color));
      });
      pads[i].visible = active && district === slots[i].district;
      pads[i].material.color.set(i === index ? 0xffac35 : 0x78efd4);
    });
    group.count = count;
    group.instanceMatrix.needsUpdate = true;
    if (group.instanceColor) group.instanceColor.needsUpdate = true;
    focus.set(districts[district], 0, 0);
    $("district").textContent = ["西碼頭", "西橋街", "東橋街", "東碼頭"][
      district
    ];
    $("store").textContent = state.visiting
      ? "訪客預覽 · 改動僅留在此頁"
      : !state.persisted
        ? "儲存失敗 · 改動僅留在此頁"
        : "自動儲存於本機";
    $("home").hidden = !state.visiting;
    $("studio").textContent = state.visiting ? "參觀布置" : "布置";
    $("undo").disabled = !state.canUndo;
    $("position").textContent =
      (slots[index].side < 0 ? "北" : "南") +
      "岸 " +
      ((index % 3) + 1) +
      " · " +
      names[Number(state.plan[index])];
    $("erase").disabled = state.plan[index] === "0";
    $("place").textContent = state.plan[index] === "0" ? "放置" : "替換";
  }
  function select(i) {
    index = i;
    district = slots[i].district;
    render();
  }
  function shift(by) {
    select(((district + by + 4) % 4) * 6 + (index % 6));
  }
  $("west").onclick = () => shift(-1);
  $("east").onclick = () => shift(1);
  $("slot").onclick = () => select(district * 6 + ((index + 1) % 6));
  $("undo").onclick = () => {
    state.undo();
    render();
  };
  $("home").onclick = () => {
    state.leave();
    history.replaceState(null, "", location.pathname + location.search);
    render();
  };
  names.slice(1).forEach((name, i) => $("item").add(new Option(name, i + 1)));
  function place(kind) {
    if (state.place(index, kind)) {
      audio.play(kind ? "plant" : "remove");
      render();
    }
  }
  $("place").onclick = () => place(Number($("item").value));
  $("erase").onclick = () => place(0);
  function open(pos) {
    active = true;
    const closest = slots.reduce(
      (best, s, i) =>
        Math.hypot(s.x - pos.x, s.z - pos.z) <
        Math.hypot(slots[best].x - pos.x, slots[best].z - pos.z)
          ? i
          : best,
      0,
    );
    select(closest);
    document.body.classList.add("editing");
  }
  function close() {
    active = false;
    document.body.classList.remove("editing");
    render();
  }
  render();
  return {
    focus,
    open,
    close,
    update(player) {
      if (active) return;
      let mask = 0;
      slots.forEach(({ x, z }, i) => {
        if (state.plan[i] === "0") return;
        const dz = z - player.z;
        if (dz > -0.6 && dz < 3.6 && Math.abs(x - player.x - 0.23 * dz) < 1.42)
          mask |= 1 << i;
      });
      if (mask !== cutaway) {
        cutaway = mask;
        render();
      }
    },
    get active() {
      return active;
    },
    get plan() {
      return state.plan;
    },
    point(ray) {
      const p = ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0)),
        new T.Vector3(),
      );
      if (!p) return;
      const i = slots.findIndex(
        (s) =>
          s.district === district && Math.hypot(s.x - p.x, s.z - p.z) < 1.25,
      );
      if (i >= 0) select(i);
    },
  };
}
