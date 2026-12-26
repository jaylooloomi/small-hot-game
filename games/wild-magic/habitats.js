import * as T from "three";

// Each pair is reversible. The second element determines the habitat.
export const recipes = [
  ["森", "鳳凰花田"],
  ["星", "冰晶湖"],
  ["夢", "金蝶花海"],
  ["泉", "浮星群島"],
  ["焰", "火楓林"],
  ["日", "月光菇圈"],
];
const hues = [0xff572d, 0x59edff, 0xffca32, 0xad96ff, 0xe55a27, 0xff88e9];
export function habitats(scene, shapes) {
  const patches = [],
    found = new Set(),
    dummy = new T.Object3D();
  let last = null,
    notice = "",
    until = 0;
  const key = "wild-magic.discoveries.v1";
  try {
    const ids = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(ids))
      for (const id of ids)
        if (Number.isInteger(id) && id >= 0 && id < recipes.length)
          found.add(id);
  } catch {}
  function remove(index = 0) {
    const { group } = patches.splice(index, 1)[0];
    scene.remove(group);
    for (const m of group.children) {
      m.dispose();
      m.material.dispose();
    }
  }
  function create(id, pos, time, random) {
    for (let j = patches.length - 1; j >= 0; j--) {
      if (patches[j].group.position.distanceTo(pos) < 6) remove(j);
    }
    if (patches.length >= 8) remove();
    const group = new T.Group(),
      layers = new Map();
    group.position.set(pos.x, 0, pos.z);
    scene.add(group);
    function add(
      shape,
      color,
      x,
      y,
      z,
      w,
      h,
      d = w,
      tilt = 0,
      yaw = 0,
      glow = false,
    ) {
      const key = shape + glow;
      if (!layers.has(key)) layers.set(key, { shape, glow, items: [] });
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, yaw, tilt, "YXZ");
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      layers.get(key).items.push([dummy.matrix.clone(), new T.Color(color)]);
    }
    const hue = hues[id];
    const lake = id === 1 || id === 3;
    if (lake) {
      add("tube", id === 1 ? 0x43bacc : 0x5443aa, 0, 0.035, 0, 3.6, 0.08);
      for (let i = 0; i < 40; i++)
        add(
          "ball",
          0x8994a2,
          3.6 * Math.cos(i),
          0.1,
          3.6 * Math.sin(i),
          0.38,
          0.23,
        );
    }
    for (let k = 0; k < (id === 4 ? 7 : 26); k++) {
      const a = k * 2.4,
        r = 1.4 + random() * 2,
        x = r * Math.cos(a),
        z = r * Math.sin(a),
        h = 0.45 + random() * 0.64;
      switch (id) {
        case 0:
        case 2:
          add("tube", 0x35804b, x, h / 2, z, 0.04, h);
          for (let j = 0; j < 7; j++) {
            const b = (j * Math.PI * 2) / 7;
            add(
              "ball",
              j % 2 ? hue : 0xff9933,
              x + 0.2 * Math.sin(b),
              h,
              z + 0.2 * Math.cos(b),
              0.12,
              0.09,
              0.22,
              0,
              b,
            );
          }
          add("ball", 0xfff5ae, x, h + 0.09, z, 0.14, 0.12);
          break;
        case 1:
          add(
            "gem",
            0x56dfef,
            x,
            h * 0.82,
            z,
            0.27,
            h,
            0.27,
            ((k % 3) - 1) * 0.24,
            a,
          );
          add("gem", 0xe5ffff, x, h * 1.62, z, 0.08, 0.18, 0.08, 0, 0, true);
          break;
        case 3:
          add("cone", 0x645287, x, h, z, 0.37, 0.68, 0.37, Math.PI);
          add("tube", 0x8bd485, x, h + 0.35, z, 0.37, 0.08);
          add("gem", 0xffed97, x, h + 0.68, z, 0.09, 0.18, 0.09, 0, 0, true);
          break;
        case 4:
          add("tube", 0x6b352a, x, h, z, 0.12, h * 2);
          for (let j = 0; j < 6; j++)
            add(
              "ball",
              j % 2 ? hue : 0xff9e28,
              x + 0.48 * Math.cos(j),
              2 * h + j * 0.14,
              z + 0.48 * Math.sin(j),
              0.7,
              0.44,
            );
          break;
        case 5:
          add("tube", 0xffedde, x, h / 2, z, 0.11, h);
          add("ball", hue, x, h, z, 0.4, 0.26);
          for (let j = 0; j < 4; j++)
            add(
              "ball",
              0xfffbde,
              x + 0.22 * Math.sin(j * 1.57),
              h + 0.21,
              z + 0.22 * Math.cos(j * 1.57),
              0.055,
              0.04,
              0.055,
              0,
              0,
              true,
            );
      }
    }
    for (const { shape, glow, items } of layers.values()) {
      const m = new T.InstancedMesh(
        shapes[shape],
        glow
          ? new T.MeshBasicMaterial()
          : new T.MeshStandardMaterial({ flatShading: true }),
        items.length,
      );
      items.forEach(([mat, c], i) => {
        m.setMatrixAt(i, mat);
        m.setColorAt(i, c);
      });
      group.add(m);
    }
    const wings = new T.InstancedMesh(
      shapes.ball,
      new T.MeshBasicMaterial({ color: id === 2 ? 0xffeb65 : hue }),
      24,
    );
    wings.frustumCulled = false;
    group.add(wings);
    patches.push({ group, wings, time, id });
  }
  return {
    cast(id, pos, time, names, random = Math.random) {
      if (
        last &&
        time - last.time < 5 &&
        last.pos.distanceTo(pos) < 4 &&
        names[last.id] === recipes[id][0]
      ) {
        create(id, pos, time, random);
        const fresh = !found.has(id);
        found.add(id);
        if (fresh) {
          try {
            localStorage.setItem(key, JSON.stringify([...found]));
          } catch {}
        }
        notice = (fresh ? "新發現 ✧ " : "✧ ") + recipes[id][1];
        until = time + 3;
        last = null;
      } else {
        last = { id, time, pos: pos.clone() };
        until = 0;
      }
    },
    update(time, pos, names) {
      for (const patch of patches) {
        const { group, wings, id } = patch,
          age = time - patch.time;
        group.scale.y =
          Math.min(1, age * 1.6) +
          0.08 * Math.sin(age * 7) * Math.exp(-age * 2);
        group.scale.y = Math.max(0.001, group.scale.y);
        for (let j = 0; j < 24; j++) {
          const sign = j % 2 ? 1 : -1,
            a = (j >> 1) * 2.4 + age * 0.68;
          dummy.position.set(
            2.6 * Math.cos(a) + sign * 0.1,
            1.55 + 0.52 * Math.sin(3 * a + age),
            2.6 * Math.sin(a),
          );
          dummy.rotation.set(0, 0, sign * Math.sin(age * 15 + a));
          dummy.scale.set(0.13, 0.025, 0.092);
          dummy.updateMatrix();
          wings.setMatrixAt(j, dummy.matrix);
        }
        wings.instanceMatrix.needsUpdate = true;
      }
      const near = last && time - last.time < 5 && last.pos.distanceTo(pos) < 4;
      const next = near
        ? recipes.findIndex(([first]) => first === names[last.id])
        : -1;
      const hint =
        time < until
          ? notice
          : near
            ? names[last.id] + " → " + names[next] + "　" + recipes[next][1]
            : found.size === 6
              ? "全圖鑑完成 ✧"
              : "試試 " +
                recipes[recipes.findIndex((_, i) => !found.has(i))][0] +
                " 術起手";
      return "圖鑑 " + found.size + "/6　" + hint;
    },
    surface(pos) {
      for (let j = patches.length - 1; j >= 0; j--) {
        const { group, id } = patches[j];
        if (
          Math.hypot(pos.x - group.position.x, pos.z - group.position.z) <= 3.6
        )
          return id;
      }
      return -1;
    },
    entries(names) {
      return recipes.map(([first, title], i) =>
        found.has(i)
          ? first + " → " + names[i] + "　" + title
          : first + " → ？　尚未發現",
      );
    },
    clear() {
      while (patches.length) remove();
      last = null;
      until = 0;
    },
  };
}
