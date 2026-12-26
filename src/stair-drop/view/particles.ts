import * as THREE from 'three';

interface P {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; max: number;
  size: number; grow: number;
  g: number; spin: number; rot: number;
}

/** 固定容量的粒子池（一次 draw call），滿了就覆蓋最舊的 */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private list: P[] = [];
  private next = 0;
  private o = new THREE.Object3D();
  private c = new THREE.Color();
  private live = 0;

  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private cap: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.o.scale.setScalar(0);
    this.o.updateMatrix();
    for (let i = 0; i < cap; i++) {
      this.mesh.setMatrixAt(i, this.o.matrix);
      this.mesh.setColorAt(i, this.c.set(0xffffff));
      this.list.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0, grow: 0, g: 0, spin: 0, rot: 0 });
    }
  }

  emit(p: Partial<P> & { color: number }): void {
    const i = this.next;
    this.next = (this.next + 1) % this.cap;
    Object.assign(this.list[i], { x: 0, y: 0, z: 0.6, vx: 0, vy: 0, vz: 0, max: 0.5, size: 0.1, grow: 0, g: 0, spin: 0, rot: 0 }, p);
    this.list[i].life = this.list[i].max;
    this.mesh.setColorAt(i, this.c.set(p.color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  clear(): void {
    for (const p of this.list) p.life = Math.min(p.life, 0.0001);
  }

  update(dt: number): void {
    let live = 0;
    for (let i = 0; i < this.cap; i++) {
      const p = this.list[i];
      if (p.life <= 0) continue;
      live++;
      p.life -= dt;
      p.vy -= p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;
      const k = Math.max(0, p.life / p.max);
      const s = p.life <= 0 ? 0 : (p.size + p.grow * (1 - k)) * Math.min(1, k * 2.2);
      this.o.position.set(p.x, p.y, p.z);
      this.o.rotation.set(p.rot * 0.7, 0, p.rot);
      this.o.scale.setScalar(s);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    }
    if (live > 0 || this.live > 0) this.mesh.instanceMatrix.needsUpdate = true;
    this.live = live;
  }
}
