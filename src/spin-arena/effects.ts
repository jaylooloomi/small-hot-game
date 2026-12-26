import * as THREE from 'three';
import { glowMap } from './textures';

const MAX_SPARKS = 260;

/** Fixed-size pools only: a night of unattended play must not grow memory. */
export class Effects {
  readonly root = new THREE.Group();
  private sparkMesh: THREE.InstancedMesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private pos = new Float32Array(MAX_SPARKS * 3);
  private vel = new Float32Array(MAX_SPARKS * 3);
  private life = new Float32Array(MAX_SPARKS);
  private col = new Float32Array(MAX_SPARKS * 3);
  private aPos: THREE.InstancedBufferAttribute;
  private aVel: THREE.InstancedBufferAttribute;
  private aLife: THREE.InstancedBufferAttribute;
  private aCol: THREE.InstancedBufferAttribute;
  private head = 0;
  private rings: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; dur: number; size: number }[] = [];
  private flashes: { s: THREE.Sprite; t: number; dur: number; size: number }[] = [];
  private shards: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; v: THREE.Vector3; w: THREE.Vector3; floor: number }[] = [];
  private glow = glowMap();
  density = 1;

  constructor() {
    const quad = new THREE.InstancedBufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    quad.setAttribute('aPos', (this.aPos = new THREE.InstancedBufferAttribute(this.pos, 3)));
    quad.setAttribute('aVel', (this.aVel = new THREE.InstancedBufferAttribute(this.vel, 3)));
    quad.setAttribute('aLife', (this.aLife = new THREE.InstancedBufferAttribute(this.life, 1)));
    quad.setAttribute('aCol', (this.aCol = new THREE.InstancedBufferAttribute(this.col, 3)));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `
        attribute vec3 aPos; attribute vec3 aVel; attribute float aLife; attribute vec3 aCol;
        varying vec3 vCol; varying float vV; varying float vU;
        void main() {
          vec4 head = modelViewMatrix * vec4(aPos, 1.0);
          vec4 tail = modelViewMatrix * vec4(aPos - aVel * 0.034, 1.0);
          vec2 dir = head.xy - tail.xy;
          float len = max(length(dir), 1e-4);
          vec2 side = vec2(-dir.y, dir.x) / len;
          vec4 p = mix(tail, head, position.y);
          p.xy += side * position.x * 0.07 * smoothstep(0.0, 0.25, aLife);
          vCol = aCol * min(1.0, aLife * 2.6);
          vV = position.y; vU = position.x * 2.0;
          gl_Position = aLife > 0.0 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vCol; varying float vV; varying float vU;
        void main() { gl_FragColor = vec4(vCol * vV * (1.0 - vU * vU), 1.0); }`,
    });
    this.sparkMesh = new THREE.InstancedMesh(quad, mat, MAX_SPARKS) as never;
    this.sparkMesh.frustumCulled = false;
    this.root.add(this.sparkMesh);

    const ringGeo = new THREE.RingGeometry(0.9, 1, 56).rotateX(-Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const mesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      mesh.visible = false;
      this.root.add(mesh);
      this.rings.push({ mesh, t: 0, dur: 1, size: 1 });
    }
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
      s.visible = false;
      this.root.add(s);
      this.flashes.push({ s, t: 0, dur: 1, size: 1 });
    }
    const shapes = [new THREE.TetrahedronGeometry(0.2), new THREE.BoxGeometry(0.3, 0.07, 0.18), new THREE.CylinderGeometry(0.2, 0.26, 0.06, 5)];
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(shapes[i % 3], new THREE.MeshStandardMaterial({ metalness: 0.8, roughness: 0.3 }));
      mesh.visible = false;
      mesh.castShadow = true;
      this.root.add(mesh);
      this.shards.push({ mesh, v: new THREE.Vector3(), w: new THREE.Vector3(), floor: 0 });
    }
  }

  sparks(x: number, y: number, z: number, dx: number, dz: number, power: number, color: THREE.Color): void {
    const n = Math.min(70, Math.round((3 + power * 3.4) * this.density));
    for (let i = 0; i < n; i++) {
      const k = this.head = (this.head + 1) % MAX_SPARKS;
      const side = Math.random() < 0.5 ? 1 : -1;
      const sp = (2.4 + power * 0.75) * (0.35 + Math.random());
      // Sparks leave along the contact tangent, the way grinding metal throws them.
      const spread = (Math.random() - 0.5) * 1.5;
      this.pos.set([x, y, z], k * 3);
      this.vel.set([(-dz * side + dx * spread) * sp, 1 + Math.random() * (1.6 + power * 0.35), (dx * side + dz * spread) * sp], k * 3);
      this.life[k] = 0.28 + Math.random() * (0.25 + power * 0.035);
      const hot = Math.random();
      this.col.set([1.5 * (color.r + hot * 0.4), 1.5 * (color.g + hot * 0.4), 1.5 * (color.b + hot * 0.3)], k * 3);
    }
  }

  ring(x: number, y: number, z: number, size: number, dur: number, color: THREE.ColorRepresentation): void {
    const r = this.rings.find((q) => !q.mesh.visible) ?? this.rings[0];
    r.mesh.visible = true;
    r.mesh.position.set(x, y, z);
    r.mesh.material.color.set(color);
    r.t = 0; r.dur = dur; r.size = size;
  }

  flash(x: number, y: number, z: number, size: number, dur: number, color: THREE.ColorRepresentation): void {
    const f = this.flashes.find((q) => !q.s.visible) ?? this.flashes[0];
    f.s.visible = true;
    f.s.position.set(x, y, z);
    f.s.material.color.set(color);
    f.t = 0; f.dur = dur; f.size = size;
  }

  burst(x: number, y: number, z: number, floor: number, colors: readonly number[]): void {
    this.shards.forEach((s, i) => {
      const a = (i / this.shards.length) * Math.PI * 2 + Math.random() * 0.4;
      const sp = 2.5 + Math.random() * 4.5;
      s.mesh.visible = true;
      s.mesh.position.set(x + Math.cos(a) * 0.3, y + 0.4, z + Math.sin(a) * 0.3);
      s.mesh.material.color.set(colors[i % colors.length]);
      s.v.set(Math.cos(a) * sp, 3 + Math.random() * 4, Math.sin(a) * sp);
      s.w.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
      s.floor = floor + 0.06;
    });
  }

  clear(): void {
    this.life.fill(0);
    for (const r of this.rings) r.mesh.visible = false;
    for (const f of this.flashes) f.s.visible = false;
    for (const s of this.shards) s.mesh.visible = false;
  }

  update(dt: number): void {
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const k = i * 3;
      this.vel[k + 1] -= 11 * dt;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
    }
    this.aPos.needsUpdate = this.aVel.needsUpdate = this.aLife.needsUpdate = this.aCol.needsUpdate = true;
    for (const r of this.rings) {
      if (!r.mesh.visible) continue;
      r.t += dt;
      const u = r.t / r.dur;
      if (u >= 1) { r.mesh.visible = false; continue; }
      const e = 1 - (1 - u) ** 3;
      r.mesh.scale.setScalar(Math.max(0.01, r.size * e));
      r.mesh.material.opacity = (1 - u) * 0.9;
    }
    for (const f of this.flashes) {
      if (!f.s.visible) continue;
      f.t += dt;
      const u = f.t / f.dur;
      if (u >= 1) { f.s.visible = false; continue; }
      f.s.scale.setScalar(f.size * (0.7 + 0.5 * u));
      f.s.material.opacity = (1 - u) ** 2;
    }
    for (const s of this.shards) {
      if (!s.mesh.visible) continue;
      s.v.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.v, dt);
      s.mesh.rotation.x += s.w.x * dt; s.mesh.rotation.y += s.w.y * dt; s.mesh.rotation.z += s.w.z * dt;
      const r = Math.hypot(s.mesh.position.x, s.mesh.position.z);
      if (s.mesh.position.y < s.floor && r < 5.3 && s.mesh.position.y > s.floor - 1) {
        s.mesh.position.y = s.floor;
        s.v.y *= -0.35; s.v.x *= 0.7; s.v.z *= 0.7;
        s.w.multiplyScalar(0.5);
      }
      if (s.mesh.position.y < -4.1) s.mesh.visible = false;
    }
  }
}

