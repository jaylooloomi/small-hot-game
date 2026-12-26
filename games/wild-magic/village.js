import { towers as titles, seal, attempt, describe, phase } from "./seals.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
const { sin, cos, PI, hypot } = Math;
const V = T.Vector3;
const polar = (a, r) => new V(sin(a) * r, 0, cos(a) * r);
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
const closest = new V();
function project(a, b, p) {
  const x = b.x - a.x,
    z = b.z - a.z;
  const t = T.MathUtils.clamp(
    ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1),
    0,
    1,
  );
  return closest.set(a.x + t * x, 0, a.z + t * z);
}

export function villageLayout() {
  const towers = Array.from({ length: 10 }, (_, i) => {
    const a = (i * PI) / 5,
      p = polar(a, 26),
      door = polar(a, 21);
    const edge = (k) => polar(a + PI + (k * PI) / 10, 3).add(p);
    const walls = Array.from({ length: 18 }, (_, j) => [
      edge(j + 1),
      edge(j + 2),
    ]);
    return { a, p, door, walls };
  });
  // Travel via the open central meadow and the inward-facing doors.
  const waypoints = towers.flatMap(({ a, door, p }) => [
    door,
    p,
    polar(a, 31),
    polar(a + 0.157, 26),
    polar(a - 0.157, 26),
  ]);
  function clear(a, b) {
    for (const tower of towers) {
      if (dist(project(a, b, tower.p), tower.p) > 3.55) continue;
      for (const [c, d] of tower.walls) {
        if (
          dist(project(a, b, c), c) < 0.45 ||
          dist(project(a, b, d), d) < 0.45 ||
          dist(project(c, d, a), a) < 0.45 ||
          dist(project(c, d, b), b) < 0.45
        )
          return false;
        const side = (u, v, w) =>
          (v.x - u.x) * (w.z - u.z) - (v.z - u.z) * (w.x - u.x);
        if (
          side(a, b, c) * side(a, b, d) < 0 &&
          side(c, d, a) * side(c, d, b) < 0
        )
          return false;
      }
    }
    return true;
  }
  const edges = waypoints.map((a) =>
    waypoints.filter((b) => a !== b && clear(a, b)),
  );
  function route(start, end) {
    if (clear(start, end)) return [end];
    // A* measures the distance walked, including the final approach through the doorway.
    const open = new Set([start]),
      costs = new Map([[start, 0]]),
      parent = new Map();
    const estimate = (p) => costs.get(p) + dist(p, end);
    while (open.size) {
      const current = [...open].reduce((a, b) =>
        estimate(a) < estimate(b) ? a : b,
      );
      if (current === end) {
        const result = [];
        for (let p = end; p !== start; p = parent.get(p)) result.unshift(p);
        return result;
      }
      open.delete(current);
      const candidates =
        current === start
          ? waypoints.filter((p) => clear(start, p))
          : [...edges[waypoints.indexOf(current)]];
      if (clear(current, end)) candidates.push(end);
      for (const next of candidates) {
        const score = costs.get(current) + dist(current, next);
        if (score >= (costs.get(next) ?? Infinity)) continue;
        costs.set(next, score);
        parent.set(next, current);
        open.add(next);
      }
    }
    return [end];
  }
  function collide(p) {
    for (const tower of towers) {
      if (dist(p, tower.p) > 3.7) continue;
      for (const [a, b] of tower.walls) {
        const q = project(a, b, p),
          r = dist(q, p);
        if (r < 0.51 && r > 0) {
          p.x += (p.x - q.x) * (0.51 / r - 1);
          p.z += (p.z - q.z) * (0.51 / r - 1);
        }
      }
    }
  }
  return { towers, route, collide };
}

