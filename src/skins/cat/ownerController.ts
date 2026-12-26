import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EngineSnapshot } from '../../engine';
import { PettingStyle } from '../types';
import { normalizeModelToHeight } from './assetLoader';

export interface OwnerPettingInput {
  active: boolean;
  approach: number; // 0..1 transition from freeze-glare into full petting posture
  style: PettingStyle;
  intensity: number;
  phase: number;
  /** World-space position of the cat's root (so analytical 2-bone IK places hands accurately!) */
  catWorldPos: THREE.Vector3;
}

/**
 * Drives the rigged CC0 adult male owner (24 bones, olive-green T-shirt, dark hair):
 * - Anatomically accurate seated typing posture (arms forward onto desk keyboard, NEVER bent backward!)
 * - Full 5-state watcher machine choreography:
 *   work -> tell (glowing golden `((` warning arcs like 03-turn-warning.png + gesture)
 *        -> turning -> look (sharp over-shoulder glare like 04-lick-paw.png) -> return
 *        -> caught (turns & scoops up cat like 05-caught.png)
 */
export class RealisticOwnerController {
  public readonly root: THREE.Group;
  private model: THREE.Object3D;
  private bodyMaterials: THREE.MeshPhysicalMaterial[] = [];
  private bones = new Map<string, THREE.Bone>();
  private baseQuats = new Map<string, THREE.Quaternion>();
  private warnArcsGroup = new THREE.Group();
  private warnArcMats: THREE.MeshBasicMaterial[] = [];
  private time = 0;
  private turnAmount = 0;
  private stretchAmount = 0;

  constructor(gltf: GLTF) {
    this.model = gltf.scene;
    this.model.traverse((obj) => {
      if (obj instanceof THREE.SkinnedMesh || obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;

        const mat = obj.material as THREE.MeshStandardMaterial;
        if (mat && mat.isMeshStandardMaterial) {
          const phys = new THREE.MeshPhysicalMaterial({
            map: mat.map,
            normalMap: mat.normalMap,
            roughnessMap: mat.roughnessMap,
            roughness: Math.max(0.86, mat.roughness),
            metalness: 0.0,
            sheen: 0.28,
            sheenRoughness: 0.88,
            sheenColor: new THREE.Color('#c8d4b0'),
            envMapIntensity: 0.4,
            side: mat.side,
          });
          this.bodyMaterials.push(phys);
          obj.material = phys;
        }
      }
      if (obj instanceof THREE.Bone) {
        this.bones.set(obj.name, obj);
        this.baseQuats.set(obj.name, obj.quaternion.clone());
      }
    });

    this.root = normalizeModelToHeight(this.model, 1.74);
    this.root.name = 'RealisticOwnerCharacter';

    this.buildWarningArcs();
  }

