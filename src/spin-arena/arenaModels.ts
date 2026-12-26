import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ARENA_R, ARENAS, ArenaId, inGap } from './arenas';
import { Rng } from './rng';
import { castNormal, floorMap, glowMap, hammeredNormal, plazaMap, woodMap } from './textures';

export interface ArenaModel {
  root: THREE.Group;
  drums: THREE.Group[];
  /** Kick a drum skin so it visibly recoils. */
  beat(index: number): void;
  /** `ducked` sinks the drums out of a giant's way. */
  update(dt: number, time: number, ducked: boolean): void;
  dispose(): void;
}

function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const list = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const x of list) {
      for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose();
      x.dispose();
    }
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
}

function floorGeometry(height: (r: number) => number): THREE.BufferGeometry {
  const rings = 40;
  const seg = 80;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const r = (i / rings) * ARENA_R;
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      pos.push(x, height(r), z);
      uv.push(0.5 + x / (2 * ARENA_R), 0.5 - z / (2 * ARENA_R));
      if (i < rings && j < seg) {
        const p = i * (seg + 1) + j;
        idx.push(p, p + 1, p + seg + 1, p + 1, p + seg + 2, p + seg + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Wall cross-section swept around the arena, leaving the gates open and capping their ends. */
function wallGeometry(id: ArenaId, profile: readonly (readonly [number, number])[], doors = false): THREE.BufferGeometry {
  const open = (a: number) => inGap(ARENAS[id], a) !== doors;
  const seg = 180;
  const pos: number[] = [];
  const idx: number[] = [];
  const n = profile.length;
  for (let j = 0; j < seg; j++) {
    const a0 = (j / seg) * Math.PI * 2;
    const a1 = ((j + 1) / seg) * Math.PI * 2;
    if (open((a0 + a1) / 2)) continue;
    const base = pos.length / 3;
    for (const a of [a0, a1]) for (const [r, y] of profile) pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    for (let i = 0; i < n - 1; i++) idx.push(base + i, base + n + i, base + i + 1, base + i + 1, base + n + i, base + n + i + 1);
    for (const [side, mid] of [[0, a0 - Math.PI / seg], [1, a1 + Math.PI / seg]] as const) {
      if (!open(mid)) continue;
      const b = pos.length / 3;
      const a = side ? a1 : a0;
      for (const [r, y] of profile) pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      for (let i = 1; i < n - 1; i++) idx.push(...(side ? [b, b + i + 1, b + i] : [b, b + i, b + i + 1]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  return flat;
}

const lathe = (p: readonly (readonly [number, number])[], seg = 80) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg);

export function buildArena(id: ArenaId): ArenaModel {
  const spec = ARENAS[id];
  const root = new THREE.Group();
  const drums: THREE.Group[] = [];
  const kicks: number[] = [];
  let duck = 0;
  const add = (g: THREE.BufferGeometry, m: THREE.Material, cast = false) => { const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = true; root.add(x); return x; };
  const edge = spec.height(ARENA_R);

  const floor = new THREE.MeshStandardMaterial({ map: floorMap(id), side: THREE.DoubleSide });
  if (id === 'bowl') { floor.metalness = 0.92; floor.roughness = 0.36; floor.normalMap = hammeredNormal(7); floor.normalScale.set(0.2, 0.2); }
  else if (id === 'gates') { floor.metalness = 0.6; floor.roughness = 0.5; floor.normalMap = castNormal(8); floor.normalScale.set(0.3, 0.3); }
  else { floor.metalness = 0.05; floor.roughness = 0.46; }
  add(floorGeometry(spec.height), floor);

  const brass = new THREE.MeshStandardMaterial({ color: 0xd6a04a, metalness: 1, roughness: 0.28 });
  const red = new THREE.MeshStandardMaterial({ color: 0x8e1d17, metalness: 0.1, roughness: 0.34 });
  const wood = new THREE.MeshStandardMaterial({ map: woodMap('#6d4326', '#24120a', 8), roughness: 0.65 });

  if (id === 'gates') {
    const iron = new THREE.MeshStandardMaterial({ color: 0x7c8794, metalness: 0.9, roughness: 0.36, side: THREE.DoubleSide });
    add(wallGeometry(id, [[ARENA_R, edge - 0.05], [ARENA_R, edge + 0.5], [ARENA_R + 0.07, edge + 0.58], [ARENA_R + 0.3, edge + 0.58], [ARENA_R + 0.36, edge + 0.5], [ARENA_R + 0.36, edge - 0.5]]), iron, true);
    add(wallGeometry(id, [[ARENA_R + 0.09, edge + 0.585], [ARENA_R + 0.18, edge + 0.625], [ARENA_R + 0.27, edge + 0.585]]), red);
    // Tall column: leaving through a gate must read as a real drop.
    add(lathe([[ARENA_R + 0.02, edge - 0.02], [ARENA_R + 0.02, edge - 0.45], [ARENA_R - 0.7, edge - 0.9], [ARENA_R - 1.1, -4.2]]), new THREE.MeshStandardMaterial({ color: 0x2f3640, metalness: 0.6, roughness: 0.6, side: THREE.DoubleSide }));
    for (const g of spec.gaps) {
      const lip = new THREE.Mesh(new THREE.TorusGeometry(ARENA_R + 0.01, 0.045, 6, 24, g.half * 2), new THREE.MeshBasicMaterial({ color: 0xff5a36 }));
      lip.rotation.set(Math.PI / 2, 0, g.angle - g.half);
      lip.position.y = edge;
      root.add(lip);
    }
  } else {
    const h = edge;
    add(lathe([[ARENA_R, h - 0.04], [ARENA_R + 0.02, h + 0.46], [ARENA_R + 0.1, h + 0.56], [ARENA_R + 0.26, h + 0.56], [ARENA_R + 0.34, h + 0.46]].reverse() as [number, number][]), brass, true);
    add(lathe([[ARENA_R + 0.36, h + 0.44], [ARENA_R + 0.3, h - 0.1], [ARENA_R - 0.3, -0.7], [ARENA_R - 1, -1.2]].reverse() as [number, number][]), red);
    // Brass studs on the outer rim, like a drum's nails.
    const studs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 6), brass, 40);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; m.setPosition(Math.cos(a) * (ARENA_R + 0.35), h + 0.22, Math.sin(a) * (ARENA_R + 0.35)); studs.setMatrixAt(i, m); }
    root.add(studs);
    add(lathe([[ARENA_R - 0.9, -1.15], [ARENA_R - 0.2, -1.2], [ARENA_R - 0.1, -1.6], [ARENA_R - 0.7, -1.75], [ARENA_R - 0.9, -4.2]].reverse() as [number, number][]), wood);
  }

  let doors: THREE.Mesh | null = null;
  if (spec.gaps.length) {
    doors = add(wallGeometry(id, [[ARENA_R + 0.06, edge - 0.5], [ARENA_R + 0.06, edge + 0.4], [ARENA_R + 0.12, edge + 0.46], [ARENA_R + 0.22, edge + 0.46], [ARENA_R + 0.28, edge + 0.4], [ARENA_R + 0.28, edge - 0.5]], true), brass, true);
  }
  let halo: THREE.Mesh | null = null;
  if (spec.bumpers) {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0dfba, roughness: 0.7 });
    for (let i = 0; i < spec.bumpers.count; i++) {
      const g = new THREE.Group();
      const r = spec.bumpers.radius;
      const shell = new THREE.Mesh(lathe([[r * 0.9, 0], [r * 1.02, 0.18], [r * 1.06, 0.4], [r * 1.02, 0.62], [r * 0.9, 0.8]], 32), red);
      const top = new THREE.Mesh(lathe([[r * 0.93, 0.74], [r * 0.93, 0.81], [r * 0.6, 0.83], [0, 0.83]], 32), skinMat);
      const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, 0.035, 6, 32).rotateX(Math.PI / 2).translate(0, 0.73, 0), brass);
      const mark = new THREE.Mesh(new THREE.RingGeometry(r * 0.3, r * 0.4, 28).rotateX(-Math.PI / 2).translate(0, 0.836, 0), red);
      shell.castShadow = true;
      g.add(shell, top, band, mark);
      root.add(g);
      drums.push(g);
      kicks.push(0);
    }
    halo = new THREE.Mesh(new THREE.TorusGeometry(spec.chargeRadius, 0.03, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffcf5e }));
    halo.position.y = spec.height(spec.chargeRadius) + 0.03;
    root.add(halo);
  }

  return {
    root, drums,
    beat: (i) => { kicks[i] = 1; },
    update(dt, time, ducked) {
      duck += ((ducked ? 1 : 0) - duck) * (1 - Math.exp(-dt * 9));
      if (doors) {
        const sunk = THREE.MathUtils.smoothstep(time, spec.gatesOpenAt - 0.12, spec.gatesOpenAt + 0.35);
        doors.position.y = -1.1 * sunk;
        doors.visible = sunk < 1;
      }
      const b = spec.bumpers;
      if (!b) return;
      drums.forEach((g, i) => {
        const a = Math.PI / 2 + (i * Math.PI * 2) / b.count + time * b.speed;
        kicks[i] = Math.max(0, kicks[i] - dt * 4.5);
        const s = 1 + Math.sin(kicks[i] * 14) * kicks[i] * 0.12;
        g.position.set(Math.cos(a) * b.orbit, spec.height(b.orbit) - 0.03 - 1.5 * duck, Math.sin(a) * b.orbit);
        g.scale.set(2 - s, s, 2 - s);
      });
      if (halo) (halo.material as THREE.MeshBasicMaterial).color.setScalar(0.75 + 0.25 * Math.sin(time * 3)).multiply(HALO);
    },
    dispose: () => disposeTree(root),
  };
}
const HALO = new THREE.Color(0xffcf5e);