// Bake identical stationary furnishings once and share them across all rooms.
function combine(parts) {
  const geometries = parts.map((mesh) => {
    const g = mesh.geometry.index
      ? mesh.geometry.toNonIndexed()
      : mesh.geometry.clone();
    mesh.updateMatrix();
    g.applyMatrix4(mesh.matrix);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3)
      mesh.material.color.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    return g;
  });
  const mesh = new T.Mesh(
    mergeGeometries(geometries),
    new T.MeshStandardMaterial({ vertexColors: true }),
  );
  mesh.receiveShadow = true;
  return mesh;
}
const box = new T.BoxGeometry();
export function createVillage(
  scene,
  layout,
  { tube, cone, gem, ring },
  part,
  colors,
  names,
) {
  const { towers } = layout;
  const chambers = [];
  const furnishings = [];
  const sphere = new T.SphereGeometry(1, 16, 10);
  const palettes = [0x3589af, 0x8b5286, 0x408273, 0xa35935, 0x514f98];
  const wallMaterial = new T.MeshStandardMaterial();
  const ornament = new T.MeshStandardMaterial({
    color: 0xe9af54,
    metalness: 0.42,
    roughness: 0.35,
  });
  for (const tower of towers) {
    const kind = chambers.length % 5;
    const room = new T.Group();
    scene.add(room);
    room.position.copy(tower.p);
    room.rotation.y = tower.a;
    const roof = new T.Group();
    room.add(roof);
    const panels = new T.InstancedMesh(box, wallMaterial, 18 * 7);
    const o = new T.Object3D();
    const pieces = [];
    for (let j = 0; j < 18; j++) {
      const a = PI + ((j + 1.5) * PI) / 10;
      const blocks = [];
      function block(r, y, w, h, d, color) {
        o.position.set(r * sin(a), y, r * cos(a));
        o.rotation.y = a;
        o.scale.set(w, h, d);
        o.updateMatrix();
        blocks.push([o.matrix.clone(), new T.Color(color)]);
      }
      block(2.96, 2, 0.99, 4, 0.18, j % 2 ? 0xf2cea1 : 0xecc89c);
      block(2.96, 0.22, 1, 0.44, 0.36, 0x715669);
      block(2.96, 3.83, 1, 0.22, 0.36, 0x553c42);
      if (j % 3 === 1) {
        block(2.96, 1.91, 0.74, 1.62, 0.29, 0x54333c);
        block(2.96, 1.91, 0.58, 1.44, 0.32, 0xffcb57);
        block(2.96, 1.91, 0.08, 1.44, 0.36, 0x553c42);
        block(2.96, 1.91, 0.58, 0.09, 0.36, 0x553c42);
      } else block(2.96, 2, 0.12, 3.9, 0.35, 0x674037);
      pieces.push({ a, blocks });
    }
    room.add(panels);
    panels.castShadow = true;
    panels.receiveShadow = true;
    panels.frustumCulled = false;
    const floor = part(room, tube, 0x915d46, 0, 0.02, 0, 3, 0.12);
    floor.receiveShadow = true;
    part(room, tube, palettes[kind], 0, 0.09, 0, 2.25, 0.045);
    part(room, ring, ornament, 0, 0.13, 0, 2.13).rotation.x = PI / 2;
    for (let j = 0; j < 8; j++) {
      const a = (j * PI) / 4;
      part(
        room,
        gem,
        ornament,
        1.86 * sin(a),
        0.14,
        1.86 * cos(a),
        0.12,
        0.04,
        0.26,
      ).rotation.y = a;
    }
    const cap = part(roof, cone, palettes[kind], 0, 5.45, 0, 3.6, 3.1);
    cap.castShadow = true;
    part(roof, tube, ornament, 0, 3.98, 0, 3.56, 0.15);
    part(roof, cone, 0x353559, 0, 7, 0, 1.18, 2.4);
    part(roof, gem, ornament, 0, 8.4, 0, 0.24, 0.6);
    const glyphs = [-1, 1].map((side) => {
      part(room, tube, 0x695373, side * 1.18, 0.49, 1.26, 0.37, 0.86);
      part(room, tube, ornament, side * 1.18, 0.92, 1.26, 0.43, 0.11);
      return part(
        room,
        gem,
        new T.MeshBasicMaterial(),
        side * 1.18,
        1.53,
        1.26,
        0.26,
        0.45,
      );
    });
    // Each chamber has a distinct instrument next to the crystal stands.
    const accent = palettes[kind];
    for (const side of [-1, 1]) {
      const x = side * 2.12;
      if (kind === 0) {
        part(room, tube, accent, x, 1.23, 0, 0.64, 0.08).rotation.z =
          Math.PI / 2;
        part(room, ring, ornament, x, 1.23, 0, 0.66).rotation.y = Math.PI / 2;
        part(room, tube, ornament, x, 0.39, 0, 0.075, 0.77);
      } else if (kind === 1) {
        for (let j = 0; j < 5; j++) {
          const h = 0.86 + j * 0.38;
          part(room, tube, ornament, x, h / 2, (j - 2) * 0.31, 0.115, h);
          part(room, tube, accent, x, h, (j - 2) * 0.31, 0.14, 0.08);
        }
      } else if (kind === 2) {
        part(room, tube, 0x623945, x, 0.49, 0, 0.34, 0.84);
        for (let j = 0; j < 7; j++) {
          const a = (j * Math.PI * 2) / 7;
          part(
            room,
            sphere,
            side > 0 ? 0x80c692 : 0xfca277,
            x + Math.cos(a) * 0.24,
            1.06,
            Math.sin(a) * 0.24,
            0.135,
            0.45,
            0.135,
          ).rotation.z = -Math.cos(a) * 0.8;
        }
      } else if (kind === 3) {
        part(room, cone, ornament, x, 0.6, 0, 0.42, 0.96);
        part(room, cone, ornament, x, 1.56, 0, 0.42, 0.96).rotation.z = Math.PI;
        for (const y of [0.13, 2.04])
          part(room, tube, 0x573433, x, y, 0, 0.53, 0.14);
        for (const z of [-0.48, 0.48])
          part(room, tube, ornament, x, 1.06, z, 0.038, 1.9);
      } else {
        part(room, tube, accent, x, 0.46, 0, 0.28, 0.88);
        part(room, sphere, 0x78a5ed, x, 1.47, 0, 0.39);
        for (const tilt of [-0.7, 0.7])
          part(room, ring, ornament, x, 1.47, 0, 0.65).rotation.x = tilt;
      }
    }
    const fixed = room.children.filter(
      (m) => m.isMesh && m !== panels && !glyphs.includes(m),
    );
    furnishings[kind] ??= combine(fixed);
    room.remove(...fixed);
    room.add(furnishings[kind].clone());
    chambers.push({ kind, tower, panels, pieces, roof, glyphs, mask: -1 });
  }
  let inside,
    score = 0,
    notice = "",
    until = 0;
  function reset(random) {
    score = 0;
    inside = null;
    until = 0;
    for (const chamber of chambers) {
      Object.assign(chamber, seal(chamber.kind, random));
    }
  }
  function cast(id, time) {
    if (!inside || inside.step === 2) return false;
    const result = attempt(inside, id, time);
    if (result === "solved") {
      score++;
      notice =
        score === 3
          ? "三塔共鳴 · 星夜降臨"
          : score === 10
            ? "十塔全亮 ✧ 完成巡禮"
            : "封印解除 ✧ " + score + " / " + (score < 3 ? 3 : 10);
      until = time + 2;
    }
    return result;
  }
  function update(pos, cam, time) {
    const previous = inside;
    inside = null;
    for (const c of chambers) {
      const { tower, roof, pieces, panels } = c;
      const d = dist(pos, tower.p);
      if (d < 2.6) {
        inside = c;
        if (previous !== c) {
          c.epoch = time;
          c.retry = 0;
          until = 0;
        }
      }
      const cut = d < 5 || dist(project(pos, cam, tower.p), tower.p) < 3.75;
      roof.visible = !cut;
      const yaw = Math.atan2(cam.x - tower.p.x, cam.z - tower.p.z) - tower.a;
      const mask = cut
        ? pieces.reduce(
            (m, { a }, i) => m | (d >= 5 || cos(a - yaw) > -0.14 ? 1 << i : 0),
            0,
          )
        : 0;
      if (mask !== c.mask) {
        c.mask = mask;
        let n = 0;
        pieces.forEach(({ blocks }, j) => {
          if (mask & (1 << j)) return;
          for (const [mat, color] of blocks) {
            panels.setMatrixAt(n, mat);
            panels.setColorAt(n++, color);
          }
        });
        panels.count = n;
        panels.instanceMatrix.needsUpdate = true;
        if (panels.instanceColor) panels.instanceColor.needsUpdate = true;
      }
      c.glyphs.forEach((g, j) => {
        g.rotation.y = time;
        g.position.y = 1.53 + 0.1 * sin(time * 3 + j);
        const active = phase(c, time);
        const solved = c.step === 2;
        const index = c.kind === 0 ? 1 - j : j;
        const hidden =
          c.kind === 4 || (c.kind === 1 && (inside !== c || active !== j));
        const glowing = c.kind === 3 && inside === c && active === j;
        g.material.color.set(
          solved
            ? 0xffffff
            : hidden
              ? 0x756585
              : index < c.step
                ? 0xffffff
                : glowing
                  ? 0xffcd35
                  : colors[c.clues[j]],
        );
        g.scale.y =
          !solved &&
          inside === c &&
          (c.kind === 1 ? active === j : index === c.step)
            ? 0.56
            : 0.32;
        if (glowing) g.scale.y = 0.72;
      });
    }
    if (time < until) return notice;
    if (inside && inside.step < 2)
      return titles[inside.kind] + "塔　" + inside.step + " / 2";
    if (score === 10) return "十塔全亮 · 回到谷地";
    return score >= 3
      ? "星夜降臨 ✧ " + score + " / 10"
      : "探索星塔　" + score + " / 3";
  }
  return {
    reset,
    cast,
    update,
    clue(time) {
      return inside ? describe(inside, time, names) : "";
    },
    get night() {
      return score >= 3;
    },
    get inside() {
      return inside;
    },
    chambers,
  };
}
