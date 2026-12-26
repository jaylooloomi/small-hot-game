import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SeededRng } from '../engine/prng';
import { buildDevice } from './device';
import { shuffled } from './levels';
import { ShellDesign, designShell } from './shells';

/** 影片裡那種黑白編織格紋餐墊，用 canvas 畫出顏色與凹凸。 */
export function clothTextures(cloth: readonly [string, string]): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 1024;
  const CELL = S / 2;
  const T = 16; // 一條織線的寬度
  const make = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    return [c, c.getContext('2d')!];
  };
  const [mc, m] = make();
  const [bc, b] = make();
  const light = new THREE.Color(cloth[0]);
  const dark = new THREE.Color(cloth[1]);
  const col = new THREE.Color();
  for (let y = 0; y < S; y += T) {
    for (let x = 0; x < S; x += T) {
      const checker = (Math.floor(x / CELL) + Math.floor(y / CELL)) % 2 === 1;
      const over = (x / T + y / T) % 2 === 0;
      // 深色格是深淺線交織，淺色格是同色線交織
      col.copy(checker && over ? dark : light).multiplyScalar(over ? 1 : 0.94);
      m.fillStyle = `#${col.getHexString()}`;
      m.fillRect(x, y, T, T);
      const g = over ? b.createLinearGradient(x, y, x, y + T) : b.createLinearGradient(x, y, x + T, y);
      g.addColorStop(0, '#222');
      g.addColorStop(0.5, over ? '#fff' : '#bbb');
      g.addColorStop(1, '#222');
      b.fillStyle = g;
      b.fillRect(x, y, T, T);
    }
  }
  const tex = (c: HTMLCanvasElement): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(12, 12);
    t.anisotropy = 8;
    return t;
  };
  const map = tex(mc);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bump: tex(bc) };
}

export interface PropSet {
  group: THREE.Group;
  dispose(): void;
}

const TOY_COLORS = [0xff6b6b, 0xffc93c, 0x4fc3a1, 0x5aa9e6, 0xff8fb1, 0xf5844c, 0x9b8ce0];

