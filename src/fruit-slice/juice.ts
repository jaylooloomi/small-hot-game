import * as THREE from 'three';

const DROPS = 220;
const STAINS = 46;

/** 飛濺果汁與砧板上的汁漬；全部用固定物件池，長時間播放不會累積記憶體。 */
export class Juice {
  private readonly drops: THREE.InstancedMesh;
  private readonly state = Array.from({ length: DROPS }, () => ({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), size: 0, live: false }));
  private readonly stains: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshPhysicalMaterial>; size: number; age: number; alpha: number }[] = [];
  private cursor = 0;
  private stainCursor = 0;
  private fading = false;
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();

  constructor(scene: THREE.Scene, private readonly inBoard: (x: number, z: number) => boolean) {
    this.drops = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.86 }),
      DROPS,
    );
    this.drops.frustumCulled = false;
    for (let i = 0; i < DROPS; i++) this.drops.setColorAt(i, this.color.set(0xffffff));
    scene.add(this.drops);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d')!;
    g.filter = 'blur(2px)';
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const r = 44 + 7 * Math.sin(a * 3 + 1) + 5 * Math.sin(a * 5);
      g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    }
    g.fill();
    const alpha = new THREE.CanvasTexture(canvas);
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < STAINS; i++) {
      const material = new THREE.MeshPhysicalMaterial({ map: alpha, transparent: true, depthWrite: false, roughness: 0.06, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -1 - i * 0.05 });
      const mesh = new THREE.Mesh(plane, material);
      mesh.visible = false;
      mesh.receiveShadow = true;
      mesh.renderOrder = 1 + i;
      scene.add(mesh);
      this.stains.push({ mesh, size: 0, age: 0, alpha: 0 });
    }
  }

  spray(from: THREE.Vector3, along: THREE.Vector3, span: number, color: number, count: number, scale = 1): void {
    this.fading = false;
    for (let i = 0; i < count; i++) {
      const index = this.cursor++ % DROPS;
      const s = this.state[index];
      const side = Math.random() < 0.5 ? -1 : 1;
      s.live = true;
      s.size = (0.012 + Math.random() ** 3 * 0.034) * scale;
      s.p.copy(from).addScaledVector(along, (Math.random() - 0.5) * span);
      s.v.set(-along.z * side, 0, along.x * side).multiplyScalar(0.4 + Math.random() * 1.7);
      s.v.addScaledVector(along, (Math.random() - 0.5) * 1.4);
      s.v.y = 0.8 + Math.random() * 2.3;
      s.v.multiplyScalar(0.7 + scale * 0.3);
      this.drops.setColorAt(index, this.color.set(color));
    }
    this.drops.instanceColor!.needsUpdate = true;
  }

  stain(x: number, z: number, size: number, color: number, alpha: number): void {
    if (!this.inBoard(x, z)) return;
    const s = this.stains[this.stainCursor++ % STAINS];
    s.size = size;
    s.age = 0;
    s.alpha = alpha;
    s.mesh.visible = true;
    s.mesh.position.set(x, 0.003, z);
    s.mesh.rotation.y = Math.random() * 6.28;
    s.mesh.material.color.set(color);
  }

  clear(): void {
    this.fading = true;
  }

  update(dt: number): void {
    for (let i = 0; i < DROPS; i++) {
      const s = this.state[i];
      if (s.live) {
        s.v.y -= 11 * dt;
        s.p.addScaledVector(s.v, dt);
        if (s.p.y < 0.01) {
          s.live = false;
          this.drops.getColorAt(i, this.color);
          if (Math.random() < 0.35) this.stain(s.p.x, s.p.z, s.size * 6, this.color.getHex(), 0.4);
        }
      }
      this.dummy.position.copy(s.p);
      this.dummy.scale.setScalar(s.live ? s.size : 0);
      this.dummy.updateMatrix();
      this.drops.setMatrixAt(i, this.dummy.matrix);
    }
    this.drops.instanceMatrix.needsUpdate = true;
    for (const s of this.stains) {
      if (!s.mesh.visible) continue;
      s.age += dt;
      if (this.fading) s.alpha -= dt * 0.5;
      if (s.alpha <= 0) {
        s.mesh.visible = false;
        continue;
      }
      const grow = s.size * (0.55 + 0.45 * Math.min(1, s.age / 1.4));
      s.mesh.scale.set(grow, 1, grow * 0.86);
      s.mesh.material.opacity = Math.min(s.alpha, s.age * 3);
    }
  }
}
