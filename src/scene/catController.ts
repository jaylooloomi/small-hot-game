import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EngineSnapshot } from '../engine';
import { normalizeModelToHeight } from './assetLoader';

export type CatMood = 'idle' | 'push' | 'lick' | 'caught' | 'victory';

/**
 * Drives the rigged 55-bone CC0 photorealistic orange tabby cat across all 5 scenes:
 * - Scene 01 (idle): crouched tabletop breathing, ear flicks, tail sway, focused gaze on item
 * - Scene 02 (push): front-right white paw extends along walnut desk to shove object
 * - Scene 04 (lick): raises right front paw to mouth with rhythmic head-bobbing paw-licking!
 * - Scene 05 (caught): 0.4s frozen eye-contact, then hangs vertically with dangling paws as owner lifts!
 */
export class RealisticCatController {
  public readonly root: THREE.Group;
  private mixer: THREE.AnimationMixer;
  private bones = new Map<string, THREE.Bone>();
  private time = 0;

  private pushBlend = 0;
  private lickBlend = 0;
  private caughtFreezeBlend = 0;
  private liftBlend = 0;
  private rareExcite = 0;

  // Base tabletop transform for smooth interpolation into Scene 05 owner pickup
  private readonly basePos = new THREE.Vector3(-0.145, 0.745, 0.14);
  private readonly baseRotY = Math.PI * 0.34;

  constructor(gltf: GLTF) {
    const model = gltf.scene;

    model.traverse((obj) => {
      if (obj instanceof THREE.SkinnedMesh || obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;

        const oldMat = obj.material as THREE.MeshStandardMaterial;
        if (oldMat && oldMat.isMeshStandardMaterial) {
          obj.material = new THREE.MeshPhysicalMaterial({
            map: oldMat.map,
            color: new THREE.Color('#d9c2ae'),
            normalMap: oldMat.normalMap,
            normalScale: new THREE.Vector2(1.25, 1.25),
            roughnessMap: oldMat.roughnessMap,
            roughness: 0.88,
            metalness: 0.0,
            sheen: 0.42,
            sheenRoughness: 0.62,
            sheenColor: new THREE.Color('#ffad5a'),
            envMapIntensity: 0.55,
          });
        }
      }
      if (obj instanceof THREE.Bone) {
        this.bones.set(obj.name, obj);
      }
    });

    this.root = normalizeModelToHeight(model, 0.31);
    this.root.name = 'RealisticOrangeTabbyCat';
    this.root.position.copy(this.basePos);
    this.root.rotation.y = this.baseRotY;

    this.mixer = new THREE.AnimationMixer(model);
    const idleClip =
      gltf.animations.find((a) => a.name.toLowerCase() === 'idle') ?? gltf.animations[0];
    if (idleClip) {
      const action = this.mixer.clipAction(idleClip);
      action.timeScale = 0.52;
      action.play();
    }

    this.attachCollarAndWhiskers();
  }