const TRAIL = 34;
/** Ribbon of recent floor contact points in the owner's colour. */
export class Trail {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private pts = new Float32Array(TRAIL * 3);
  private pos = new Float32Array(TRAIL * 6);
  private col = new Float32Array(TRAIL * 6);
  private n = 0;
  private acc = 0;
  private base: THREE.Color;

  constructor(color: THREE.ColorRepresentation) {
    this.base = new THREE.Color(color);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const idx: number[] = [];
    for (let i = 0; i < TRAIL - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
  }

  reset(): void { this.n = 0; this.mesh.visible = false; }

  update(dt: number, x: number, y: number, z: number, heat: number): void {
    this.acc += dt;
    if (this.acc > 1 / 60 || this.n === 0) {
      this.acc = 0;
      this.pts.copyWithin(3, 0, (TRAIL - 1) * 3);
      this.n = Math.min(TRAIL, this.n + 1);
    }
    this.pts.set([x, y + 0.05, z], 0);
    for (let i = 0; i < TRAIL; i++) {
      const j = Math.min(i, this.n - 1);
      const p = Math.max(0, j - 1) * 3;
      const q = Math.min(this.n - 1, j + 1) * 3;
      let tx = this.pts[p] - this.pts[q];
      let tz = this.pts[p + 2] - this.pts[q + 2];
      const l = Math.hypot(tx, tz) || 1;
      tx /= l; tz /= l;
      const u = 1 - i / TRAIL;
      const w = (0.05 + 0.2 * heat) * u;
      const o = i * 6;
      const k = j * 3;
      this.pos[o] = this.pts[k] - tz * w; this.pos[o + 1] = this.pts[k + 1]; this.pos[o + 2] = this.pts[k + 2] + tx * w;
      this.pos[o + 3] = this.pts[k] + tz * w; this.pos[o + 4] = this.pts[k + 1]; this.pos[o + 5] = this.pts[k + 2] - tx * w;
      const b = i >= this.n ? 0 : u * u * (0.28 + 0.9 * heat);
      for (let s = 0; s < 6; s += 3) { this.col[o + s] = this.base.r * b; this.col[o + s + 1] = this.base.g * b; this.col[o + s + 2] = this.base.b * b; }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
    this.mesh.visible = true;
  }
}
