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

const TMP_V1 = new THREE.Vector3();
const TMP_V2 = new THREE.Vector3();
const TMP_V3 = new THREE.Vector3();
const TMP_V4 = new THREE.Vector3();
const TMP_V5 = new THREE.Vector3();
const TMP_V6 = new THREE.Vector3();
const TMP_V7 = new THREE.Vector3();
const TMP_V8 = new THREE.Vector3();
const TMP_M4 = new THREE.Matrix4();
const TMP_Q1 = new THREE.Quaternion();
const TMP_Q2 = new THREE.Quaternion();
const TMP_Q3 = new THREE.Quaternion();
const TMP_Q4 = new THREE.Quaternion();
const TMP_Q5 = new THREE.Quaternion();
const TMP_Q6 = new THREE.Quaternion();
const TMP_E1 = new THREE.Euler(0, 0, 0, 'XYZ');
const IK_LEFT_TARGET = new THREE.Vector3();
const IK_RIGHT_TARGET = new THREE.Vector3();
const IK_LEFT_POLE = new THREE.Vector3();
const IK_RIGHT_POLE = new THREE.Vector3();
const IK_LEFT_FINGER = new THREE.Vector3();
const IK_LEFT_PALM = new THREE.Vector3();
const IK_RIGHT_FINGER = new THREE.Vector3();
const IK_RIGHT_PALM = new THREE.Vector3();
const DEFAULT_FWD = new THREE.Vector3(0, 0, 1);
const DEFAULT_DOWN = new THREE.Vector3(0, -1, 0);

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
  private bodyMeshes: THREE.Mesh[] = [];
  private bodyMaterials: THREE.MeshPhysicalMaterial[] = [];
  private bones = new Map<string, THREE.Bone>();
  private baseQuats = new Map<string, THREE.Quaternion>();
  private time = 0;
  private turnAmount = 0;
  private stretchAmount = 0;
  private preserveNaturalColors: boolean;
  private palmAxisMinusZ: boolean;

  constructor(
    gltf: GLTF,
    opts?: { heightMeters?: number; preserveNaturalColors?: boolean; palmAxisMinusZ?: boolean }
  ) {
    this.preserveNaturalColors = Boolean(opts?.preserveNaturalColors);
    this.palmAxisMinusZ = Boolean(opts?.palmAxisMinusZ);
    this.model = gltf.scene;
    this.model.traverse((obj) => {
      if (obj instanceof THREE.SkinnedMesh || obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        this.bodyMeshes.push(obj);

        const mat = obj.material as THREE.MeshStandardMaterial;
        if (mat && mat.isMeshStandardMaterial) {
          const phys = new THREE.MeshPhysicalMaterial({
            map: mat.map,
            normalMap: mat.normalMap,
            roughnessMap: mat.roughnessMap,
            roughness: Math.max(0.76, mat.roughness),
            metalness: 0.0,
            sheen: 0.28,
            sheenRoughness: 0.86,
            sheenColor: new THREE.Color(this.preserveNaturalColors ? '#ffe6dc' : '#c8d4b0'),
            envMapIntensity: 0.42,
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

    this.root = normalizeModelToHeight(this.model, opts?.heightMeters ?? 1.74);
    this.root.name = this.preserveNaturalColors
      ? 'RealisticFemaleOwnerCharacter'
      : 'RealisticOwnerCharacter';
  }

  /** Returns world position next to owner's turning left ear for Scene 03 glowing amber `<<` chevrons! */
  getWarningEarWorldPos(out: THREE.Vector3): THREE.Vector3 {
    const head = this.bones.get('Head');
    if (head) {
      this.root.updateMatrixWorld(true);
      head.getWorldPosition(out);
      out.x -= 0.145;
      out.y += 0.055;
      out.z += 0.04;
      return out;
    }
    return out.set(this.root.position.x - 0.145, 1.38, this.root.position.z + 0.04);
  }

  setPerformanceMode(lowCostMaterial: boolean, castShadows: boolean): void {
    for (const m of this.bodyMaterials) {
      m.sheen = lowCostMaterial ? 0 : 0.28;
    }
    for (const mesh of this.bodyMeshes) {
      mesh.castShadow = castShadows;
    }
  }

  private poseBoneInRootSpace(name: string, eulerX: number, eulerY: number, eulerZ: number): void {
    const bone = this.bones.get(name);
    const base = this.baseQuats.get(name);
    if (!bone || !base || !bone.parent) return;

    bone.quaternion.copy(base);
    this.root.updateMatrixWorld(true);

    this.root.getWorldQuaternion(TMP_Q1);
    bone.parent.getWorldQuaternion(TMP_Q2);

    TMP_E1.set(eulerX, eulerY, eulerZ, 'XYZ');
    TMP_Q3.setFromEuler(TMP_E1);

    TMP_Q4.copy(TMP_Q2).invert();
    TMP_Q5.copy(TMP_Q1).invert();
    TMP_Q4.multiply(TMP_Q1).multiply(TMP_Q3).multiply(TMP_Q5).multiply(TMP_Q2);

    bone.quaternion.copy(TMP_Q4).multiply(base);
  }

  /**
   * Exact analytical 2-bone world-space IK solver for human arms (Arm -> ForeArm -> Hand).
   * Zero per-frame heap allocations for smooth GC-free frame pacing!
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

    const startUpperQ = TMP_Q5.copy(upper.quaternion);
    const startLowerQ = TMP_Q6.copy(lower.quaternion);

    this.root.updateMatrixWorld(true);
    const A = upper.getWorldPosition(TMP_V1);
    const B = lower.getWorldPosition(TMP_V2);
    const C = end.getWorldPosition(TMP_V3);

    const L1 = A.distanceTo(B);
    const L2 = B.distanceTo(C);
    if (L1 < 0.001 || L2 < 0.001) return;

    const toTarget = TMP_V4.copy(targetWorld).sub(A);
    const minDist = Math.abs(L1 - L2) + 0.015;
    const maxDist = L1 + L2 - 0.01;
    const rawLen = toTarget.length();
    const dist = THREE.MathUtils.clamp(rawLen, minDist, maxDist);
    const dir = rawLen > 1e-4 ? toTarget.divideScalar(rawLen) : TMP_V4.copy(DEFAULT_FWD);

    // Pole vector perpendicular to shoulder->target axis keeps elbow pointing outward & downward naturally
    const toPole = TMP_V5.copy(poleWorld).sub(A);
    toPole.addScaledVector(dir, -toPole.dot(dir));
    const bendDir = toPole.lengthSq() > 1e-6 ? toPole.normalize() : TMP_V5.copy(DEFAULT_DOWN);

    const cosAlpha = THREE.MathUtils.clamp(
      (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist),
      -1,
      1
    );
    const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));
    const desiredB = TMP_V6.copy(A)
      .addScaledVector(dir, L1 * cosAlpha)
      .addScaledVector(bendDir, L1 * sinAlpha);

    // Step 1: Rotate upper arm so (B - A) -> (desiredB - A)
    const curUpperDir = TMP_V7.copy(B).sub(A).normalize();
    const desUpperDir = TMP_V8.copy(desiredB).sub(A).normalize();
    const worldDelta1 = TMP_Q1.setFromUnitVectors(curUpperDir, desUpperDir);
    const upperParentWQ = upper.parent.getWorldQuaternion(TMP_Q2);
    const upperWQ = upper.getWorldQuaternion(TMP_Q3);
    const solvedUpperQ = TMP_Q4.copy(upperParentWQ).invert().multiply(worldDelta1).multiply(upperWQ);
    upper.quaternion.copy(solvedUpperQ);
    upper.updateMatrixWorld(true);

    // Step 2: Rotate forearm so (C - B) -> (target - B)
    const B2 = lower.getWorldPosition(TMP_V2);
    const C2 = end.getWorldPosition(TMP_V3);
    const curLowerDir = TMP_V7.copy(C2).sub(B2).normalize();
    const desLowerDir = TMP_V8.copy(targetWorld).sub(B2).normalize();
    const worldDelta2 = TMP_Q1.setFromUnitVectors(curLowerDir, desLowerDir);
    const lowerParentWQ = lower.parent.getWorldQuaternion(TMP_Q2);
    const lowerWQ = lower.getWorldQuaternion(TMP_Q3);
    const solvedLowerQ = lowerParentWQ.invert().multiply(worldDelta2).multiply(lowerWQ);

    upper.quaternion.copy(startUpperQ).slerp(solvedUpperQ, blend);
    lower.quaternion.copy(startLowerQ).slerp(solvedLowerQ, blend);
    upper.updateMatrixWorld(true);
  }

  /**
   * Explicitly aligns LeftHand / RightHand in world space AFTER 2-bone IK so palms ALWAYS cup
   * the cat naturally (inward on cheeks/ribcage, downward on back) with ZERO inverted or splayed hands!
   * Verified rest-pose bone axes of owner_olive.glb:
   * - Local +Y = finger tip direction
   * - LeftHand  local +X = palm normal (inward)
   * - RightHand local -X = palm normal (inward)
   */
  private orientHandInWorldSpace(
    handName: 'LeftHand' | 'RightHand',
    desiredFingerDirWorld: THREE.Vector3,
    desiredPalmNormalWorld: THREE.Vector3,
    blend: number
  ): void {
    if (blend <= 0.001) return;
    const hand = this.bones.get(handName);
    if (!hand || !hand.parent) return;

    this.root.updateMatrixWorld(true);

    const yAxis = TMP_V1.copy(desiredFingerDirWorld).normalize();
    const rawPalm = TMP_V2.copy(desiredPalmNormalWorld);
    rawPalm.addScaledVector(yAxis, -rawPalm.dot(yAxis));
    if (rawPalm.lengthSq() < 1e-6) return;
    rawPalm.normalize();

    if (this.palmAxisMinusZ) {
      // Grab3D Casual Woman (54-bone rig): local +Y = fingertips, local -Z = palm normal (thumbs naturally UP!)
      const zAxis = TMP_V4.copy(rawPalm).negate();
      const xAxis = TMP_V3.crossVectors(yAxis, zAxis).normalize();
      zAxis.crossVectors(xAxis, yAxis).normalize();
      TMP_M4.makeBasis(xAxis, yAxis, zAxis);
    } else {
      // Grab3D Man in T-Shirt (24-bone rig): LeftHand local +X = palm normal, RightHand local -X = palm normal
      const xAxis = handName === 'LeftHand' ? rawPalm : rawPalm.negate();
      const zAxis = TMP_V3.crossVectors(xAxis, yAxis).normalize();
      xAxis.crossVectors(yAxis, zAxis).normalize();
      TMP_M4.makeBasis(xAxis, yAxis, zAxis);
    }
    const targetWorldQ = TMP_Q1.setFromRotationMatrix(TMP_M4);

    const parentWorldQ = hand.parent.getWorldQuaternion(TMP_Q2);
    const desiredLocalQ = parentWorldQ.invert().multiply(targetWorldQ);

    hand.quaternion.slerp(desiredLocalQ, Math.min(1, blend));
    hand.updateMatrixWorld(true);
  }

  /** Exposes smooth 0..1 turn amount so scene can swivel the office chair cleanly during over-shoulder glare! */
  getTurnAmount(): number {
    return this.turnAmount;
  }

  setThemeTint(hexColor: string, sheenHex = '#c8d4b0'): void {
    if (this.preserveNaturalColors) {
      const sheen = new THREE.Color('#ffe6dc');
      for (const m of this.bodyMaterials) {
        m.color.set('#ffffff');
        m.sheenColor.copy(sheen);
      }
      return;
    }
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

    // Natural over-shoulder glare (paired with smooth chair swivel in scene.ts -> full ~160° glare right at cat!)
    const spineYaw = -this.turnAmount * 0.72;
    const neckYaw = -this.turnAmount * 0.56;
    const headYaw = -this.turnAmount * 0.78 + headDrift;

    // Petting punishment choreography: torso/head pose + exact 2-bone IK + explicit palm orientation!
    const s1 = Math.sin(petPhase);
    const c1 = Math.cos(petPhase);
    const rubAmp = petActive ? Math.min(1.5, 0.75 + petIntensity * 0.35) : 0;

    let spineLean = 0;
    const lArmX = -0.42 - this.stretchAmount * 0.85;
    const rArmX = -0.42 - this.stretchAmount * 0.85;
    const lArmZ = -1.12 + this.stretchAmount * 1.15;
    const rArmZ = 1.12 - this.stretchAmount * 1.15;
    const lForeX = -0.78 + typingL;
    const rForeX = -0.78 + typingR;
    let petHeadPitch = 0;
    let petHeadYaw = 0;
    let petHeadRoll = 0;

    if (approach > 0.01) {
      if (petStyle === 'mochi_cheeks') {
        // Lean warmly forward while keeping FULL face cleanly visible looking down at cat!
        spineLean = 0.16 * approach;
        petHeadPitch = 0.2 * approach + Math.abs(s1) * 0.035 * rubAmp;
        petHeadRoll = s1 * 0.055 * rubAmp;
      } else if (petStyle === 'back_ruffle') {
        spineLean = 0.2 * approach;
        petHeadPitch = 0.24 * approach + Math.sin(petPhase * 0.5) * 0.035 * rubAmp;
        petHeadRoll = c1 * 0.055 * rubAmp;
      } else {
        // 'belly_huff' (05-caught.png iconic hold!): upright proud/exasperated stance, head tilted slightly down-left toward cat — FULL FACE 100% VISIBLE!
        spineLean = 0.04 * approach;
        petHeadPitch = 0.15 * approach + Math.abs(c1) * 0.03 * rubAmp;
        petHeadYaw = -0.22 * approach + s1 * 0.07 * rubAmp;
        petHeadRoll = -0.08 * approach + c1 * 0.05 * rubAmp;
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
    this.poseBoneInRootSpace('LeftHand', 0, 0, 0);
    this.poseBoneInRootSpace('RightHand', 0, 0, 0);

    // Seated legs -> stand up smoothly as owner steps up to catch & pet the cat!
    const sitFactor = isCaught ? THREE.MathUtils.lerp(1.0, 0.08, approach) : 1.0;
    this.poseBoneInRootSpace('LeftUpLeg', -1.42 * sitFactor, 0.06, 0);
    this.poseBoneInRootSpace('RightUpLeg', -1.42 * sitFactor, -0.06, 0);
    this.poseBoneInRootSpace('LeftLeg', 1.38 * sitFactor, 0, 0);
    this.poseBoneInRootSpace('RightLeg', 1.38 * sitFactor, 0, 0);

    // Head focused on monitor -> glare over shoulder -> affectionately/exasperatedly look at cat!
    this.poseBoneInRootSpace(
      'neck',
      0.12 - this.turnAmount * 0.06 + petHeadPitch * 0.45,
      neckYaw + petHeadYaw * 0.4,
      sneezeShake * 0.6 + petHeadRoll * 0.4
    );
    this.poseBoneInRootSpace(
      'Head',
      0.06 + breath * 0.01 + this.turnAmount * 0.06 + petHeadPitch * 0.55,
      headYaw + petHeadYaw * 0.6,
      sneezeShake + petHeadRoll * 0.6
    );

    // Solve exact world-space 2-bone IK + explicit world-space hand palm alignment!
    if (approach > 0.02 && petting?.catWorldPos) {
      this.root.updateMatrixWorld(true);
      const ownerPos = this.root.position;
      const cat = petting.catWorldPos;

      // Remember: when owner faces +Z (toward camera/desk):
      // Owner's LEFT arm is on +X side (viewer's right); Owner's RIGHT arm is on -X side (viewer's left)!
      const leftTarget = IK_LEFT_TARGET;
      const rightTarget = IK_RIGHT_TARGET;
      const leftPole = IK_LEFT_POLE.set(ownerPos.x + 0.52, ownerPos.y + 0.92, ownerPos.z + 0.02);
      const rightPole = IK_RIGHT_POLE.set(ownerPos.x - 0.52, ownerPos.y + 0.92, ownerPos.z + 0.02);

      // Desired finger tip directions & palm normals in world space (oriented cleanly around the cat!)
      const leftFinger = IK_LEFT_FINGER;
      const leftPalm = IK_LEFT_PALM;
      const rightFinger = IK_RIGHT_FINGER;
      const rightPalm = IK_RIGHT_PALM;

      if (petStyle === 'mochi_cheeks') {
        // Palms cup cat's left & right cheeks symmetrically from outside, squeezing inward like plush mochi!
        const squeeze = (0.5 + 0.5 * s1) * 0.014 * rubAmp;
        const rubY = c1 * 0.012 * rubAmp;
        const yAdj = this.palmAxisMinusZ ? -0.042 : 0;
        const zAdj = this.palmAxisMinusZ ? -0.025 : 0;
        const hx = cat.x;
        const hy = cat.y + 0.195 + yAdj;
        const hz = cat.z - 0.01 + zAdj;
        leftTarget.set(hx + 0.105 - squeeze, hy + rubY, hz - 0.075);
        rightTarget.set(hx - 0.105 + squeeze, hy - rubY, hz - 0.075);

        leftFinger.set(-0.22, this.palmAxisMinusZ ? -0.08 : -0.22, 0.95);
        leftPalm.set(-0.96, -0.1, -0.2);
        rightFinger.set(0.22, this.palmAxisMinusZ ? -0.08 : -0.22, 0.95);
        rightPalm.set(0.96, -0.1, -0.2);
      } else if (petStyle === 'back_ruffle') {
        // Both palms rest flush above cat's back/shoulders, ruffling rapidly back-and-forth!
        const strokeL = s1 * 0.032 * rubAmp;
        const strokeR = -s1 * 0.032 * rubAmp;
        const pressL = Math.abs(c1) * 0.012 * rubAmp;
        const pressR = Math.abs(s1) * 0.012 * rubAmp;
        const yAdj = this.palmAxisMinusZ ? -0.02 : 0;
        const bx = cat.x;
        const by = cat.y + 0.195 + yAdj;
        const bz = cat.z - 0.045;
        leftTarget.set(bx + 0.088, by - pressL, bz - 0.055 + strokeL);
        rightTarget.set(bx - 0.088, by - pressR, bz - 0.055 + strokeR);

        leftFinger.set(-0.18, -0.35, 0.92);
        leftPalm.set(-0.25, -0.95, -0.18);
        rightFinger.set(0.18, -0.35, 0.92);
        rightPalm.set(0.25, -0.95, -0.18);
      } else {
        // 'belly_huff' (05-caught.png iconic under-armpit scoop!):
        // Wrists placed cleanly beside cat's ribcage so palms hug flush on her OUTER sides, leaving face & chest 100% OPEN!
        const swayX = s1 * 0.012 * rubAmp;
        const swayY = c1 * 0.009 * rubAmp;
        const xSpread = this.palmAxisMinusZ ? 0.092 : 0.104;
        const yAdj = this.palmAxisMinusZ ? -0.015 : 0;
        const zAdj = this.palmAxisMinusZ ? -0.022 : 0;
        leftTarget.set(cat.x + xSpread + swayX, cat.y + 0.132 + yAdj + swayY, cat.z - 0.088 + zAdj);
        rightTarget.set(cat.x - xSpread + swayX, cat.y + 0.132 + yAdj - swayY, cat.z - 0.088 + zAdj);
        leftPole.set(ownerPos.x + 0.56, ownerPos.y + 0.78, ownerPos.z + 0.04);
        rightPole.set(ownerPos.x - 0.56, ownerPos.y + 0.78, ownerPos.z + 0.04);

        leftFinger.set(-0.26, -0.06, 0.96);
        leftPalm.set(-0.96, 0.06, -0.26);
        rightFinger.set(0.26, -0.06, 0.96);
        rightPalm.set(0.96, 0.06, -0.26);
      }

      this.solveTwoBoneIK('LeftArm', 'LeftForeArm', 'LeftHand', leftTarget, leftPole, approach);
      this.solveTwoBoneIK('RightArm', 'RightForeArm', 'RightHand', rightTarget, rightPole, approach);

      this.orientHandInWorldSpace('LeftHand', leftFinger, leftPalm, approach);
      this.orientHandInWorldSpace('RightHand', rightFinger, rightPalm, approach);
    }
  }
}
