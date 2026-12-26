import * as THREE from 'three';

const CONFETTI = 260;
const SPARKS = 260;

/** 過關彩帶與完成火花。 */
export class PartyFx {
  private confetti: THREE.InstancedMesh;
  private cp = Array.from({ length: CONFETTI }, () => ({
    p: new THREE.Vector3(0, -99, 0),
    v: new THREE.Vector3(),
    r: new THREE.Euler(),
    w: new THREE.Vector3(),
    life: 0,
  }));
  private sparks: THREE.Points;
  private sp = Array.from({ length: SPARKS }, () => ({ v: new THREE.Vector3(), life: 0, max: 1, c: new THREE.Color() }));
  private sparkAt = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private one = new THREE.Vector3(1, 1, 1);

  constructor(scene: THREE.Scene) {
    this.confetti = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.13, 0.2),
      new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.35, metalness: 0.25 }),
      CONFETTI
    );
    this.confetti.frustumCulled = false;
    this.confetti.visible = false;
    this.confetti.setColorAt(0, new THREE.Color());
    scene.add(this.confetti);

    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,.7)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3).fill(-99), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    this.sparks = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.24,
        map: new THREE.CanvasTexture(c),
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.sparks.frustumCulled = false;
    scene.add(this.sparks);
  }

  burst(at: THREE.Vector3, color: THREE.Color, count: number, power = 1): void {
    const pos = this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < count; k++) {
      const i = this.sparkAt++ % SPARKS;
      const s = this.sp[i];
      const a = Math.random() * Math.PI * 2;
      const sp = (0.6 + Math.random() * 2.2) * power;
      s.v.set(Math.cos(a) * sp, (Math.random() * 1.6 + 0.3) * sp, Math.sin(a) * sp);
      s.life = s.max = 0.35 + Math.random() * 0.6;
      s.c.copy(color).lerp(new THREE.Color(0xfff2c0), 0.35 + Math.random() * 0.4);
      pos.setXYZ(i, at.x + Math.cos(a) * 0.5, at.y, at.z + Math.sin(a) * 0.5);
    }
  }

  party(colors: readonly THREE.Color[], halfWidth: number, top: number): void {
    this.confetti.visible = true;
    this.cp.forEach((c, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      c.p.set(side * (halfWidth + 0.5), 0.6 + Math.random(), 0.5 + Math.random());
      c.v.set(-side * (1 + Math.random() * halfWidth * 1.3), top * (1.1 + Math.random() * 1.3), (Math.random() - 0.4) * 3);
      c.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.w.set(Math.random() * 9 - 4, Math.random() * 9 - 4, Math.random() * 6 - 3);
      c.life = 4.5 + Math.random();
      this.confetti.setColorAt(i, colors[i % colors.length]);
    });
    this.confetti.instanceColor!.needsUpdate = true;
  }

  update(dt: number): void {
    if (this.confetti.visible) {
      let alive = false;
      this.cp.forEach((c, i) => {
        if (c.life > 0) {
          alive = true;
          c.life -= dt;
          c.v.multiplyScalar(Math.exp(-1.1 * dt));
          c.v.y -= 5.2 * dt;
          c.v.x += Math.sin(c.life * 5 + i) * dt * 1.2;
          c.p.addScaledVector(c.v, dt);
          if (c.p.y < 0.03) {
            c.p.y = 0.03;
            c.v.set(0, 0, 0);
            c.r.x = -Math.PI / 2;
            c.r.y = 0;
          } else {
            c.r.x += c.w.x * dt;
            c.r.y += c.w.y * dt;
            c.r.z += c.w.z * dt;
          }
        }
        this.q.setFromEuler(c.r);
        this.one.setScalar(THREE.MathUtils.clamp(c.life * 2, 0, 1));
        this.m.compose(c.p, this.q, this.one);
        this.confetti.setMatrixAt(i, this.m);
      });
      this.confetti.instanceMatrix.needsUpdate = true;
      this.confetti.visible = alive;
    }
    const pos = this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = this.sparks.geometry.getAttribute('color') as THREE.BufferAttribute;
    this.sp.forEach((s, i) => {
      if (s.life <= 0) return;
      s.life -= dt;
      s.v.y -= 3.4 * dt;
      s.v.multiplyScalar(Math.exp(-1.8 * dt));
      pos.setXYZ(i, pos.getX(i) + s.v.x * dt, pos.getY(i) + s.v.y * dt, pos.getZ(i) + s.v.z * dt);
      const k = Math.max(0, s.life / s.max);
      col.setXYZ(i, s.c.r * k, s.c.g * k, s.c.b * k);
    });
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }
}