/** 桌上的雜物：每換一台機器就重新擺一次。 */
export function buildProps(design: ShellDesign): PropSet {
  const rng = new SeededRng(design.propSeed);
  const group = new THREE.Group();
  const owned: { dispose(): void }[] = [];
  const std = (color: number, roughness = 0.4, clearcoat = 0.4): THREE.MeshPhysicalMaterial => {
    const m = new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat, clearcoatRoughness: 0.3 });
    owned.push(m);
    return m;
  };
  const put = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    owned.push(g);
    parent.add(o);
    return o;
  };
  const pick = (): number => TOY_COLORS[rng.int(0, TOY_COLORS.length - 1)];

  const duck = (g: THREE.Group): void => {
    const y = std(0xffd21f, 0.35);
    const body = put(g, new THREE.SphereGeometry(0.8, 32, 24), y, 0, 0.55, 0);
    body.scale.set(1.15, 0.78, 0.95);
    const tail = put(g, new THREE.ConeGeometry(0.3, 0.6, 20), y, -0.88, 0.85, 0);
    tail.rotation.z = 0.9;
    put(g, new THREE.SphereGeometry(0.52, 32, 24), y, 0.45, 1.4, 0);
    put(g, new THREE.SphereGeometry(0.2, 20, 14), std(0xff7a1a), 0.98, 1.32, 0).scale.set(1.2, 0.45, 1);
    for (const s of [1, -1]) put(g, new THREE.SphereGeometry(0.075, 14, 10), std(0x111111, 0.15), 0.83, 1.55, s * 0.26);
  };
  const mug = (g: THREE.Group): void => {
    const m = std(pick(), 0.25, 0.8);
    m.side = THREE.DoubleSide;
    const prof = [[0, 0], [0.75, 0], [0.86, 0.1], [0.9, 1.6], [0.86, 1.66], [0.8, 1.6], [0.77, 0.2], [0, 0.16]].map(([x, y]) => new THREE.Vector2(x, y));
    put(g, new THREE.LatheGeometry(prof, 48), m);
    put(g, new THREE.TorusGeometry(0.46, 0.12, 14, 32), m, 0.98, 0.85, 0);
    put(g, new THREE.CircleGeometry(0.79, 40), std(0x4a2a16, 0.12, 1), 0, 1.38, 0).rotation.x = -Math.PI / 2;
  };
  const candies = (g: THREE.Group): void => {
    for (let i = 0; i < 7; i++) {
      const a = rng.range(0, 6.28), r = 0.35 + i * 0.16;
      const c = put(g, new THREE.SphereGeometry(0.3, 24, 18), std(pick(), 0.2, 0.9), Math.cos(a * i) * r, 0.17, Math.sin(a * i) * r);
      c.scale.set(1, 0.56, 1);
    }
  };
  const dice = (g: THREE.Group): void => {
    for (const [x, z] of [[0, 0], [1.15, 0.5]]) {
      const cube = put(g, new RoundedBoxGeometry(0.85, 0.85, 0.85, 5, 0.14), std(x ? pick() : 0xffffff, 0.25, 0.8), x, 0.43, z);
      cube.rotation.y = rng.range(0, 1.5);
      const pip = std(x ? 0xffffff : 0x20222a, 0.4);
      for (const [px, pz] of [[0, 0], [0.22, 0.22], [-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22]].slice(0, rng.int(1, 5)))
        put(cube, new THREE.SphereGeometry(0.075, 14, 10), pip, px, 0.42, pz).scale.y = 0.3;
    }
  };
  const donut = (g: THREE.Group): void => {
    put(g, new THREE.TorusGeometry(0.62, 0.34, 22, 48), std(0xdc9a54, 0.75, 0), 0, 0.33, 0).rotation.x = Math.PI / 2;
    const ice = put(g, new THREE.TorusGeometry(0.62, 0.345, 22, 48), std([0xff8fb8, 0x6b3b22, 0xfff3e2][rng.int(0, 2)], 0.25, 0.8), 0, 0.42, 0);
    ice.rotation.x = Math.PI / 2;
    ice.scale.z = 0.86;
    for (let i = 0; i < 22; i++) {
      const a = rng.range(0, 6.28), r = 0.62 + rng.range(-0.2, 0.2);
      const s = put(g, new THREE.CapsuleGeometry(0.028, 0.1, 3, 8), std(pick()), Math.cos(a) * r, 0.42 + Math.sqrt(Math.max(0, 0.1 - (r - 0.62) ** 2)) * 0.95, Math.sin(a) * r);
      s.rotation.set(Math.PI / 2, 0, rng.range(0, 3.1));
    }
  };
  const plant = (g: THREE.Group): void => {
    put(g, new THREE.CylinderGeometry(0.72, 0.52, 0.95, 40), std(pick(), 0.6, 0.1), 0, 0.48, 0);
    put(g, new THREE.CylinderGeometry(0.64, 0.64, 0.06, 32), std(0x4b3426, 1, 0), 0, 0.94, 0);
    const leaf = std(0x5da35a, 0.5, 0.2);
    for (let ring = 0; ring < 3; ring++) {
      for (let i = 0; i < 9 - ring * 2; i++) {
        const a = (i / (9 - ring * 2)) * 6.283 + ring * 0.4;
        const r = 0.52 - ring * 0.18;
        const l = put(g, new THREE.SphereGeometry(0.3, 16, 12), leaf, Math.cos(a) * r, 1.05 + ring * 0.2, Math.sin(a) * r);
        l.scale.set(1.25, 0.32, 0.6);
        l.rotation.set(0, -a, 0.45 + ring * 0.35, 'YXZ');
      }
    }
  };
  const pencils = (g: THREE.Group): void => {
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Group();
      put(p, new THREE.CylinderGeometry(0.13, 0.13, 2.8, 6), std(pick(), 0.35));
      put(p, new THREE.CylinderGeometry(0.13, 0.035, 0.36, 12), std(0xe9c795, 0.8, 0), 0, -1.58, 0);
      put(p, new THREE.SphereGeometry(0.045, 10, 8), std(0x222222), 0, -1.76, 0);
      put(p, new THREE.CylinderGeometry(0.135, 0.135, 0.25, 16), std(0xff9fae, 0.7, 0), 0, 1.5, 0);
      p.position.set(i * 0.42 - 0.4, 0.13, rng.range(-0.3, 0.3));
      p.rotation.set(Math.PI / 2, 0, rng.range(-0.25, 0.25));
      g.add(p);
    }
  };

  // 背後：兩台別款泡泡機＋一個盒子，對應影片背景
  const rivals = [designShell(design.propSeed, 1, false), designShell(design.propSeed, 2, false)];
  rivals.forEach((r, i) => {
    const toy = buildDevice({ ...r, shape: r.shape === 'bunny' ? 'bear' : r.shape });
    toy.group.rotation.set(-Math.PI / 2 + 0.16, 0, rng.range(-0.14, 0.14));
    toy.group.position.set((i ? 1 : -1) * 4.4 + rng.range(-0.3, 0.3), 1.0, -8.6 + rng.range(-0.3, 0.3));
    toy.group.scale.setScalar(0.92);
    group.add(toy.group);
    owned.push(toy);
  });
  const box = put(group, new RoundedBoxGeometry(9.5, 0.6, 1.1, 3, 0.06), std(pick(), 0.6, 0.1), rng.range(-1, 1), 0.31, -5.05);
  box.rotation.y = rng.range(-0.05, 0.05);
  put(box, new THREE.BoxGeometry(9.3, 0.34, 0.02), std(0xffffff, 0.8, 0), 0, 0, 0.55);

  const kinds = shuffled([duck, mug, candies, dice, donut, plant, pencils], rng);
  const slots: readonly (readonly [number, number])[] = [[-6.9, -1.6], [6.9, -1.4], [-6.5, 3.4], [6.6, 3.6], [-2.8, 6.3], [2.9, 6.5], [-9.6, 1.0]];
  slots.forEach(([x, z], i) => {
    const g = new THREE.Group();
    kinds[i](g);
    g.position.set(x + rng.range(-0.35, 0.35), 0, z + rng.range(-0.3, 0.3));
    g.rotation.y = rng.range(0, 6.28);
    g.scale.setScalar(rng.range(0.9, 1.15));
    group.add(g);
  });

  return { group, dispose: () => owned.forEach((o) => o.dispose()) };
}
