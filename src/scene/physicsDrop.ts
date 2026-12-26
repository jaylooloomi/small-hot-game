import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { SkinItemVisual } from '../skins/types';

interface ActiveDrop {
  mesh: THREE.Object3D;
  body: RAPIER.RigidBody;
  spec: SkinItemVisual;
  age: number;
  shattered: boolean;
}

interface PhysicsParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  isLiquid: boolean;
}

/**
 * Real-time Rapier 3D rigid-body drop physics + coffee splash droplets & PBR shatter debris.
 * Handles realistic tipping over the walnut desk edge, gravitational fall, floor impact,
 * liquid coffee arc splash (Scene 02 homage), and bouncing debris shards!
 */
export class RapierDropPhysics {
  private world: RAPIER.World | null = null;
  private scene: THREE.Scene;
  private drops: ActiveDrop[] = [];
  private particles: PhysicsParticle[] = [];
  private shardGeom = new THREE.OctahedronGeometry(0.014, 0);
  private dropletGeom = new THREE.SphereGeometry(0.0065, 8, 8);
  private coffeeMat: THREE.MeshPhysicalMaterial;
  private onImpact?: (spec: SkinItemVisual) => void;

  constructor(scene: THREE.Scene, onImpact?: (spec: SkinItemVisual) => void) {
    this.scene = scene;
    this.onImpact = onImpact;
    this.coffeeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#3d1c0c'),
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.92,
    });
  }

  async init(tableY: number, tableRightEdgeX: number): Promise<void> {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0.0, y: -9.81, z: 0.0 });

    // Foreground walnut tabletop static collider (ends precisely at tableRightEdgeX!)
    const deskHalfW = 0.55;
    const deskCenterX = tableRightEdgeX - deskHalfW;
    const deskDesc = RAPIER.ColliderDesc.cuboid(deskHalfW, 0.024, 0.44)
      .setTranslation(deskCenterX, tableY - 0.024, 0.16)
      .setFriction(0.45)
      .setRestitution(0.15);
    this.world.createCollider(deskDesc);

    // Studio wood floor static collider at y = 0
    const floorDesc = RAPIER.ColliderDesc.cuboid(3.0, 0.05, 3.0)
      .setTranslation(0, -0.05, 0)
      .setFriction(0.6)
      .setRestitution(0.25);
    this.world.createCollider(floorDesc);
  }

  /** Hands an item over to Rapier rigid-body physics right at the walnut desk edge! */
  launchItem(mesh: THREE.Object3D, spec: SkinItemVisual): void {
    if (!this.world) return;

    const pos = mesh.position;
    const quat = mesh.quaternion;

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(pos.x, pos.y + 0.04, pos.z)
      .setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w })
      .setLinearDamping(0.15)
      .setAngularDamping(0.2);

    const body = this.world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.cuboid(0.036, 0.045, 0.036)
      .setDensity(spec.tier === 'jackpot' ? 1.8 : 1.0)
      .setRestitution(0.22);
    this.world.createCollider(colDesc, body);

    // Apply realistic cat-paw shove + tipping torque over the right table edge!
    body.setLinvel({ x: 0.56, y: 0.18, z: 0.05 }, true);
    body.setAngvel({ x: 0.9, y: 0.7, z: -5.8 }, true);

    this.drops.push({
      mesh,
      body,
      spec,
      age: 0,
      shattered: false,
    });

    // Scene 02 iconic detail: Coffee splash droplets arcing out of the yellow mug as it tips!
    if (spec.id === 'mug') {
      this.spawnCoffeeSplash(pos.clone().add(new THREE.Vector3(0.03, 0.08, 0)));
    }
  }

  private spawnCoffeeSplash(origin: THREE.Vector3): void {
    for (let i = 0; i < 24; i++) {
      const drop = new THREE.Mesh(this.dropletGeom, this.coffeeMat);
      drop.position.copy(origin);
      const s = 0.55 + Math.random() * 1.15;
      drop.scale.set(s, s * 1.4, s);
      this.scene.add(drop);
      this.particles.push({
        mesh: drop,
        vel: new THREE.Vector3(
          0.35 + Math.random() * 0.75,
          0.55 + Math.random() * 1.15,
          (Math.random() - 0.5) * 0.45
        ),
        rotVel: new THREE.Vector3(0, 0, 0),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.35,
        isLiquid: true,
      });
    }
  }

  private spawnFloorShatter(origin: THREE.Vector3, spec: SkinItemVisual): void {
    const count = spec.tier === 'jackpot' ? 24 : spec.tier === 'rare' ? 18 : 14;
    for (let i = 0; i < count; i++) {
      const color = spec.shardColors[i % spec.shardColors.length];
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: spec.soundKind === 'gold' ? 0.18 : 0.32,
        metalness: spec.soundKind === 'gold' ? 0.85 : 0.12,
      });
      const shard = new THREE.Mesh(this.shardGeom, mat);
      shard.position.set(origin.x, Math.max(0.04, origin.y), origin.z);
      shard.scale.set(
        0.5 + Math.random() * 1.3,
        0.35 + Math.random() * 0.8,
        0.5 + Math.random() * 1.3
      );
      this.scene.add(shard);
      this.particles.push({
        mesh: shard,
        vel: new THREE.Vector3(
          (Math.random() - 0.35) * 1.5,
          0.8 + Math.random() * 1.4,
          (Math.random() - 0.5) * 1.2
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        life: 0,
        maxLife: 0.75 + Math.random() * 0.45,
        isLiquid: false,
      });
    }
  }

  step(dtSec: number): void {
    const dt = Math.min(dtSec, 0.04);
    if (this.world) {
      this.world.timestep = dt;
      this.world.step();
    }

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      const t = d.body.translation();
      const r = d.body.rotation();
      d.mesh.position.set(t.x, t.y - 0.04, t.z);
      d.mesh.quaternion.set(r.x, r.y, r.z, r.w);

      // Floor collision -> shatter & audio impact!
      if (!d.shattered && (t.y <= 0.12 || d.age >= 0.48)) {
        d.shattered = true;
        this.spawnFloorShatter(new THREE.Vector3(t.x, 0.08, t.z), d.spec);
        this.onImpact?.(d.spec);
        this.scene.remove(d.mesh);
        this.world?.removeRigidBody(d.body);
        this.drops.splice(i, 1);
      } else if (d.age > 1.5) {
        this.scene.remove(d.mesh);
        this.world?.removeRigidBody(d.body);
        this.drops.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.vel.y -= 6.8 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.015) {
        p.mesh.position.y = 0.015;
        p.vel.y *= -0.35;
        p.vel.x *= 0.7;
        p.vel.z *= 0.7;
      }
      if (!p.isLiquid) {
        p.mesh.rotation.x += p.rotVel.x * dt;
        p.mesh.rotation.y += p.rotVel.y * dt;
        p.mesh.rotation.z += p.rotVel.z * dt;
      }
      const remain = Math.max(0, 1 - p.life / p.maxLife);
      if (remain < 0.35) {
        p.mesh.scale.multiplyScalar(0.92);
      }
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        if (!p.isLiquid) (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const d of this.drops) {
      this.scene.remove(d.mesh);
      this.world?.removeRigidBody(d.body);
    }
    this.drops = [];
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      if (!p.isLiquid) (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
  }

  dispose(): void {
    this.clear();
    this.shardGeom.dispose();
    this.dropletGeom.dispose();
    this.coffeeMat.dispose();
    this.world?.free();
    this.world = null;
  }
}
