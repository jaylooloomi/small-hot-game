import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EngineSnapshot } from '../engine';
import { normalizeModelToHeight } from './assetLoader';

/**
 * Drives the rigged 24-bone CC0 adult male owner across all 5 scenes:
 * - Scene 01/02 (work): seated typing naturally at the ultrawide monitor
 * - Scene 03 (tell / turning): 6 distinct skeletal tells (ear twitch, head glance, stretch, sneeze, phone)
 * - Scene 04 (look): swivels body & head over shoulder staring suspiciously down at the cat!
 * - Scene 05 (caught): 0.4s glare freeze, then stands & steps forward scooping the cat into midair!
 */
export class RealisticOwnerController {
  public readonly root: THREE.Group;
  private model: THREE.Object3D;
  private bones = new Map<string, THREE.Bone>();
  private baseQuats = new Map<string, THREE.Quaternion>();
  private time = 0;

  private currentYaw = Math.PI;
  private headTurnBlend = 0;
  private liftBlend = 0;

  private readonly seatedPos = new THREE.Vector3(0.08, -0.22, -1.34);

  constructor(gltf: GLTF) {
    this.model = gltf.scene;
    this.model.traverse((obj) => {
      if (obj instanceof THREE.SkinnedMesh || obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;

        const mat = obj.material as THREE.MeshStandardMaterial;
        if (mat && mat.isMeshStandardMaterial) {
          mat.roughness = Math.max(0.72, mat.roughness);
          mat.metalness = 0.0;
          mat.envMapIntensity = 0.65;
        }
      }
      if (obj instanceof THREE.Bone) {
        this.bones.set(obj.name, obj);
        this.baseQuats.set(obj.name, obj.quaternion.clone());
      }
    });

    this.root = normalizeModelToHeight(this.model, 1.72);
    this.root.name = 'RealisticOwnerCharacter';
    this.root.position.copy(this.seatedPos);
    this.root.rotation.y = Math.PI;
  }

  private poseBoneInRootSpace(name: string, eulerX: number, eulerY: number, eulerZ: number): void {
    const bone = this.bones.get(name);
    const base = this.baseQuats.get(name);
    if (!bone || !base || !bone.parent) return;

    bone.quaternion.copy(base);
    this.root.updateMatrixWorld(true);

    const rootWorldQ = new THREE.Quaternion();
    this.root.getWorldQuaternion(rootWorldQ);

    const parentWorldQ = new THREE.Quaternion();
    bone.parent.getWorldQuaternion(parentWorldQ);

    const deltaInRoot = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(eulerX, eulerY, eulerZ, 'XYZ')
    );

    const invParent = parentWorldQ.clone().invert();
    const invRoot = rootWorldQ.clone().invert();
    const localDelta = invParent
      .multiply(rootWorldQ)
      .multiply(deltaInRoot)
      .multiply(invRoot)
      .multiply(parentWorldQ);