  private buildWarningArcs(): void {
    this.warnArcsGroup.position.set(0.18, 1.56, 0.02);
    for (let i = 0; i < 2; i++) {
      const r = 0.045 + i * 0.032;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffc857,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthTest: false,
      });
      this.warnArcMats.push(mat);
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.0055, 8, 24, Math.PI * 0.62),
        mat
      );
      arc.rotation.z = Math.PI * 0.69;
      arc.position.x = i * 0.022;
      this.warnArcsGroup.add(arc);
    }
    this.root.add(this.warnArcsGroup);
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
   * Exact analytical 2-bone world-space IK solver for human arms (Arm -> ForeArm -> Hand).
   * Ensures both palms land directly on the cat's cheeks / back / sides with natural outward elbows
   * and ZERO arm crossing or floating in empty air!
   */
  private solveTwoBoneIK(
    upperName: string,
    lowerName: string,
    endName: string,
    targetWorld: THREE.Vector3,
    poleWorld: THREE.Vector3,
    blend: number
  ): void {
    if (blend <= 0.001) return;
    const upper = this.bones.get(upperName);
    const lower = this.bones.get(lowerName);
    const end = this.bones.get(endName);
    if (!upper || !lower || !end || !upper.parent || !lower.parent) return;

    const startUpperQ = upper.quaternion.clone();
    const startLowerQ = lower.quaternion.clone();

    this.root.updateMatrixWorld(true);
    const A = upper.getWorldPosition(new THREE.Vector3());
    const B = lower.getWorldPosition(new THREE.Vector3());
    const C = end.getWorldPosition(new THREE.Vector3());

    const L1 = A.distanceTo(B);
    const L2 = B.distanceTo(C);
    if (L1 < 0.001 || L2 < 0.001) return;

    const toTarget = targetWorld.clone().sub(A);
    const minDist = Math.abs(L1 - L2) + 0.015;
    const maxDist = L1 + L2 - 0.01;
    const dist = THREE.MathUtils.clamp(toTarget.length(), minDist, maxDist);
    const dir = toTarget.lengthSq() > 1e-8 ? toTarget.normalize() : new THREE.Vector3(0, 0, 1);

    // Pole vector perpendicular to shoulder->target axis keeps elbow pointing outward & downward naturally
    const toPole = poleWorld.clone().sub(A);
    toPole.addScaledVector(dir, -toPole.dot(dir));
    const bendDir = toPole.lengthSq() > 1e-6 ? toPole.normalize() : new THREE.Vector3(0, -1, 0);

    const cosAlpha = THREE.MathUtils.clamp(
      (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist),
      -1,
      1
    );
    const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));
    const desiredB = A.clone()
      .addScaledVector(dir, L1 * cosAlpha)
      .addScaledVector(bendDir, L1 * sinAlpha);

    // Step 1: Rotate upper arm so (B - A) -> (desiredB - A)
    const curUpperDir = B.clone().sub(A).normalize();
    const desUpperDir = desiredB.clone().sub(A).normalize();
    const worldDelta1 = new THREE.Quaternion().setFromUnitVectors(curUpperDir, desUpperDir);
    const upperParentWQ = upper.parent.getWorldQuaternion(new THREE.Quaternion());
    const upperWQ = upper.getWorldQuaternion(new THREE.Quaternion());
    const solvedUpperQ = upperParentWQ
      .clone()
      .invert()
      .multiply(worldDelta1)
      .multiply(upperWQ);
    upper.quaternion.copy(solvedUpperQ);
    upper.updateMatrixWorld(true);

    // Step 2: Rotate forearm so (C - B) -> (target - B)
    const B2 = lower.getWorldPosition(new THREE.Vector3());
    const C2 = end.getWorldPosition(new THREE.Vector3());
    const curLowerDir = C2.clone().sub(B2).normalize();
    const desLowerDir = targetWorld.clone().sub(B2).normalize();
    const worldDelta2 = new THREE.Quaternion().setFromUnitVectors(curLowerDir, desLowerDir);
    const lowerParentWQ = lower.parent.getWorldQuaternion(new THREE.Quaternion());
    const lowerWQ = lower.getWorldQuaternion(new THREE.Quaternion());
    const solvedLowerQ = lowerParentWQ
      .clone()
      .invert()
      .multiply(worldDelta2)
      .multiply(lowerWQ);

    upper.quaternion.copy(startUpperQ).slerp(solvedUpperQ, blend);
    lower.quaternion.copy(startLowerQ).slerp(solvedLowerQ, blend);
    upper.updateMatrixWorld(true);
  }

  setThemeTint(hexColor: string, sheenHex = '#c8d4b0'): void {
    const col = new THREE.Color(hexColor);
    const sheen = new THREE.Color(sheenHex);
    for (const m of this.bodyMaterials) {
      m.color.copy(col);
      m.sheenColor.copy(sheen);
    }
  }

  update(dtSec: number, snap: EngineSnapshot, petting?: OwnerPettingInput): void {
    const dt = Math.min(dtSec, 0.05);
    this.time += dt;

    const isCaught = snap.status === 'ended' && snap.endReason === 'caught';
    const isTell = snap.watcherState === 'tell';
    const isTurning = snap.watcherState === 'turning';
    const isLook = snap.watcherState === 'look';

    const approach = isCaught ? (petting?.approach ?? 0) : 0;
    const petActive = Boolean(isCaught && petting?.active);
    const petIntensity = petActive ? Math.min(petting?.intensity ?? 1, 2.3) : 0;
    const petPhase = petting?.phase ?? this.time * 22;
    const petStyle = petting?.style ?? 'mochi_cheeks';

    let targetTurn = 0;
    if (isCaught) {
      // During the 0.38s freeze-frame, glare over shoulder; as whole body turns around (approach -> 1), straighten neck to face cat!
      targetTurn = 1.0 - approach;
    } else if (isLook) {
      targetTurn = 1.0;
    } else if (isTurning) {
      const maxT = snap.turnOutcome === 'fake_turn' ? 0.45 : 1.0;
      targetTurn = maxT * snap.watcherStateProgress;
    } else if (isTell) {
      targetTurn = 0.22 + snap.watcherStateProgress * 0.16;
    } else if (snap.watcherState === 'return') {
      targetTurn = 1.0 - snap.watcherStateProgress;
    }

    const turnRate = isTurning || isLook || isCaught ? 16 : 9;
    this.turnAmount += (targetTurn - this.turnAmount) * Math.min(1, dt * turnRate);

    const targetStretch = isTell && snap.tellVariant === 'stretch' ? 1 : 0;
    this.stretchAmount += (targetStretch - this.stretchAmount) * Math.min(1, dt * 8);

    const breath = Math.sin(this.time * 1.6);
    const isWorking = snap.watcherState === 'work';
    const typingL = isWorking ? Math.sin(this.time * 6.8) * 0.03 : 0;
    const typingR = isWorking ? Math.sin(this.time * 6.1 + 1.2) * 0.03 : 0;
    const headDrift = isWorking ? Math.sin(this.time * 0.65) * 0.025 : 0;
    const sneezeShake =
      isTell && snap.tellVariant === 'sneeze' ? Math.sin(this.time * 34) * 0.06 : 0;

    // Natural over-shoulder turn distributed across Spine -> Neck -> Head
    const spineYaw = -this.turnAmount * 0.68;
    const neckYaw = -this.turnAmount * 0.55;
    const headYaw = -this.turnAmount * 0.72 + headDrift;

    // Petting punishment choreography: torso/head pose + exact 2-bone IK hands locked onto cat!
    const s1 = Math.sin(petPhase);
    const c1 = Math.cos(petPhase);
    const rubAmp = petActive ? Math.min(1.6, 0.8 + petIntensity * 0.4) : 0;

    let spineLean = 0;
    const lArmX = -0.42 - this.stretchAmount * 0.85;
    const rArmX = -0.42 - this.stretchAmount * 0.85;
    const lArmZ = -1.12 + this.stretchAmount * 1.15;
    const rArmZ = 1.12 - this.stretchAmount * 1.15;
    const lForeX = -0.78 + typingL;
    const rForeX = -0.78 + typingR;
    let lHandZ = 0;
    let rHandZ = 0;
    let petHeadPitch = 0;
    let petHeadYaw = 0;
    let petHeadRoll = 0;

    if (approach > 0.01) {
      if (petStyle === 'mochi_cheeks') {
        spineLean = 0.24 * approach;
        lHandZ = s1 * 0.22 * rubAmp;
        rHandZ = -s1 * 0.22 * rubAmp;
        petHeadPitch = 0.26 * approach + Math.abs(s1) * 0.05 * rubAmp;
        petHeadRoll = s1 * 0.06 * rubAmp;
      } else if (petStyle === 'back_ruffle') {
        spineLean = 0.3 * approach;
        lHandZ = c1 * 0.24 * rubAmp;
        rHandZ = -c1 * 0.24 * rubAmp;
        petHeadPitch = 0.34 * approach + Math.sin(petPhase * 0.5) * 0.05 * rubAmp;
        petHeadRoll = c1 * 0.06 * rubAmp;
      } else {
        spineLean = 0.14 * approach;
        petHeadPitch = 0.42 * approach + Math.abs(c1) * 0.07 * rubAmp;
        petHeadYaw = s1 * 0.2 * rubAmp;
        petHeadRoll = c1 * 0.1 * rubAmp;
      }
    }

    // Note: Bone hierarchy is Hips -> Spine02 -> Spine01 -> Spine -> (Shoulders, neck -> Head)
    this.poseBoneInRootSpace('Spine02', 0.04 + spineLean * 0.45 + breath * 0.01, spineYaw * 0.35, 0);
    this.poseBoneInRootSpace('Spine01', 0.05 + spineLean * 0.35 + breath * 0.01, spineYaw * 0.45, 0);
    this.poseBoneInRootSpace('Spine', 0.05 + spineLean * 0.2, spineYaw * 0.55, sneezeShake + petHeadRoll * 0.2);

    this.poseBoneInRootSpace('LeftShoulder', 0, 0, -0.05 + breath * 0.01);
    this.poseBoneInRootSpace('RightShoulder', 0, 0, 0.05 - breath * 0.01);
    this.poseBoneInRootSpace('LeftArm', lArmX, -0.18, lArmZ);
    this.poseBoneInRootSpace('RightArm', rArmX, 0.18, rArmZ);
    this.poseBoneInRootSpace('LeftForeArm', lForeX, 0.28, 0);
    this.poseBoneInRootSpace('RightForeArm', rForeX, -0.28, 0);
    this.poseBoneInRootSpace('LeftHand', 0, 0, lHandZ);
    this.poseBoneInRootSpace('RightHand', 0, 0, rHandZ);

    // Seated legs -> stand up smoothly as owner rushes forward to pet the cat!
    const sitFactor = isCaught ? THREE.MathUtils.lerp(1.0, 0.1, approach) : 1.0;
    this.poseBoneInRootSpace('LeftUpLeg', -1.42 * sitFactor, 0.06, 0);
    this.poseBoneInRootSpace('RightUpLeg', -1.42 * sitFactor, -0.06, 0);
    this.poseBoneInRootSpace('LeftLeg', 1.38 * sitFactor, 0, 0);
    this.poseBoneInRootSpace('RightLeg', 1.38 * sitFactor, 0, 0);

    // Head focused on monitor -> glare over shoulder -> affectionately dive into petting!
    this.poseBoneInRootSpace(
      'neck',
      0.12 - this.turnAmount * 0.05 + petHeadPitch * 0.45,
      neckYaw + petHeadYaw * 0.35,
      sneezeShake * 0.6 + petHeadRoll * 0.4
    );
    this.poseBoneInRootSpace(
      'Head',
      0.06 + breath * 0.01 + this.turnAmount * 0.12 + petHeadPitch * 0.55,
      headYaw + petHeadYaw * 0.65,
      sneezeShake + petHeadRoll * 0.6
    );

    // Solve exact world-space 2-bone IK so both hands lock directly onto the cat (NEVER cross or float!)
    if (approach > 0.02 && petting?.catWorldPos) {
      this.root.updateMatrixWorld(true);
      const ownerPos = this.root.position;
      const cat = petting.catWorldPos;

      // Remember: when owner faces +Z (toward camera/desk):
      // Owner's LEFT arm is on +X side (viewer's right); Owner's RIGHT arm is on -X side (viewer's left)!
      const leftTarget = new THREE.Vector3();
      const rightTarget = new THREE.Vector3();
      const leftPole = new THREE.Vector3(ownerPos.x + 0.55, ownerPos.y + 1.05, ownerPos.z - 0.15);
      const rightPole = new THREE.Vector3(ownerPos.x - 0.55, ownerPos.y + 1.05, ownerPos.z - 0.15);

      if (petStyle === 'mochi_cheeks') {
        // Palms cup cat's left & right cheeks cleanly from outside and squish inward in unison!
        const squeeze = (0.5 + 0.5 * s1) * 0.018 * rubAmp;
        const rubY = c1 * 0.014 * rubAmp;
        const headCenter = new THREE.Vector3(cat.x, cat.y + 0.215, cat.z + 0.02);
        leftTarget.set(headCenter.x + 0.11 - squeeze, headCenter.y + rubY, headCenter.z - 0.06);
        rightTarget.set(headCenter.x - 0.11 + squeeze, headCenter.y - rubY, headCenter.z - 0.06);
      } else if (petStyle === 'back_ruffle') {
        // Both hands rest clearly separated on left & right of cat's back/head, stroking alternating back-and-forth!
        const strokeL = s1 * 0.042 * rubAmp;
        const strokeR = -s1 * 0.042 * rubAmp;
        const pressL = Math.abs(c1) * 0.016 * rubAmp;
        const pressR = Math.abs(s1) * 0.016 * rubAmp;
        const backCenter = new THREE.Vector3(cat.x, cat.y + 0.24, cat.z - 0.02);
        leftTarget.set(backCenter.x + 0.115, backCenter.y - pressL, backCenter.z - 0.05 + strokeL);
        rightTarget.set(backCenter.x - 0.115, backCenter.y - pressR, backCenter.z - 0.05 + strokeR);
      } else {
        // 'belly_huff': Both hands symmetrically cradle under cat's ribcage/armpits at chest height!
        const swayX = s1 * 0.018 * rubAmp;
        const swayY = c1 * 0.012 * rubAmp;
        leftTarget.set(cat.x + 0.11 + swayX, cat.y + 0.065 + swayY, cat.z - 0.05);
        rightTarget.set(cat.x - 0.11 + swayX, cat.y + 0.065 - swayY, cat.z - 0.05);
        leftPole.set(ownerPos.x + 0.55, ownerPos.y + 0.82, ownerPos.z - 0.18);
        rightPole.set(ownerPos.x - 0.55, ownerPos.y + 0.82, ownerPos.z - 0.18);
      }

      this.solveTwoBoneIK('LeftArm', 'LeftForeArm', 'LeftHand', leftTarget, leftPole, approach);
      this.solveTwoBoneIK('RightArm', 'RightForeArm', 'RightHand', rightTarget, rightPole, approach);
    }

    // Glowing golden `((` warning arcs beside head during tell / turning
    const showArcs = isTell || isTurning;
    const pulse = 0.72 + Math.sin(this.time * 22) * 0.28;
    const arcColor = isLook || isCaught ? 0xff4d4d : 0xffc857;
    for (let i = 0; i < this.warnArcMats.length; i++) {
      const targetOp = showArcs ? (0.92 - i * 0.2) * pulse : 0;
      this.warnArcMats[i].color.setHex(arcColor);
      this.warnArcMats[i].opacity += (targetOp - this.warnArcMats[i].opacity) * Math.min(1, dt * 18);
    }
    this.warnArcsGroup.scale.setScalar(0.92 + Math.sin(this.time * 18) * 0.1);
  }
}
