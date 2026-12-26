import type { RigidBody, World } from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { RING_HEIGHT, RING_RADIUS, Ring } from './rings';

type RapierModule = typeof import('@dimforge/rapier3d-compat').default;

interface Body {
  ring: Ring;
  body: RigidBody;
  lastVy: number;
  /** >0 表示正在縮小消失 */
  fade: number;
}

/**
 * 桌面前方那堆木環：Rapier 剛體物理。過關後桿上的環會倒進來，
 * 超過上限時最舊的會縮小消失，所以可以無限循環而不吃光記憶體。
 */
export class RingPile {
  private rapier: RapierModule | null = null;
  private world: World | null = null;
  private bodies: Body[] = [];
  private queue: Array<{ ring: Ring; vel: THREE.Vector3 }> = [];
  private acc = 0;
  onHit: ((strength: number) => void) | null = null;

  constructor(
    private halfWidth: number,
    private front: number,
    private limit: number
  ) {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const mod = await import('@dimforge/rapier3d-compat');
      const RAPIER = mod.default ?? mod;
      await RAPIER.init();
      // 重力略往鏡頭傾斜：立著的環會往前倒，不會擋住底座的號碼牌
      const world = new RAPIER.World({ x: 0, y: -13, z: 0.9 });
      const wall = (hx: number, hy: number, hz: number, x: number, y: number, z: number): void => {
        world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.6));
      };
      wall(40, 0.5, 40, 0, -0.5, 0);
      wall(40, 6, 0.3, 0, 6, 1.7); // 底座前緣，避免環滾到桿子下
      wall(40, 6, 0.3, 0, 6, this.front + 0.3);
      wall(0.3, 6, 9, -this.halfWidth - 0.3, 6, 3);
      wall(0.3, 6, 9, this.halfWidth + 0.3, 6, 3);
      this.rapier = RAPIER;
      this.world = world;
      for (const q of this.queue) this.add(q.ring, q.vel);
      this.queue.length = 0;
    } catch (err) {
      console.warn('[ring-sort] 物理引擎載入失敗，略過桌面環堆', err);
      this.queue.length = 0;
    }
  }

  get rings(): Ring[] {
    return this.bodies.map((b) => b.ring);
  }

  add(ring: Ring, vel: THREE.Vector3): void {
    if (!this.rapier || !this.world) {
      this.queue.push({ ring, vel });
      return;
    }
    const R = this.rapier;
    const z = Math.max(ring.pos.z, 2.02 + RING_RADIUS);
    const x = THREE.MathUtils.clamp(ring.pos.x, -this.halfWidth + 0.6, this.halfWidth - 0.6);
    const body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, ring.pos.y, z)
        .setRotation(ring.quat)
        .setLinvel(vel.x, vel.y, vel.z)
        .setAngvel({ x: vel.z * 1.6, y: vel.x, z: -vel.x * 2 })
        .setAngularDamping(0.5)
    );
    this.world.createCollider(
      R.ColliderDesc.roundCylinder(RING_HEIGHT / 2 - 0.03, RING_RADIUS - 0.03, 0.03)
        .setFriction(0.55)
        .setRestitution(0.28)
        .setDensity(1),
      body
    );
    this.bodies.push({ ring, body, lastVy: vel.y, fade: 0 });
    let extra = this.bodies.filter((b) => b.fade === 0).length - this.limit;
    for (const b of this.bodies) {
      if (extra <= 0) break;
      if (b.fade === 0) {
        b.fade = 0.001;
        extra--;
      }
    }
  }

  update(dt: number): void {
    const world = this.world;
    if (!world) return;
    this.acc = Math.min(this.acc + dt, 0.07);
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      world.timestep = 1 / 60;
      world.step();
      for (const b of this.bodies) {
        const vy = b.body.linvel().y;
        if (b.lastVy < -2.2 && vy > b.lastVy * 0.4) this.onHit?.(Math.min(1, -b.lastVy / 9));
        b.lastVy = vy;
      }
    }
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      const t = b.body.translation();
      const q = b.body.rotation();
      b.ring.pos.set(t.x, t.y, t.z);
      b.ring.quat.set(q.x, q.y, q.z, q.w);
      if (b.fade > 0) {
        b.fade += dt * 2.4;
        b.ring.scale = Math.max(0, 1 - b.fade);
      }
      if (b.fade >= 1 || t.y < -3) {
        world.removeRigidBody(b.body);
        this.bodies.splice(i, 1);
      }
    }
  }
}