    bone.quaternion.copy(localDelta).multiply(base);
  }

  /**
   * Aims a bone (defined by the segment bone -> child) along an exact direction vector
   * in character root space (+X = character left, +Y = up, +Z = forward facing).
   * Immune to Mixamo/Blender bone roll conventions!
   */
  private aimBoneInRootSpace(
    boneName: string,
    childName: string,
    desiredDirInRoot: THREE.Vector3
  ): void {
    const bone = this.bones.get(boneName);
    const child = this.bones.get(childName);
    const base = this.baseQuats.get(boneName);
    if (!bone || !child || !base || !bone.parent) return;

    bone.quaternion.copy(base);
    this.root.updateMatrixWorld(true);

    const pBone = new THREE.Vector3();
    const pChild = new THREE.Vector3();
    bone.getWorldPosition(pBone);
    child.getWorldPosition(pChild);
    this.root.worldToLocal(pBone);
    this.root.worldToLocal(pChild);

    const currentDir = pChild.sub(pBone);
    if (currentDir.lengthSq() < 1e-8) return;
    currentDir.normalize();

    const targetDir = desiredDirInRoot.clone().normalize();
    const deltaInRoot = new THREE.Quaternion().setFromUnitVectors(currentDir, targetDir);

    const rootWorldQ = new THREE.Quaternion();
    this.root.getWorldQuaternion(rootWorldQ);

    const parentWorldQ = new THREE.Quaternion();
    bone.parent.getWorldQuaternion(parentWorldQ);

    const invParent = parentWorldQ.clone().invert();
    const invRoot = rootWorldQ.clone().invert();
    const localDelta = invParent
      .multiply(rootWorldQ)
      .multiply(deltaInRoot)
      .multiply(invRoot)
      .multiply(parentWorldQ);

    bone.quaternion.copy(localDelta).multiply(base);
  }

  /** Returns approximate world position near owner's turning left ear for Scene 03 amber warning chevron! */
  getWarningEarWorldPos(out: THREE.Vector3): THREE.Vector3 {
    const head = this.bones.get('Head');
    if (head) {
      head.getWorldPosition(out);
      out.x -= 0.14;
      out.y += 0.04;
      return out;
    }
    return out.set(this.root.position.x - 0.14, 1.38, this.root.position.z);
  }

  update(dtSec: number, snap: EngineSnapshot, caughtElapsedSec: number): void {
    const dt = Math.min(dtSec, 0.05);
    this.time += dt;

    const isCaught = snap.status === 'ended' && snap.endReason === 'caught';
    const targetLift = isCaught ? Math.max(0, Math.min(1, (caughtElapsedSec - 0.4) / 0.55)) : 0;
    this.liftBlend += (targetLift - this.liftBlend) * Math.min(1, dt * 10);

    // Determine target body swivel yaw & head twist across the 5-state watcher machine
    let targetYaw = Math.PI;
    let targetHeadTurn = 0;

    if (isCaught) {
      targetYaw = THREE.MathUtils.lerp(0.18, -0.04, this.liftBlend);
      targetHeadTurn = 0;
    } else if (snap.watcherState === 'work') {
      targetYaw = Math.PI;
      targetHeadTurn = 0;
    } else if (snap.watcherState === 'tell') {
      const p = snap.watcherStateProgress;
      targetYaw = Math.PI - (0.18 + p * 0.25);
      targetHeadTurn = 0.35 + p * 0.35;
    } else if (snap.watcherState === 'turning') {
      const maxTurn = snap.turnOutcome === 'fake_turn' ? Math.PI * 0.48 : Math.PI * 0.88;
      targetYaw = Math.PI - maxTurn * snap.watcherStateProgress;
      targetHeadTurn = snap.turnOutcome === 'fake_turn' ? 0.55 : 0.72;
    } else if (snap.watcherState === 'look') {
      targetYaw = Math.PI * 0.16;
      targetHeadTurn = 0.32;
    } else if (snap.watcherState === 'return') {
      targetYaw = THREE.MathUtils.lerp(Math.PI * 0.16, Math.PI, snap.watcherStateProgress);
      targetHeadTurn = (1 - snap.watcherStateProgress) * 0.2;
    }

    const yawSpeed = snap.watcherState === 'turning' || snap.watcherState === 'look' ? 14 : 9;
    this.currentYaw += (targetYaw - this.currentYaw) * Math.min(1, dt * yawSpeed);
    this.headTurnBlend += (targetHeadTurn - this.headTurnBlend) * Math.min(1, dt * 12);

    this.root.rotation.y = this.currentYaw;

    // Scene 05: Owner stands up and steps forward to scoop up the cat in front of the camera!
    this.root.position.set(
      THREE.MathUtils.lerp(this.seatedPos.x, 0.04, this.liftBlend),
      THREE.MathUtils.lerp(this.seatedPos.y, -0.05, this.liftBlend),
      THREE.MathUtils.lerp(this.seatedPos.z, -0.66, this.liftBlend)
    );

    const breath = Math.sin(this.time * 1.6);
    const isWorking = snap.watcherState === 'work' && snap.status !== 'ended';
    const typingL = isWorking ? Math.sin(this.time * 6.8) * 0.04 : 0;
    const typingR = isWorking ? Math.sin(this.time * 6.1 + 1.2) * 0.04 : 0;
    const headDrift = isWorking ? Math.sin(this.time * 0.65) * 0.025 : 0;

    // Distinct tell micro-gestures!
    const isStretch = snap.watcherState === 'tell' && snap.tellVariant === 'stretch';
    const isSneeze = snap.watcherState === 'tell' && snap.tellVariant === 'sneeze';
    const sneezeShake = isSneeze ? Math.sin(this.time * 32) * 0.07 : 0;

    // Spine twist when peering back over shoulder in Scene 04, upright when holding cat in Scene 05
    const spineTwist = -this.headTurnBlend * 0.28 * (1 - this.liftBlend);
    this.poseBoneInRootSpace('Spine', 0.06 * (1 - this.liftBlend) + breath * 0.01, spineTwist * 0.4, sneezeShake);
    this.poseBoneInRootSpace('Spine01', 0.05 * (1 - this.liftBlend) + breath * 0.01, spineTwist * 0.5, 0);
    this.poseBoneInRootSpace('Spine02', 0.04 * (1 - this.liftBlend), spineTwist * 0.4, 0);

    // Exact vector-aimed arms in character root space (+X=left, +Y=up, +Z=forward)!
    this.poseBoneInRootSpace('LeftShoulder', 0, 0, -0.04 + breath * 0.01);
    this.poseBoneInRootSpace('RightShoulder', 0, 0, 0.04 - breath * 0.01);

    if (isStretch) {
      this.aimBoneInRootSpace('LeftArm', 'LeftForeArm', new THREE.Vector3(0.45, 0.85, 0.25));
      this.aimBoneInRootSpace('RightArm', 'RightForeArm', new THREE.Vector3(-0.45, 0.85, 0.25));
      this.aimBoneInRootSpace('LeftForeArm', 'LeftHand', new THREE.Vector3(-0.2, 0.92, 0.3));
      this.aimBoneInRootSpace('RightForeArm', 'RightHand', new THREE.Vector3(0.2, 0.92, 0.3));
    } else {
      const l = this.liftBlend;
      // Upper arms: seated down-and-slightly-forward -> lifting forward toward the cat's sides!
      const leftUpperDir = new THREE.Vector3(
        THREE.MathUtils.lerp(0.22, 0.14, l),
        THREE.MathUtils.lerp(-0.88, -0.42, l),
        THREE.MathUtils.lerp(0.42, 0.88, l)
      );
      const rightUpperDir = new THREE.Vector3(
        -leftUpperDir.x,
        leftUpperDir.y,
        leftUpperDir.z
      );

      // Forearms: resting forward toward keyboard/lap -> cradling the cat's ribs gently in Scene 05!
      const leftForeDir = new THREE.Vector3(
        THREE.MathUtils.lerp(-0.18, -0.24, l),
        THREE.MathUtils.lerp(-0.12 + typingL, 0.24, l),
        THREE.MathUtils.lerp(0.97, 0.94, l)
      );
      const rightForeDir = new THREE.Vector3(
        -leftForeDir.x,
        THREE.MathUtils.lerp(-0.12 + typingR, 0.24, l),
        leftForeDir.z
      );

      this.aimBoneInRootSpace('LeftArm', 'LeftForeArm', leftUpperDir);
      this.aimBoneInRootSpace('RightArm', 'RightForeArm', rightUpperDir);
      this.aimBoneInRootSpace('LeftForeArm', 'LeftHand', leftForeDir);
      this.aimBoneInRootSpace('RightForeArm', 'RightHand', rightForeDir);
    }

    // Seated legs -> standing legs in Scene 05
    const seatBend = 1 - this.liftBlend;
    this.poseBoneInRootSpace('LeftUpLeg', -1.42 * seatBend, 0.06 * seatBend, 0);
    this.poseBoneInRootSpace('RightUpLeg', -1.42 * seatBend, -0.06 * seatBend, 0);
    this.poseBoneInRootSpace('LeftLeg', 1.38 * seatBend, 0, 0);
    this.poseBoneInRootSpace('RightLeg', 1.38 * seatBend, 0, 0);

    // Head: focused on monitor -> peers down suspiciously at cat in Scene 04 & Scene 05!
    const lookDownPitch =
      0.14 * (1 - this.liftBlend) +
      (snap.watcherState === 'look' ? 0.16 : 0) +
      this.liftBlend * 0.2;
    const headYaw =
      headDrift - this.headTurnBlend * 0.55 * (1 - this.liftBlend) + 0.18 * this.liftBlend;
    this.poseBoneInRootSpace('neck', lookDownPitch * 0.55, headYaw * 0.45, sneezeShake);
    this.poseBoneInRootSpace('Head', lookDownPitch * 0.55 + breath * 0.01, headYaw * 0.55, 0.06 * this.liftBlend);
  }
}
