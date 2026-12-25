import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { normalizeModelToHeight } from './assetLoader';

/**
 * Drives the rigged CC0 adult male owner (24 bones, olive-green T-shirt, black hair):
 * Applies character-space rotations converted cleanly into each bone's local space so the arms
 * lower naturally from T-pose into a relaxed seated desk-working posture facing the monitor.
 */
export class RealisticOwnerController {
  public readonly root: THREE.Group;
  private model: THREE.Object3D;
  private bones = new Map<string, THREE.Bone>();
  private baseQuats = new Map<string, THREE.Quaternion>();
  private time = 0;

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
  }

  /**
   * Resets bone to bind pose and applies a rotation defined in character-root space
   * (+X right/left, +Y up, +Z forward in character facing direction).
   */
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

    // Convert character-space delta into parent-bone local space:
    // q_local_new = parentWorldQ^-1 * rootWorldQ * deltaInRoot * rootWorldQ^-1 * parentWorldQ * base
    const invParent = parentWorldQ.clone().invert();
    const invRoot = rootWorldQ.clone().invert();
    const localDelta = invParent
      .multiply(rootWorldQ)
      .multiply(deltaInRoot)
      .multiply(invRoot)
      .multiply(parentWorldQ);

    bone.quaternion.copy(localDelta).multiply(base);
  }

  update(dtSec: number): void {
    const dt = Math.min(dtSec, 0.05);
    this.time += dt;

    const breath = Math.sin(this.time * 1.6);
    const typingL = Math.sin(this.time * 6.8) * 0.03;
    const typingR = Math.sin(this.time * 6.1 + 1.2) * 0.03;
    const headDrift = Math.sin(this.time * 0.65) * 0.025;

    // Slight forward working posture
    this.poseBoneInRootSpace('Spine', 0.06 + breath * 0.01, 0, 0);
    this.poseBoneInRootSpace('Spine01', 0.06 + breath * 0.01, 0, 0);
    this.poseBoneInRootSpace('Spine02', 0.04, 0, 0);

    // Drop arms naturally from T-pose down along torso and angle forward onto computer desk!
    this.poseBoneInRootSpace('LeftShoulder', 0, 0, -0.08 + breath * 0.012);
    this.poseBoneInRootSpace('RightShoulder', 0, 0, 0.08 - breath * 0.012);
    this.poseBoneInRootSpace('LeftArm', 0.38, 0.12, -1.08);
    this.poseBoneInRootSpace('RightArm', 0.38, -0.12, 1.08);
    this.poseBoneInRootSpace('LeftForeArm', -0.95 + typingL, -0.22, 0.08);
    this.poseBoneInRootSpace('RightForeArm', -0.92 + typingR, 0.22, -0.08);

    // Relaxed seated thighs & knees
    this.poseBoneInRootSpace('LeftUpLeg', -1.42, 0.06, 0);
    this.poseBoneInRootSpace('RightUpLeg', -1.42, -0.06, 0);
    this.poseBoneInRootSpace('LeftLeg', 1.38, 0, 0);
    this.poseBoneInRootSpace('RightLeg', 1.38, 0, 0);

    // Head focused calmly on the ultrawide monitor
    this.poseBoneInRootSpace('neck', 0.14, headDrift * 0.5, 0);
    this.poseBoneInRootSpace('Head', 0.08 + breath * 0.01, headDrift, 0);
  }
}
