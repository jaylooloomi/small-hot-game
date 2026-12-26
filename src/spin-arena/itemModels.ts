import * as THREE from 'three';
import { ARENA_R } from './arenas';
import { Duel } from './duel';
import { BOMB_FUSE, BOMB_RADIUS, FIRE_TIME, ICE_TIME, ITEM_LIFE, ItemId } from './items';
import { Rng } from './rng';
import { glowMap } from './textures';

export const ITEM_COLORS: Record<ItemId, number> = {
  spark: 0xffb03a, fire: 0xff5a26, tea: 0xd9a066, bun: 0xfff0d6, ice: 0x8fdcff, charm: 0xffd84a, bang: 0xff3b3b, swap: 0xc98bff,
};

const std = (color: number, metalness: number, roughness: number, emissive = 0) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive, emissiveIntensity: emissive ? 1 : 0 });

/** Market-stall props, each with its own silhouette so it reads from the far camera. About 1 unit across. */
function buildItem(id: ItemId): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  switch (id) {
    case 'spark': {
      const steel = std(0xdfe5ec, 0.95, 0.2);
      add(new THREE.TorusGeometry(0.34, 0.09, 8, 28), steel);
      const tooth = new THREE.ConeGeometry(0.09, 0.2, 4);
      const hot = std(0xffa53a, 0.6, 0.3, 0xff6a10);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        add(tooth, hot, Math.cos(a) * 0.48, Math.sin(a) * 0.48).rotation.z = a - Math.PI / 2;
      }
      break;
    }
    case 'fire': {
      const iron = std(0x3a3036, 0.8, 0.5);
      add(new THREE.CylinderGeometry(0.4, 0.22, 0.3, 14, 1, true), iron, 0, -0.2).material = Object.assign(iron, { side: THREE.DoubleSide });
      add(new THREE.TorusGeometry(0.4, 0.05, 6, 20).rotateX(Math.PI / 2), std(0xd9a548, 0.9, 0.3), 0, -0.05);
      const f1 = add(new THREE.ConeGeometry(0.28, 0.72, 9), std(0xff6a1c, 0, 0.6, 0xff4a08), 0, 0.26);
      const f2 = add(new THREE.ConeGeometry(0.15, 0.46, 8), std(0xffdf70, 0, 0.6, 0xffc030), 0.02, 0.2, 0.17);
      f1.castShadow = f2.castShadow = false;
      break;
    }
    case 'tea': {
      add(new THREE.CylinderGeometry(0.3, 0.22, 0.66, 18), std(0xc98d5a, 0, 0.25), 0, -0.05);
      add(new THREE.CylinderGeometry(0.235, 0.225, 0.17, 18), std(0x2a1612, 0.1, 0.3), 0, -0.31);
      add(new THREE.CylinderGeometry(0.33, 0.33, 0.07, 18), std(0xfaf4ea, 0, 0.3), 0, 0.31);
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.62, 8), std(0xff5f8f, 0, 0.4), 0.06, 0.52).rotation.z = -0.2;
      break;
    }
    case 'bun': {
      const p = [[0, 0.36], [0.07, 0.35], [0.13, 0.27], [0.3, 0.19], [0.44, 0.02], [0.44, -0.12], [0.32, -0.23], [0, -0.24]];
      add(new THREE.LatheGeometry(p.reverse().map(([x, y]) => new THREE.Vector2(x, y)), 12), Object.assign(std(0xfff3df, 0, 0.75), { flatShading: true }));
      add(new THREE.SphereGeometry(0.075, 8, 6), std(0xd32a20, 0, 0.5), 0, 0.36);
      add(new THREE.CylinderGeometry(0.5, 0.46, 0.13, 20), std(0xb98548, 0, 0.8), 0, -0.29);
      break;
    }
    case 'ice': {
      add(new THREE.CylinderGeometry(0.42, 0.2, 0.28, 18), std(0x2f6fb0, 0.1, 0.25), 0, -0.26);
      const snow = Object.assign(std(0xe8f8ff, 0, 0.35, 0x1a4a66), { flatShading: true });
      add(new THREE.IcosahedronGeometry(0.36, 1), snow, 0, 0.02);
      add(new THREE.IcosahedronGeometry(0.23, 1), snow, 0.02, 0.3);
      add(new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, 1.4), std(0xe03048, 0, 0.2), 0.02, 0.41);
      break;
    }
    case 'charm': {
      const red = std(0xd0201c, 0, 0.6);
      const gold = std(0xffcf52, 0.85, 0.28, 0x3a2400);
      add(new THREE.BoxGeometry(0.52, 0.6, 0.15), red, 0, -0.08);
      add(new THREE.CylinderGeometry(0.17, 0.3, 0.2, 4, 1).rotateY(Math.PI / 4).scale(1.2, 1, 0.36), red, 0, 0.3);
      add(new THREE.BoxGeometry(0.54, 0.07, 0.17), gold, 0, 0.2);
      add(new THREE.BoxGeometry(0.2, 0.32, 0.17), gold, 0, -0.1);
      add(new THREE.TorusGeometry(0.13, 0.03, 6, 14), gold, 0, 0.5);
      break;
    }
    case 'bang': {
      const red = std(0xd8231d, 0, 0.55);
      const gold = std(0xffcf52, 0.8, 0.3);
      const body = new THREE.CylinderGeometry(0.11, 0.11, 0.56, 10);
      const band = new THREE.CylinderGeometry(0.116, 0.116, 0.08, 10);
      for (let i = 0; i < 7; i++) {
        const a = (i / 6) * Math.PI * 2;
        const x = i < 6 ? Math.cos(a) * 0.23 : 0;
        const z = i < 6 ? Math.sin(a) * 0.23 : 0;
        add(body, red, x, -0.05, z);
        add(band, gold, x, 0.2, z);
      }
      add(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 5), std(0xf4e6c8, 0, 0.9), 0.04, 0.38).rotation.z = -0.3;
      break;
    }
    case 'swap': {
      const a = add(new THREE.TorusGeometry(0.33, 0.075, 8, 28), std(0x45c4ff, 0.6, 0.25, 0x0a4a70), -0.15);
      const b = add(new THREE.TorusGeometry(0.33, 0.075, 8, 28), std(0xff8b3d, 0.6, 0.25, 0x702a06), 0.15);
      a.rotation.y = 0.55;
      b.rotation.y = -0.55;
      break;
    }
  }
  return g;
}