/** Night-market surroundings shared by all arenas: tiled plaza, red stools, lantern strings, far eaves. */
export function buildSurroundings(): THREE.Group {
  const g = new THREE.Group();
  const rng = new Rng(2024);
  // The plaza fills most of the frame, so its lighting is baked into vertex colours: a warm pool
  // around the stage fading to night. Lighting it per pixel cost a quarter of the frame on old GPUs.
  const gg = new THREE.RingGeometry(0.1, 34, 88, 28).rotateX(-Math.PI / 2);
  const gp = gg.attributes.position;
  const gc = new Float32Array(gp.count * 3);
  for (let i = 0; i < gp.count; i++) {
    const r = Math.hypot(gp.getX(i), gp.getZ(i));
    const pool = Math.exp(-(((r - 5) / 8.5) ** 2)) * (r < 6.4 ? 0.3 + 0.7 * Math.max(0, (r - 4) / 2.4) : 1);
    // Red light spilling from the lantern ring overhead.
    const a = Math.atan2(gp.getZ(i), gp.getX(i));
    const spill = Math.exp(-(((r - 13.5) / 3) ** 2)) * (0.55 + 0.45 * Math.cos(a * 11));
    gc.set([0.07 + pool * 0.6 + spill * 0.5, 0.06 + pool * 0.43 + spill * 0.13, 0.09 + pool * 0.33 + spill * 0.08], i * 3);
  }
  gg.setAttribute('color', new THREE.BufferAttribute(gc, 3));
  const ground = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ map: plazaMap(), vertexColors: true }));
  ground.position.y = -4.2;
  g.add(ground);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const N = 22;
  const bits: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.6, 0.66, 0.14, 20), new THREE.TorusGeometry(0.62, 0.05, 6, 20).rotateX(Math.PI / 2).translate(0, -0.7, 0)];
  for (let i = 0; i < 4; i++) bits.push(new THREE.BoxGeometry(0.2, 1.5, 0.07).rotateX(-0.13).translate(0, -0.8, 0.63).rotateY((i * Math.PI) / 2));
  const seat = new THREE.InstancedMesh(mergeGeometries(bits), new THREE.MeshLambertMaterial({ color: 0x9a1c16 }), N);
  bits.forEach((b) => b.dispose());
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rng.range(-0.09, 0.09);
    const r = rng.range(9.2, 13);
    q.setFromAxisAngle(up, rng.range(0, 3));
    const p = new THREE.Vector3(Math.cos(a) * r, -2.65, Math.sin(a) * r);
    seat.setMatrixAt(i, m.compose(p, q, new THREE.Vector3(1, 1, 1)));
  }
  // Drinks left on a few stools: somebody is watching.
  const cupBits = [new THREE.CylinderGeometry(0.2, 0.15, 0.5, 12), new THREE.CylinderGeometry(0.21, 0.21, 0.05, 12).translate(0, 0.27, 0), new THREE.CylinderGeometry(0.025, 0.025, 0.55, 5).rotateZ(-0.25).translate(0.07, 0.45, 0)];
  const cupTint = [[0.72, 0.5, 0.33], [0.96, 0.9, 0.78], [0.9, 0.35, 0.5]];
  cupBits.forEach((b, k) => { const n = b.attributes.position.count; b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, j) => cupTint[k][j % 3]), 3)); });
  const cups = new THREE.InstancedMesh(mergeGeometries(cupBits), new THREE.MeshLambertMaterial({ vertexColors: true }), 9);
  cupBits.forEach((b) => b.dispose());
  for (let i = 0; i < 9; i++) {
    seat.getMatrixAt((i * 5 + 1) % N, m);
    const p = new THREE.Vector3().setFromMatrixPosition(m);
    cups.setMatrixAt(i, m.makeTranslation(p.x + rng.range(-0.2, 0.2), p.y + 0.32, p.z + rng.range(-0.2, 0.2)));
  }
  g.add(seat, cups);

  // Lantern strings: lit paper, not light sources. The env map already carries their light.
  const L = 44;
  const lamp = new THREE.InstancedMesh(lathe([[0.2, -0.62], [0.5, -0.42], [0.66, 0], [0.5, 0.42], [0.2, 0.62]], 18), new THREE.MeshBasicMaterial({ color: 0xe8452c }), L);
  const cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.24, 1.42, 12), new THREE.MeshBasicMaterial({ color: 0x5a3512 }), L);
  const glows = new Float32Array(L * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < L; i++) {
    const row = i % 2;
    const a = (i / L) * Math.PI * 2;
    const r = row ? 19 : 14.5;
    const y = (row ? 4.6 : 1.3) + Math.sin(a * 6) * 0.8;
    m.makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r);
    lamp.setMatrixAt(i, m);
    cap.setMatrixAt(i, m);
    lamp.setColorAt(i, tint.set(i % 5 === 0 ? 0xffc46b : 0xffffff));
    glows.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
  }
  g.add(lamp, cap);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(glows, 3));
  g.add(new THREE.Points(pg, new THREE.PointsMaterial({ map: glowMap(), color: 0xff6a35, size: 5.5, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })));

  // Swallow-tail temple ridges as dark cut-outs beyond the lanterns.
  const roof = new THREE.Shape();
  roof.moveTo(-9, 0); roof.lineTo(-10.6, 4.1); roof.quadraticCurveTo(-6, 2.6, 0, 2.9); roof.quadraticCurveTo(6, 2.6, 10.6, 4.1); roof.lineTo(9, 0);
  const rg = new THREE.ShapeGeometry(roof);
  const rm = new THREE.MeshBasicMaterial({ color: 0x1c0f12, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    const r = new THREE.Mesh(rg, rm);
    r.position.set(Math.cos(a) * 27, -1, Math.sin(a) * 27);
    r.lookAt(0, -1, 0);
    g.add(r);
  }
  return g;
}

/** Small lit room rendered once into the reflection map, so metal shows lanterns instead of grey. */
export function buildReflectionScene(): THREE.Scene {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x120c14);
  const glow = (color: number, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide });
  const box = (w: number, h: number, x: number, y: number, z: number, mat: THREE.Material) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); b.position.set(x, y, z); b.lookAt(0, 0, 0); s.add(b); };
  box(9, 5, 0, 9, 2, glow(0xffe2b8, 7));
  box(3, 9, -10, 4, -3, glow(0x6fa8ff, 3.2));
  box(3, 7, 10, 3, 4, glow(0xff8a4a, 4.5));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), glow(i % 4 ? 0xff5a2c : 0xffc873, 9));
    b.position.set(Math.cos(a) * 10, 2.4 + (i % 2) * 2, Math.sin(a) * 10);
    s.add(b);
  }
  const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 24).rotateX(-Math.PI / 2), glow(0x3a231a, 1));
  ground.position.y = -4;
  s.add(ground);
  return s;
}
export { disposeTree };