  private attachCollarAndWhiskers(): void {
    const chestBone = this.bones.get('chest');
    if (chestBone) {
      const collarGroup = new THREE.Group();
      collarGroup.name = 'TealLeatherCollar';
      const leatherMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#13464b'),
        roughness: 0.5,
        metalness: 0.08,
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#d4a03a'),
        roughness: 0.28,
        metalness: 0.9,
      });

      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.007, 10, 28), leatherMat);
      strap.rotation.x = Math.PI / 2 + 0.35;
      strap.position.set(0, 0.042, 0.015);
      collarGroup.add(strap);

      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.012, 0.014), brassMat);
      buckle.position.set(0.036, 0.022, 0.068);
      collarGroup.add(buckle);

      chestBone.add(collarGroup);
    }

    const headBone = this.bones.get('head');
    if (headBone) {
      const whiskerGroup = new THREE.Group();
      whiskerGroup.name = 'CatWhiskers';
      const whiskerMat = new THREE.MeshBasicMaterial({
        color: 0xfff5e6,
        transparent: true,
        opacity: 0.45,
      });

      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const yOff = -0.022 + k * 0.006;
          const zSpread = -0.004 + k * 0.004;
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.024, yOff, 0.055 + zSpread),
            new THREE.Vector3(side * 0.054, yOff + 0.002, 0.06 + zSpread),
            new THREE.Vector3(side * 0.082, yOff - 0.005, 0.048 + zSpread),
          ]);
          const geom = new THREE.TubeGeometry(curve, 6, 0.00055, 4, false);
          whiskerGroup.add(new THREE.Mesh(geom, whiskerMat));
        }
      }
      headBone.add(whiskerGroup);
    }
  }

  private addBoneEuler(name: string, rx: number, ry: number, rz: number): void {
    const bone = this.bones.get(name);
    if (!bone) return;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
    bone.quaternion.multiply(q);
  }

  update(dtSec: number, snap: EngineSnapshot, caughtElapsedSec: number): void {
    const dt = Math.min(dtSec, 0.05);
    this.time += dt;
    this.mixer.update(dt);

    const isCaught = snap.status === 'ended' && snap.endReason === 'caught';
    const isPushing = snap.status === 'playing' && snap.acting;
    const isLicking = snap.status === 'playing' && !snap.acting && snap.watcherState === 'look';
    const isRare =
      snap.status === 'playing' &&
      (snap.currentItem.tier === 'jackpot' || snap.currentItem.tier === 'rare');

    const rate = Math.min(1, dt * 10);
    this.pushBlend += ((isPushing ? 1 : 0) - this.pushBlend) * rate;
    this.lickBlend += ((isLicking ? 1 : 0) - this.lickBlend) * rate;
    this.caughtFreezeBlend += ((isCaught ? 1 : 0) - this.caughtFreezeBlend) * Math.min(1, dt * 14);
    this.rareExcite += ((isRare ? 1 : 0) - this.rareExcite) * Math.min(1, dt * 6);

    // Scene 05: 0.4s eye-contact freeze, then owner smoothly scoops cat up into midair!
    const targetLift = isCaught ? Math.max(0, Math.min(1, (caughtElapsedSec - 0.4) / 0.55)) : 0;
    this.liftBlend += (targetLift - this.liftBlend) * Math.min(1, dt * 10);

    // World root transform: tabletop crouching -> lifted vertically in owner's hands (Scene 05!)
    const pushSlideX = this.pushBlend * (0.025 + snap.itemProgress * 0.055);
    const deskX = this.basePos.x + pushSlideX;
    const deskY = this.basePos.y + 0.014;
    const deskZ = this.basePos.z;

    const liftedX = 0.04;
    const liftedY = 0.94;
    const liftedZ = -0.22;

    this.root.position.set(
      THREE.MathUtils.lerp(deskX, liftedX, this.liftBlend),
      THREE.MathUtils.lerp(deskY, liftedY, this.liftBlend),
      THREE.MathUtils.lerp(deskZ, liftedZ, this.liftBlend)
    );

    // Rotate from tabletop 3/4 profile to upright facing camera with all 4 paws dangling!
    this.root.rotation.set(
      THREE.MathUtils.lerp(0, -Math.PI * 0.26, this.liftBlend),
      THREE.MathUtils.lerp(this.baseRotY, 0.04, this.liftBlend),
      Math.sin(this.time * 4.8) * 0.03 * this.liftBlend
    );

    const breath = Math.sin(this.time * 2.1);
    const earFlick = Math.pow(Math.max(0, Math.sin(this.time * 1.45)), 18) * 0.17;
    const lickWave = Math.sin(this.time * 9.5);
    const tailWave = Math.sin(this.time * (isPushing ? 4.2 : 1.7)) * (isPushing ? 0.16 : 0.1);

    // Crouched tabletop hips fold (relaxes into long dangling body when lifted in Scene 05!)
    const crouchWeight = 1 - this.liftBlend;
    const hips = this.bones.get('hips');
    if (hips) {
      hips.position.y -= 0.18 * crouchWeight;
    }

    // Hind legs: tucked on desk -> dangling helplessly downward in Scene 05!
    const hindFold = crouchWeight;
    this.addBoneEuler('rearUpr.L', -0.92 * hindFold + 0.42 * this.liftBlend, 0, 0.14 * hindFold);
    this.addBoneEuler('rearLwr.L', 1.3 * hindFold - 0.15 * this.liftBlend, 0, 0);
    this.addBoneEuler('rearUpr.R', -0.92 * hindFold + 0.42 * this.liftBlend, 0, -0.14 * hindFold);
    this.addBoneEuler('rearLwr.R', 1.3 * hindFold - 0.15 * this.liftBlend, 0, 0);

    // Spine & chest breathing
    this.addBoneEuler('spine_04', (0.1 + breath * 0.02) * crouchWeight, 0, 0);
    this.addBoneEuler('chest', (0.08 + breath * 0.02) * crouchWeight, -0.04 * crouchWeight, 0);

    // Head pose:
    // - Idle/Push: intense focus toward right mug/object
    // - Lick (Scene 04): dips rhythmically toward raised white paw!
    // - Caught (Scene 05): pitches gently forward (+X) to offset torso lean so amber eyes stare straight at camera!
    const headPitch =
      0.12 * crouchWeight +
      this.lickBlend * (0.34 + lickWave * 0.12) +
      this.liftBlend * 0.42 -
      this.rareExcite * 0.08;
    const headYaw =
      -0.12 * crouchWeight * (1 - this.caughtFreezeBlend) * (1 - this.lickBlend) +
      this.lickBlend * 0.24 +
      this.caughtFreezeBlend * 0.22 * (1 - this.liftBlend);
    this.addBoneEuler(
      'neck2',
      -0.08 * crouchWeight + this.liftBlend * 0.24,
      -0.14 * crouchWeight * (1 - this.lickBlend),
      0.03 * crouchWeight
    );
    this.addBoneEuler('head', headPitch, headYaw, -0.03 * crouchWeight);

    // Ears perk up alertly for rare items or shock!
    const earAlert = this.rareExcite * 0.18 + this.caughtFreezeBlend * 0.24;
    this.addBoneEuler('ear.L_01', -earAlert, earFlick, 0.05);
    this.addBoneEuler('ear.R_01', -earAlert, -earFlick * 0.6, -0.05);

    // Right front paw:
    // - Idle: poised cleanly on walnut desk
    // - Push (Scene 02): stretches boldly forward past chest ruff onto the cup/item!
    // - Lick (Scene 04): lifts cleanly up to mouth for innocent paw-licking!
    // - Lifted (Scene 05): dangles helplessly downward!
    const shoveOsc = this.pushBlend * Math.sin(this.time * 18) * 0.08;
    const rightUprX =
      (-0.88 - this.pushBlend * (0.58 + snap.itemProgress * 0.26) + shoveOsc) * crouchWeight * (1 - this.lickBlend) +
      (-2.02 + lickWave * 0.09) * this.lickBlend +
      0.58 * this.liftBlend;
    const rightLwrX =
      (0.55 - this.pushBlend * 0.72) * crouchWeight * (1 - this.lickBlend) +
      (-1.05 - lickWave * 0.12) * this.lickBlend +
      0.22 * this.liftBlend;
    const rightPawX =
      (0.24 + this.pushBlend * 0.15) * crouchWeight * (1 - this.lickBlend) -
      0.32 * this.lickBlend;
    this.addBoneEuler('frontUpr.R', rightUprX, 0.06 * crouchWeight - 0.26 * this.lickBlend, -0.06);
    this.addBoneEuler('frontLwr.R', rightLwrX, 0, 0.08 * this.lickBlend);
    this.addBoneEuler('frontHorselink.R', rightPawX, 0, 0);

    // Left front paw: tucked on desk -> dangles downward in Scene 05
    this.addBoneEuler('frontUpr.L', -0.66 * crouchWeight + 0.58 * this.liftBlend, -0.08 * crouchWeight, 0.08 * crouchWeight);
    this.addBoneEuler('frontLwr.L', 0.82 * crouchWeight + 0.22 * this.liftBlend, 0, 0);

    // Gentle distributed tail sway (avoids sharp base fold!)
    this.addBoneEuler('tail1', -0.06 * crouchWeight - 0.28 * this.liftBlend, tailWave * 0.5, 0);
    this.addBoneEuler('tail2', -0.04 * crouchWeight, tailWave * 0.8, 0);
    this.addBoneEuler('tail3', 0, tailWave * 1.0, 0);
  }
}