interface Prop { root: THREE.Group; body: THREE.Group; disc: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; key: number; id: ItemId }

const FLAMES = 64;
const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

/** Everything items add to the scene. Props are pooled per kind, so the scene graph stops growing after the first few rounds. */
export class ItemLayer {
  readonly root = new THREE.Group();
  private pool: Prop[] = [];
  private used = new Set<number>();
  private protos = new Map<ItemId, THREE.Group>();
  private discGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private glow = glowMap();
  private blast: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private shields: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private flames: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private skin: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private time = 0;
  /** 0–1, eased so neither the fire nor the frost pops on or off. */
  fire = 0;
  ice = 0;
  calm = false;
  density = 1;

  constructor() {
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff4a30, transparent: true, depthWrite: false, depthTest: false }));
      ring.visible = false;
      ring.renderOrder = 2;
      this.root.add(ring);
      this.blast.push(ring);
      const shield = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
        vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); vY = position.y; gl_Position = projectionMatrix * p; }',
        fragmentShader: 'uniform float uT; varying vec3 vN; varying vec3 vV; varying float vY; void main() { float f = pow(1.0 - abs(dot(vN, vV)), 2.2); float band = smoothstep(0.9, 1.0, sin(vY * 9.0 - uT * 3.0)); gl_FragColor = vec4(vec3(1.0, 0.8, 0.3) * (f * 0.95 + band * 0.16 + 0.05), 1.0); }',
      }));
      shield.visible = false;
      this.root.add(shield);
      this.shields.push(shield);
    }

    const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const seeds = new Float32Array(FLAMES);
    this.flames = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uK: { value: 0 } },
      // Camera-facing cards: only the instance origin goes through the matrix, the card is built in view space.
      vertexShader: `attribute float aSeed; uniform float uT; uniform float uK; varying vec2 vUv; varying float vS;
        void main() { vUv = uv; vS = aSeed;
          float h = (1.05 + 0.95 * fract(aSeed * 7.3)) * uK * (0.85 + 0.15 * sin(uT * 5.0 + aSeed * 40.0));
          vec4 o = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec4 up = modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0);
          o.xyz += up.xyz * position.y * h; o.x += position.x * 1.25 * (0.4 + 0.6 * uK);
          gl_Position = projectionMatrix * o; }`,
      fragmentShader: `uniform float uT; uniform float uK; varying vec2 vUv; varying float vS; ${NOISE}
        void main() { vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y);
          float n = noise(vec2(vUv.x * 3.0 + vS * 50.0, vUv.y * 2.6 - uT * 2.6));
          p.x += (n - 0.5) * 0.9 * p.y;
          float body = 1.0 - smoothstep(0.0, 0.85 * (1.0 - p.y) + 0.02, abs(p.x));
          float a = body * smoothstep(0.0, 0.12, p.y) * (0.35 + 0.65 * n);
          vec3 c = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.72, 0.22), clamp(a * 1.5 - p.y * 0.7, 0.0, 1.0));
          gl_FragColor = vec4(c * a * uK * 0.85, 1.0); }`,
    }), FLAMES);
    this.flames.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    this.flames.frustumCulled = false;
    this.flames.visible = false;
    const rng = new Rng(88);
    for (let i = 0; i < FLAMES; i++) seeds[i] = rng.next();

    this.skin = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uT: { value: 0 }, uFire: { value: 0 }, uIce: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT; uniform float uFire; uniform float uIce; varying vec2 vP; ${NOISE}
        void main() { float n = noise(vP * 1.7 + 9.0) * 0.6 + noise(vP * 4.3) * 0.4;
          float crack = 1.0 - smoothstep(0.0, 0.09, abs(n - 0.5));
          float breathe = 0.75 + 0.25 * noise(vP * 1.2 + uT * 0.8);
          vec4 fire = vec4(mix(vec3(0.30, 0.05, 0.01), vec3(0.85, 0.3, 0.05), crack * breathe), 0.55 + 0.25 * crack);
          float r = length(vP) / ${ARENA_R.toFixed(1)};
          vec4 ice = vec4(0.0);
          if (uIce > 0.0) {
            // Straight-edged plates (cell borders) read as ice; curved lines read as water.
            vec2 q = vP * 0.85; vec2 c = floor(q); float d1 = 9.0; float d2 = 9.0; float tone = 0.0;
            for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
              vec2 g = c + vec2(float(i), float(j));
              float d = length(g + vec2(hash(g), hash(g + 17.0)) - q);
              if (d < d1) { d2 = d1; d1 = d; tone = hash(g + 5.0); } else if (d < d2) d2 = d;
            }
            float split = 1.0 - smoothstep(0.0, 0.045, d2 - d1);
            float rime = smoothstep(0.35, 0.8, n) + smoothstep(0.6, 1.0, r) * 0.6;
            ice = vec4(mix(vec3(0.36, 0.66, 0.86) * (0.85 + 0.3 * tone), vec3(0.95, 0.99, 1.0), clamp(rime * 0.65 + split * 0.7, 0.0, 1.0)), clamp(0.55 + 0.25 * split + 0.2 * rime, 0.0, 0.88));
          }
          // Both spread outwards from the middle as they take hold.
          fire.a *= smoothstep(r - 0.15, r + 0.05, uFire * 1.2);
          ice.a *= smoothstep(r - 0.15, r + 0.05, uIce * 1.2);
          float a = max(fire.a, ice.a);
          gl_FragColor = vec4(mix(ice.rgb, fire.rgb, fire.a / max(0.001, fire.a + ice.a)), a); }`,
    }));
    this.skin.visible = false;
    this.root.add(this.flames, this.skin);
  }

  /** Lays the fire and frost on this arena's actual floor shape. */
  setFloor(height: (r: number) => number): void {
    const pts = Array.from({ length: 25 }, (_, i) => new THREE.Vector2((i / 24) * (ARENA_R - 0.03), height((i / 24) * ARENA_R) + 0.02));
    this.skin.geometry.dispose();
    this.skin.geometry = new THREE.LatheGeometry(pts.reverse(), 56);
    const m = new THREE.Matrix4();
    for (let i = 0; i < FLAMES; i++) {
      // Sunflower spread: even cover with no visible grid. Kept sparse so both tops stay readable.
      const r = Math.sqrt((i + 0.5) / FLAMES) * (ARENA_R - 0.25);
      const a = i * 2.39996;
      this.flames.setMatrixAt(i, m.makeTranslation(Math.cos(a) * r, height(r), Math.sin(a) * r));
    }
    this.flames.instanceMatrix.needsUpdate = true;
  }

  private prop(id: ItemId, key: number): Prop {
    let p = this.pool.find((q) => q.id === id && !this.used.has(q.key) && !q.root.visible) ?? null;
    if (!p) {
      let proto = this.protos.get(id);
      if (!proto) { proto = buildItem(id); this.protos.set(id, proto); }
      const root = new THREE.Group();
      const body = proto.clone();
      const disc = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ map: this.glow, color: ITEM_COLORS[id], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      root.add(body, disc);
      this.root.add(root);
      p = { root, body, disc, key, id };
      this.pool.push(p);
    }
    p.key = key;
    p.root.visible = true;
    return p;
  }

  clear(): void {
    for (const p of this.pool) { p.root.visible = false; p.key = -1; }
    for (const m of [...this.blast, ...this.shields]) m.visible = false;
    this.fire = this.ice = 0;
    this.flames.visible = this.skin.visible = false;
  }

  update(duel: Duel | null, dt: number, height: (r: number) => number, at: (i: number) => THREE.Vector3): void {
    this.time += dt * (this.calm ? 0.35 : 1);
    const over = !duel || duel.winner >= 0;
    this.used.clear();
    if (duel) {
      for (const it of duel.items) { this.used.add(it.key); this.show(it.id, it.key, it.x, it.z, it.left, height, false); }
      duel.bombs.forEach((b, i) => {
        // A bomb keeps its item's key; offset it so prop reuse cannot confuse the two.
        const key = b.key + 1e6;
        this.used.add(key);
        this.show('bang', key, b.x, b.z, b.left, height, true);
        const ring = this.blast[i];
        if (!ring) return;
        ring.visible = true;
        ring.position.set(b.x, height(Math.min(ARENA_R, Math.hypot(b.x, b.z))) + 0.14, b.z);
        ring.scale.setScalar(BOMB_RADIUS);
        ring.material.opacity = this.calm ? 0.8 : 0.55 + 0.4 * Math.sin((BOMB_FUSE - b.left) * 12);
      });
    }
    for (let i = duel?.bombs.length ?? 0; i < this.blast.length; i++) this.blast[i].visible = false;
    for (const p of this.pool) if (p.root.visible && !this.used.has(p.key)) p.root.visible = false;

    this.shields.forEach((s, i) => {
      const t = duel?.tops[i];
      s.visible = !!t && !over && t.charmT > 0 && !t.falling;
      if (!s.visible || !t) return;
      s.position.copy(at(i));
      s.position.y += 0.42;
      s.scale.setScalar(t.r * 1.3);
      s.material.uniforms.uT.value = this.time;
    });

    const ease = 1 - Math.exp(-dt * 7);
    this.fire += ((!over && duel.fireT > 0 ? Math.min(1, duel.fireT * 2.5, (FIRE_TIME - duel.fireT) * 5 + 0.3) : 0) - this.fire) * ease;
    this.ice += ((!over && duel.iceT > 0 ? Math.min(1, duel.iceT * 2.5, (ICE_TIME - duel.iceT) * 5 + 0.3) : 0) - this.ice) * ease;
    if (this.fire < 0.004) this.fire = 0;
    if (this.ice < 0.004) this.ice = 0;
    this.flames.visible = this.fire > 0;
    this.flames.count = Math.round(FLAMES * (this.density < 1 ? 0.6 : 1));
    this.flames.material.uniforms.uT.value = this.time;
    this.flames.material.uniforms.uK.value = this.fire;
    this.skin.visible = this.fire > 0 || this.ice > 0;
    const u = this.skin.material.uniforms;
    u.uT.value = this.time; u.uFire.value = this.fire; u.uIce.value = this.ice;
  }

  private show(id: ItemId, key: number, x: number, z: number, left: number, height: (r: number) => number, lit: boolean): void {
    const p = this.pool.find((q) => q.key === key && q.root.visible) ?? this.prop(id, key);
    const fy = height(Math.min(ARENA_R, Math.hypot(x, z)));
    const age = lit ? 1 : ITEM_LIFE - left;
    // Drops in with one bounce, floats, then blinks away over its last two seconds.
    const fall = Math.max(0, 1 - age / 0.35);
    const fade = !lit && left < 2 ? (this.calm ? Math.max(0.35, left / 2) : 0.72 + 0.28 * Math.sin(left * 14)) : 1;
    p.root.position.set(x, fy, z);
    p.body.position.y = lit ? 0.36 : 0.72 + fall * fall * 5 + (this.calm ? 0 : Math.sin(this.time * 2.6 + key) * 0.07);
    p.body.rotation.y = this.time * (this.calm ? 0.5 : 1.5) + key;
    p.body.scale.setScalar((lit ? 1 + 0.12 * Math.sin((BOMB_FUSE - left) * 16) * (this.calm ? 0 : 1) : 1.05) * (fade < 1 ? 0.6 + 0.4 * fade : 1));
    p.disc.position.y = 0.09;
    p.disc.material.opacity = 0.75 * fade * (1 - fall);
  }
}
