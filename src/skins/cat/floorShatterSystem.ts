import * as THREE from 'three';
import { SkinItemVisual } from '../types';
import {
  createCrackedScreenTexture,
  createLiquidSplatterTexture,
} from './proceduralMaps';

type RapierModule = typeof import('@dimforge/rapier3d-compat').default;
type RapierWorld = import('@dimforge/rapier3d-compat').World;
type RapierRigidBody = import('@dimforge/rapier3d-compat').RigidBody;

interface ActiveFallingItem {
  mesh: THREE.Group;
  spec: SkinItemVisual;
  body: RapierRigidBody | null;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  shattered: boolean;
}

interface DynamicPiece {
  mesh: THREE.Object3D;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  bounces: number;
  restY: number;
  persistOnRest: boolean;
  ownsMaterial?: boolean;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxScale: number;
}

export interface FloorCrashEvent {
  spec: SkinItemVisual;
  impactPos: THREE.Vector3;
}

const DEFAULT_MAX_PERSISTENT_PIECES = 96;
const MAX_PERSISTENT_DECALS = 16;

/**
 * Lazy-loaded Rapier 3D rigid-body drop + material-specific floor shattering & persistent wreckage system:
 * - Dynamically imports `@dimforge/rapier3d-compat` in background (zero initial-bundle bloat!)
 * - Ballistic fallback handles any drop before WASM finishes initializing so gameplay is 100% instant
 * - Tailored 3D floor impacts:
 *   • Ceramic (mug/vase/succulent): curved shards + persistent espresso/water/potting-soil floor splatters
 *   • Electronics/Glass (phone/laptop/glasses): glowing spiderweb-cracked screen wreckage + electric sparks + bouncing keycaps
 *   • Jackpot (figure): golden shockwave ring + gold glints + scattered collectible parts
 *   • Plastic (remote/gamepad/pen/eraser): bouncing shell/buttons/ink splatter/rubber tumble
 */
export class FloorShatterSystem {
  private scene: THREE.Scene;
  private rapier: RapierModule | null = null;
  private world: RapierWorld | null = null;
  private initStarted = false;
  private disposed = false;

  private activeDrops: ActiveFallingItem[] = [];
  private dynamicPieces: DynamicPiece[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private persistentGroup = new THREE.Group();
  private persistentPieces: THREE.Object3D[] = [];
  private persistentDecals: THREE.Mesh[] = [];
  private maxPersistentPieces = DEFAULT_MAX_PERSISTENT_PIECES;
  private shardScale = 1.0;
  private allowImpactLight = true;
  private shardMatCache = new Map<string, THREE.MeshStandardMaterial>();

  // Shared geometries & cached textures/materials for ultra-low draw calls
  private shardGeom = new THREE.OctahedronGeometry(0.014, 0);
  private flatShardGeom = new THREE.TetrahedronGeometry(0.017, 0);
  private sparkGeom = new THREE.BoxGeometry(0.004, 0.004, 0.036);
  private keycapGeom = new THREE.BoxGeometry(0.011, 0.005, 0.011);
  private decalGeom = new THREE.PlaneGeometry(1, 1);
  private ringGeom = new THREE.RingGeometry(0.048, 0.056, 36);

  private coffeeTex = createLiquidSplatterTexture('coffee');
  private waterTex = createLiquidSplatterTexture('water');
  private soilTex = createLiquidSplatterTexture('soil');
  private inkTex = createLiquidSplatterTexture('ink');
  private crackedScreenTex = createCrackedScreenTexture();

  private sparkCyanMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  private sparkGoldMat = new THREE.MeshBasicMaterial({
    color: 0xffdf6b,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  private darkKeyMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.55 });
  private crackedScreenMat = new THREE.MeshStandardMaterial({
    map: this.crackedScreenTex,
    emissiveMap: this.crackedScreenTex,
    emissive: new THREE.Color('#8cd8ff'),
    emissiveIntensity: 0.85,
    roughness: 0.14,
    metalness: 0.18,
  });

  // Flash light on impact for dramatic Crash-Cam PiP lighting punch
  private impactFlashLight: THREE.PointLight;
  private impactFlashIntensity = 0;

  // Focus tracking for the live Floor Crash-Cam PiP
  private lastImpactPos = new THREE.Vector3(0.45, 0.06, 0.22);
  private onFloorImpact?: (ev: FloorCrashEvent) => void;

  constructor(scene: THREE.Scene, onFloorImpact?: (ev: FloorCrashEvent) => void) {
    this.scene = scene;
    this.onFloorImpact = onFloorImpact;
    this.persistentGroup.name = 'PersistentFloorWreckage';
    this.scene.add(this.persistentGroup);

    this.impactFlashLight = new THREE.PointLight('#7dd3fc', 0, 1.8, 2.0);
    this.impactFlashLight.position.set(0.45, 0.16, 0.22);
    this.scene.add(this.impactFlashLight);
  }

  /** Adapts shard budget, persistent floor cap & impact flash light to current GPU quality tier */
  setPerformanceProfile(opts: {
    maxPersistentPieces: number;
    shardScale: number;
    allowImpactLight: boolean;
  }): void {
    this.maxPersistentPieces = Math.max(12, opts.maxPersistentPieces);
    this.shardScale = THREE.MathUtils.clamp(opts.shardScale, 0.3, 1.0);
    this.allowImpactLight = opts.allowImpactLight;
    this.impactFlashLight.visible = opts.allowImpactLight;
    if (!opts.allowImpactLight) {
      this.impactFlashIntensity = 0;
      this.impactFlashLight.intensity = 0;
    }
    this.trimPersistentPieces();
  }

  private trimPersistentPieces(): void {
    while (this.persistentPieces.length > this.maxPersistentPieces) {
      const oldest = this.persistentPieces.shift()!;
      this.persistentGroup.remove(oldest);
      oldest.traverse((o) => {
        if (o instanceof THREE.Mesh && o.userData.ownedMat && o.material instanceof THREE.Material) {
          o.material.dispose();
        }
        if (o instanceof THREE.Mesh && o.userData.ownedGeom && o.geometry) {
          o.geometry.dispose();
        }
      });
    }
  }

  private getCachedShardMaterial(hex: number, soundKind: SkinItemVisual['soundKind']): THREE.MeshStandardMaterial {
    const key = `${hex}|${soundKind}`;
    let mat = this.shardMatCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: hex,
        roughness:
          soundKind === 'gold'
            ? 0.16
            : soundKind === 'glass'
              ? 0.1
              : soundKind === 'ceramic'
                ? 0.22
                : 0.44,
        metalness: soundKind === 'gold' ? 0.9 : soundKind === 'electronics' ? 0.52 : 0.06,
        transparent: soundKind === 'glass',
        opacity: soundKind === 'glass' ? 0.82 : 1.0,
      });
      this.shardMatCache.set(key, mat);
    }
    return mat;
  }

  /** Lazily initializes Rapier 3D WASM in the background without delaying initial page render */
  initLazy(tableY: number, tableRightEdgeX: number): void {
    if (this.initStarted) return;
    this.initStarted = true;

    void (async () => {
      try {
        const mod = await import('@dimforge/rapier3d-compat');
        const RAPIER = mod.default ?? mod;
        await RAPIER.init();
        if (this.disposed) return;

        this.rapier = RAPIER;
        const world = new RAPIER.World({ x: 0.0, y: -9.81, z: 0.0 });

        // Foreground walnut desk collider ending cleanly at tableRightEdgeX
        const deskHalfW = 0.56;
        const deskCenterX = tableRightEdgeX - deskHalfW;
        world.createCollider(
          RAPIER.ColliderDesc.cuboid(deskHalfW, 0.024, 0.45)
            .setTranslation(deskCenterX, tableY - 0.024, 0.16)
            .setFriction(0.45)
            .setRestitution(0.14)
        );

        // Studio hardwood floor collider at y = 0
        world.createCollider(
          RAPIER.ColliderDesc.cuboid(3.0, 0.05, 3.0)
            .setTranslation(0, -0.05, 0)
            .setFriction(0.62)
            .setRestitution(0.24)
        );

        this.world = world;
      } catch {
        // Ballistic fallback continues seamlessly if WASM is unavailable
      }
    })();
  }

  isRapierReady(): boolean {
    return this.world !== null;
  }

  /** Hands a knocked-off desktop item over to Rapier 3D (or ballistic fallback) at the right desk edge */
  launchItem(
    mesh: THREE.Group,
    spec: SkinItemVisual,
    opts?: { gentle?: boolean }
  ): void {
    const gentle = Boolean(opts?.gentle);
    const pos = mesh.position;
    const quat = mesh.quaternion;

    let body: RapierRigidBody | null = null;
    if (this.world && this.rapier) {
      const RAPIER = this.rapier;
      const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y + 0.042, pos.z)
        .setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w })
        .setLinearDamping(0.12)
        .setAngularDamping(0.16);
      body = this.world.createRigidBody(bodyDesc);
      const colDesc = RAPIER.ColliderDesc.cuboid(0.036, 0.042, 0.036)
        .setDensity(spec.tier === 'jackpot' ? 1.8 : 1.0)
        .setRestitution(0.22);
      this.world.createCollider(colDesc, body);

      // Tipping shove off the right walnut edge into the illuminated Crash-Cam floor zone (~x=0.42..0.55)
      const jitterZ = (Math.random() - 0.5) * 0.14;
      body.setLinvel(
        gentle
          ? { x: 0.38, y: 0.1, z: 0.08 + jitterZ * 0.5 }
          : { x: 0.62 + (Math.random() - 0.5) * 0.12, y: 0.2, z: 0.04 + jitterZ },
        true
      );
      body.setAngvel(
        gentle
          ? { x: 1.6, y: 1.2, z: -4.2 }
          : { x: 1.4, y: 1.6, z: -6.4 },
        true
      );
    }

    this.activeDrops.push({
      mesh,
      spec,
      body,
      vel: new THREE.Vector3(
        gentle ? 0.36 : 0.62 + (Math.random() - 0.5) * 0.1,
        gentle ? 0.1 : 0.2,
        (Math.random() - 0.5) * 0.12
      ),
      rotVel: new THREE.Vector3(1.5, 1.8, -6.2),
      age: 0,
      shattered: false,
    });
  }

  /** Returns live focus target for the Floor Crash-Cam PiP (follows active drop smoothly down to the floor!) */
  getCrashCamFocus(out: THREE.Vector3): THREE.Vector3 {
    const latest = this.activeDrops[this.activeDrops.length - 1];
    if (latest) {
      // Blend from falling item down toward floor impact height so PiP frames BOTH the fall & the smash!
      out.set(
        THREE.MathUtils.clamp(latest.mesh.position.x + 0.04, 0.34, 0.62),
        THREE.MathUtils.clamp(latest.mesh.position.y * 0.45 + 0.05, 0.05, 0.26),
        THREE.MathUtils.clamp(latest.mesh.position.z, 0.05, 0.38)
      );
      return out;
    }
    return out.copy(this.lastImpactPos);
  }

  hasActiveDrops(): boolean {
    return this.activeDrops.length > 0;
  }

  private addPersistentDecal(
    origin: THREE.Vector3,
    tex: THREE.CanvasTexture,
    size: number,
    glossy = true
  ): void {
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      transparent: true,
      opacity: 0.94,
      roughness: glossy ? 0.08 : 0.88,
      metalness: 0.0,
      clearcoat: glossy ? 0.95 : 0.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
    });
    const decal = new THREE.Mesh(this.decalGeom, mat);
    decal.rotation.x = -Math.PI / 2;
    decal.rotation.z = Math.random() * Math.PI * 2;
    const yOffset = 0.002 + (this.persistentDecals.length % 10) * 0.0005;
    decal.position.set(origin.x, yOffset, origin.z);
    decal.scale.setScalar(size);
    decal.receiveShadow = true;
    this.persistentGroup.add(decal);
    this.persistentDecals.push(decal);

    if (this.persistentDecals.length > MAX_PERSISTENT_DECALS) {
      const oldest = this.persistentDecals.shift()!;
      this.persistentGroup.remove(oldest);
      (oldest.material as THREE.Material).dispose();
    }
  }

  private registerPersistentPiece(obj: THREE.Object3D): void {
    this.persistentGroup.add(obj);
    this.persistentPieces.push(obj);
    this.trimPersistentPieces();
  }

  private spawnShockwave(origin: THREE.Vector3, hexColor: number, maxScale = 4.2): void {
    const mat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeom, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(origin.x, 0.012, origin.z);
    this.scene.add(mesh);
    this.shockwaves.push({
      mesh,
      mat,
      age: 0,
      maxAge: 0.38,
      maxScale,
    });
  }

  private spawnBrokenMugHandle(origin: THREE.Vector3): void {
    const geom = new THREE.TorusGeometry(0.022, 0.0055, 8, 16, Math.PI * 1.15);
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xd89c1d,
      roughness: 0.2,
      clearcoat: 0.9,
    });
    const handle = new THREE.Mesh(geom, mat);
    handle.userData.ownedGeom = true;
    handle.userData.ownedMat = true;
    handle.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.2;
    handle.rotation.z = Math.random() * Math.PI * 2;
    handle.position.set(origin.x + 0.045, 0.012, origin.z + 0.025);
    this.registerPersistentPiece(handle);
  }

  private spawnSparks(origin: THREE.Vector3, count: number, gold = false): void {
    const mat = gold ? this.sparkGoldMat : this.sparkCyanMat;
    for (let i = 0; i < count; i++) {
      const spark = new THREE.Mesh(this.sparkGeom, mat);
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 0.75 + Math.random() * 1.35;
      spark.position.set(origin.x, 0.04, origin.z);
      spark.rotation.set(Math.random() * 2, a, Math.random() * 2);
      this.scene.add(spark);
      this.dynamicPieces.push({
        mesh: spark,
        vel: new THREE.Vector3(Math.cos(a) * spd, 0.65 + Math.random() * 1.1, Math.sin(a) * spd),
        rotVel: new THREE.Vector3(14, 18, 12),
        life: 0,
        maxLife: 0.34 + Math.random() * 0.22,
        gravity: 4.5,
        bounces: 0,
        restY: 0.01,
        persistOnRest: false,
      });
    }
  }

  private spawnCrackedWreckageSlab(origin: THREE.Vector3, itemId: 'phone' | 'laptop'): void {
    const slabGroup = new THREE.Group();
    const isLaptop = itemId === 'laptop';
    const w = isLaptop ? 0.18 : 0.068;
    const d = isLaptop ? 0.13 : 0.125;

    const bodyGeom = new THREE.BoxGeometry(w, 0.008, d);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: isLaptop ? 0xb8c0cc : 0x1e2430,
      roughness: 0.32,
      metalness: 0.72,
    });
    const base = new THREE.Mesh(bodyGeom, bodyMat);
    base.userData.ownedGeom = true;
    base.userData.ownedMat = true;
    slabGroup.add(base);

    const screenGeom = new THREE.PlaneGeometry(w * 0.88, d * 0.84);
    const screen = new THREE.Mesh(screenGeom, this.crackedScreenMat);
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.0046;
    screen.userData.ownedGeom = true;
    slabGroup.add(screen);

    // For laptop, add a bent half-broken aluminum lid next to keyboard base!
    if (isLaptop) {
      const lidGeom = new THREE.BoxGeometry(w, 0.006, d * 0.85);
      const lid = new THREE.Mesh(lidGeom, bodyMat);
      lid.position.set(0, 0.036, -d * 0.45);
      lid.rotation.x = -0.78;
      lid.rotation.z = 0.14;
      lid.userData.ownedGeom = true;
      slabGroup.add(lid);
    }

    slabGroup.position.set(origin.x, 0.008, origin.z);
    slabGroup.rotation.y = Math.random() * Math.PI * 2;
    this.registerPersistentPiece(slabGroup);
  }

  private triggerFloorShatter(origin: THREE.Vector3, spec: SkinItemVisual): void {
    const impactPos = new THREE.Vector3(
      THREE.MathUtils.clamp(origin.x, 0.28, 0.75),
      0.03,
      THREE.MathUtils.clamp(origin.z, -0.05, 0.46)
    );
    this.lastImpactPos.copy(impactPos);

    // 1. Material-specific floor splatter / cracked wreckage / shockwave / sparks!
    if (spec.id === 'mug') {
      this.addPersistentDecal(impactPos, this.coffeeTex, 0.34, true);
      this.spawnBrokenMugHandle(impactPos);
      this.spawnShockwave(impactPos, 0xffb347, 2.8);
    } else if (spec.id === 'succulent') {
      this.addPersistentDecal(impactPos, this.soilTex, 0.32, false);
      this.spawnShockwave(impactPos, 0xc97b4b, 2.6);
    } else if (spec.id === 'vase') {
      this.addPersistentDecal(impactPos, this.waterTex, 0.38, true);
      this.spawnShockwave(impactPos, 0x93c5fd, 3.6);
    } else if (spec.id === 'pen') {
      this.addPersistentDecal(impactPos, this.inkTex, 0.16, true);
    } else if (spec.id === 'phone' || spec.id === 'laptop') {
      this.spawnCrackedWreckageSlab(impactPos, spec.id);
      this.spawnSparks(impactPos, Math.max(6, Math.round((spec.id === 'laptop' ? 24 : 16) * this.shardScale)), false);
      this.spawnShockwave(impactPos, 0x38bdf8, spec.id === 'laptop' ? 4.8 : 3.8);
      if (this.allowImpactLight) {
        this.impactFlashLight.color.setHex(0x60d8ff);
        this.impactFlashLight.position.set(impactPos.x, 0.16, impactPos.z);
        this.impactFlashIntensity = spec.id === 'laptop' ? 4.2 : 2.8;
      }

      // Scatter bouncing laptop keycaps!
      if (spec.id === 'laptop') {
        const keycapCount = Math.max(5, Math.round(14 * this.shardScale));
        for (let k = 0; k < keycapCount; k++) {
          const key = new THREE.Mesh(this.keycapGeom, this.darkKeyMat);
          key.position.set(impactPos.x, 0.035, impactPos.z);
          this.scene.add(key);
          const a = Math.random() * Math.PI * 2;
          const spd = 0.4 + Math.random() * 0.9;
          this.dynamicPieces.push({
            mesh: key,
            vel: new THREE.Vector3(Math.cos(a) * spd, 0.5 + Math.random() * 0.75, Math.sin(a) * spd),
            rotVel: new THREE.Vector3(10, 12, 10),
            life: 0,
            maxLife: 1.4,
            gravity: 5.5,
            bounces: 0,
            restY: 0.004,
            persistOnRest: true,
          });
        }
      }
    } else if (spec.id === 'glasses') {
      this.spawnSparks(impactPos, Math.max(5, Math.round(10 * this.shardScale)), false);
      this.spawnShockwave(impactPos, 0xd9f4ff, 2.8);
    } else if (spec.id === 'figure') {
      this.spawnSparks(impactPos, Math.max(10, Math.round(28 * this.shardScale)), true);
      this.spawnShockwave(impactPos, 0xffd700, 5.4);
      if (this.allowImpactLight) {
        this.impactFlashLight.color.setHex(0xffd452);
        this.impactFlashLight.position.set(impactPos.x, 0.18, impactPos.z);
        this.impactFlashIntensity = 5.0;
      }
    } else {
      this.spawnShockwave(impactPos, 0xffe4b5, 2.0);
    }

    // 2. Bouncing 3D material shards that settle persistently on the floor (cached lightweight PBR materials!)
    const baseShardCount =
      spec.tier === 'jackpot'
        ? 24
        : spec.tier === 'rare'
          ? 18
          : spec.soundKind === 'ceramic' || spec.soundKind === 'glass'
            ? 18
            : 12;
    const shardCount = Math.max(5, Math.round(baseShardCount * this.shardScale));
    const persistLimit = Math.max(3, Math.round(10 * this.shardScale));

    const sharedMats = spec.shardColors.map((hex) =>
      this.getCachedShardMaterial(hex, spec.soundKind)
    );

    for (let i = 0; i < shardCount; i++) {
      const mat = sharedMats[i % sharedMats.length];
      const geom = i % 2 === 0 ? this.flatShardGeom : this.shardGeom;
      const shard = new THREE.Mesh(geom, mat);
      shard.position.set(
        impactPos.x + (Math.random() - 0.5) * 0.04,
        0.045 + Math.random() * 0.03,
        impactPos.z + (Math.random() - 0.5) * 0.04
      );
      const sx = 0.55 + Math.random() * 1.15;
      const sy = 0.22 + Math.random() * 0.48;
      const sz = 0.55 + Math.random() * 1.1;
      shard.scale.set(sx, sy, sz);
      shard.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.scene.add(shard);

      const angle = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = 0.32 + Math.random() * 0.88;
      this.dynamicPieces.push({
        mesh: shard,
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          0.42 + Math.random() * 0.95,
          Math.sin(angle) * spd
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16
        ),
        life: 0,
        maxLife: 1.5,
        gravity: 5.8,
        bounces: 0,
        restY: 0.008 + sy * 0.008,
        persistOnRest: i < persistLimit,
      });
    }

    this.onFloorImpact?.({ spec, impactPos });
  }

  step(dtSec: number): void {
    const dt = Math.min(dtSec, 0.04);

    if (this.world) {
      this.world.timestep = dt;
      this.world.step();
    }

    // 1. Update active falling items (Rapier 3D rigid body or ballistic fallback)
    for (let i = this.activeDrops.length - 1; i >= 0; i--) {
      const d = this.activeDrops[i];
      d.age += dt;

      if (d.body) {
        const t = d.body.translation();
        const r = d.body.rotation();
        d.mesh.position.set(t.x, t.y - 0.042, t.z);
        d.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      } else {
        d.vel.y -= 9.2 * dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        d.mesh.rotation.x += d.rotVel.x * dt;
        d.mesh.rotation.y += d.rotVel.y * dt;
        d.mesh.rotation.z += d.rotVel.z * dt;
      }

      if (!d.shattered && (d.mesh.position.y <= 0.065 || d.age >= 0.62)) {
        d.shattered = true;
        this.triggerFloorShatter(d.mesh.position.clone(), d.spec);
        this.scene.remove(d.mesh);
        if (d.body && this.world) this.world.removeRigidBody(d.body);
        this.activeDrops.splice(i, 1);
      } else if (d.age > 1.6) {
        this.scene.remove(d.mesh);
        if (d.body && this.world) this.world.removeRigidBody(d.body);
        this.activeDrops.splice(i, 1);
      }
    }

    // 2. Update bouncing shards, keycaps & electric sparks -> settle persistent shards cleanly on floor!
    for (let i = this.dynamicPieces.length - 1; i >= 0; i--) {
      const p = this.dynamicPieces[i];
      p.life += dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;

      if (p.mesh.position.y <= p.restY) {
        p.mesh.position.y = p.restY;
        p.bounces += 1;
        p.vel.y = Math.abs(p.vel.y) * 0.28;
        p.vel.x *= 0.56;
        p.vel.z *= 0.56;
        p.rotVel.multiplyScalar(0.45);

        const speedSq = p.vel.lengthSq();
        if (p.persistOnRest && (p.bounces >= 2 || speedSq < 0.02)) {
          // Settle flat onto the hardwood floor permanently for this round!
          p.mesh.rotation.x = (Math.random() - 0.5) * 0.35;
          p.mesh.rotation.z = (Math.random() - 0.5) * 0.35;
          this.scene.remove(p.mesh);
          this.registerPersistentPiece(p.mesh);
          this.dynamicPieces.splice(i, 1);
          continue;
        }
      }

      if (p.life >= p.maxLife) {
        if (p.persistOnRest) {
          p.mesh.position.y = p.restY;
          this.scene.remove(p.mesh);
          this.registerPersistentPiece(p.mesh);
        } else {
          this.scene.remove(p.mesh);
        }
        this.dynamicPieces.splice(i, 1);
      }
    }

    // 3. Update expanding impact shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = Math.min(1, sw.age / sw.maxAge);
      const eased = 1 - Math.pow(1 - t, 3);
      sw.mesh.scale.setScalar(0.6 + eased * sw.maxScale);
      sw.mat.opacity = (1 - t) * 0.58;
      if (sw.age >= sw.maxAge) {
        this.scene.remove(sw.mesh);
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // 4. Decay floor crash flash light
    if (this.impactFlashIntensity > 0.02) {
      this.impactFlashIntensity *= Math.pow(0.015, dt);
      this.impactFlashLight.intensity = this.impactFlashIntensity;
    } else {
      this.impactFlashIntensity = 0;
      this.impactFlashLight.intensity = 0;
    }
  }

  clear(): void {
    for (const d of this.activeDrops) {
      this.scene.remove(d.mesh);
      if (d.body && this.world) this.world.removeRigidBody(d.body);
    }
    this.activeDrops = [];

    for (const p of this.dynamicPieces) {
      this.scene.remove(p.mesh);
    }
    this.dynamicPieces = [];

    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      sw.mat.dispose();
    }
    this.shockwaves = [];

    for (const obj of this.persistentPieces) {
      this.persistentGroup.remove(obj);
      obj.traverse((o) => {
        if (o instanceof THREE.Mesh && o.userData.ownedMat && o.material instanceof THREE.Material) {
          o.material.dispose();
        }
        if (o instanceof THREE.Mesh && o.userData.ownedGeom && o.geometry) {
          o.geometry.dispose();
        }
      });
    }
    this.persistentPieces = [];

    for (const dec of this.persistentDecals) {
      this.persistentGroup.remove(dec);
      (dec.material as THREE.Material).dispose();
    }
    this.persistentDecals = [];

    this.impactFlashIntensity = 0;
    this.impactFlashLight.intensity = 0;
  }

  dispose(): void {
    this.disposed = true;
    this.clear();
    this.shardGeom.dispose();
    this.flatShardGeom.dispose();
    this.sparkGeom.dispose();
    this.keycapGeom.dispose();
    this.decalGeom.dispose();
    this.ringGeom.dispose();
    this.coffeeTex.dispose();
    this.waterTex.dispose();
    this.soilTex.dispose();
    this.inkTex.dispose();
    this.crackedScreenTex.dispose();
    this.sparkCyanMat.dispose();
    this.sparkGoldMat.dispose();
    this.darkKeyMat.dispose();
    this.crackedScreenMat.dispose();
    for (const mat of this.shardMatCache.values()) mat.dispose();
    this.shardMatCache.clear();
    this.world?.free();
    this.world = null;
  }
}
