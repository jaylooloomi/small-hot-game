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

    // Petting punishment choreography (3 hilarious styles!)
    const s1 = Math.sin(petPhase);
    const c1 = Math.cos(petPhase);
    const rubAmp = petActive ? Math.min(1.85, 0.85 + petIntensity * 0.45) : 0;

    let spineLean = 0;
    let lArmX = -0.42 - this.stretchAmount * 0.85;
    let rArmX = -0.42 - this.stretchAmount * 0.85;
    let lArmY = -0.18;
    let rArmY = 0.18;
    let lArmZ = -1.12 + this.stretchAmount * 1.15;
    let rArmZ = 1.12 - this.stretchAmount * 1.15;
    let lForeX = -0.78 + typingL;
    let rForeX = -0.78 + typingR;
    let lForeY = 0.28;
    let rForeY = -0.28;
    let lHandZ = 0;
    let rHandZ = 0;
    let petHeadPitch = 0;
    let petHeadYaw = 0;
    let petHeadRoll = 0;

    if (approach > 0.01) {
      // Note on root-space Y rotation for forward-reaching arms (+Z):
      // Negative Y swings LeftArm/LeftForeArm INWARD toward center (-X);
      // Positive Y swings RightArm/RightForeArm INWARD toward center (+X)!
      if (petStyle === 'mochi_cheeks') {
        // Lean right over desk & aggressively squish/knead cat's cheeks from both sides!
        spineLean = 0.24 * approach;
        const tLArmX = -0.82 + s1 * 0.11 * rubAmp;
        const tRArmX = -0.82 - s1 * 0.11 * rubAmp;
        const tLArmY = -0.22 + c1 * 0.1 * rubAmp;
        const tRArmY = 0.22 - c1 * 0.1 * rubAmp;
        const tLArmZ = -1.04 + c1 * 0.09 * rubAmp;
        const tRArmZ = 1.04 - c1 * 0.09 * rubAmp;
        const tLForeX = -0.52 - c1 * 0.18 * rubAmp;
        const tRForeX = -0.52 + c1 * 0.18 * rubAmp;
        const tLForeY = -0.54 - s1 * 0.16 * rubAmp;
        const tRForeY = 0.54 - s1 * 0.16 * rubAmp;

        lArmX = THREE.MathUtils.lerp(lArmX, tLArmX, approach);
        rArmX = THREE.MathUtils.lerp(rArmX, tRArmX, approach);
        lArmY = THREE.MathUtils.lerp(lArmY, tLArmY, approach);
        rArmY = THREE.MathUtils.lerp(rArmY, tRArmY, approach);
        lArmZ = THREE.MathUtils.lerp(lArmZ, tLArmZ, approach);
        rArmZ = THREE.MathUtils.lerp(rArmZ, tRArmZ, approach);
        lForeX = THREE.MathUtils.lerp(lForeX, tLForeX, approach);
        rForeX = THREE.MathUtils.lerp(rForeX, tRForeX, approach);
        lForeY = THREE.MathUtils.lerp(lForeY, tLForeY, approach);
        rForeY = THREE.MathUtils.lerp(rForeY, tRForeY, approach);
        lHandZ = s1 * 0.28 * rubAmp;
        rHandZ = -s1 * 0.28 * rubAmp;
        petHeadPitch = 0.28 * approach + Math.abs(s1) * 0.06 * rubAmp;
        petHeadRoll = s1 * 0.08 * rubAmp;
      } else if (petStyle === 'back_ruffle') {
        // Lean deeper & vigorously ruffle cat's back fur with alternating rapid scrubs!
        spineLean = 0.32 * approach;
        const tLArmX = -0.74 + s1 * 0.22 * rubAmp;
        const tRArmX = -0.74 - s1 * 0.22 * rubAmp;
        const tLArmZ = -1.02 + Math.abs(c1) * 0.07 * rubAmp;
        const tRArmZ = 1.02 - Math.abs(c1) * 0.07 * rubAmp;
        const tLForeX = -0.44 - c1 * 0.26 * rubAmp;
        const tRForeX = -0.44 + c1 * 0.26 * rubAmp;
        const tLForeY = -0.46;
        const tRForeY = 0.46;

        lArmX = THREE.MathUtils.lerp(lArmX, tLArmX, approach);
        rArmX = THREE.MathUtils.lerp(rArmX, tRArmX, approach);
        lArmY = THREE.MathUtils.lerp(lArmY, -0.2, approach);
        rArmY = THREE.MathUtils.lerp(rArmY, 0.2, approach);
        lArmZ = THREE.MathUtils.lerp(lArmZ, tLArmZ, approach);
        rArmZ = THREE.MathUtils.lerp(rArmZ, tRArmZ, approach);
        lForeX = THREE.MathUtils.lerp(lForeX, tLForeX, approach);
        rForeX = THREE.MathUtils.lerp(rForeX, tRForeX, approach);
        lForeY = THREE.MathUtils.lerp(lForeY, tLForeY, approach);
        rForeY = THREE.MathUtils.lerp(rForeY, tRForeY, approach);
        lHandZ = c1 * 0.32 * rubAmp;
        rHandZ = -c1 * 0.32 * rubAmp;
        petHeadPitch = 0.36 * approach + Math.sin(petPhase * 0.5) * 0.07 * rubAmp;
        petHeadRoll = c1 * 0.09 * rubAmp;
      } else {
        // 'belly_huff': Both hands curl UP to cradle cat at chest/chin height while face buries into fluffy belly!
        spineLean = 0.16 * approach;
        const tLArmX = -0.56 + c1 * 0.06 * rubAmp;
        const tRArmX = -0.56 - c1 * 0.06 * rubAmp;
        const tLArmZ = -1.06 + s1 * 0.07 * rubAmp;
        const tRArmZ = 1.06 + s1 * 0.07 * rubAmp;
        const tLForeX = -1.62 + s1 * 0.1 * rubAmp;
        const tRForeX = -1.62 - s1 * 0.1 * rubAmp;
        const tLForeY = -0.34;
        const tRForeY = 0.34;

        lArmX = THREE.MathUtils.lerp(lArmX, tLArmX, approach);
        rArmX = THREE.MathUtils.lerp(rArmX, tRArmX, approach);
        lArmY = THREE.MathUtils.lerp(lArmY, -0.18, approach);
        rArmY = THREE.MathUtils.lerp(rArmY, 0.18, approach);
        lArmZ = THREE.MathUtils.lerp(lArmZ, tLArmZ, approach);
        rArmZ = THREE.MathUtils.lerp(rArmZ, tRArmZ, approach);
        lForeX = THREE.MathUtils.lerp(lForeX, tLForeX, approach);
        rForeX = THREE.MathUtils.lerp(rForeX, tRForeX, approach);
        lForeY = THREE.MathUtils.lerp(lForeY, tLForeY, approach);
        rForeY = THREE.MathUtils.lerp(rForeY, tRForeY, approach);
        // Enthusiastic face-in-belly nuzzling!
        petHeadPitch = 0.42 * approach + Math.abs(c1) * 0.08 * rubAmp;
        petHeadYaw = s1 * 0.24 * rubAmp;
        petHeadRoll = c1 * 0.14 * rubAmp;
      }
    }

    this.poseBoneInRootSpace('Spine', 0.05 + spineLean * 0.45 + breath * 0.01, spineYaw * 0.35, 0);
    this.poseBoneInRootSpace('Spine01', 0.05 + spineLean * 0.35 + breath * 0.01, spineYaw * 0.45, 0);
    this.poseBoneInRootSpace('Spine02', 0.04 + spineLean * 0.2, spineYaw * 0.55, sneezeShake + petHeadRoll * 0.25);

    this.poseBoneInRootSpace('LeftShoulder', 0, 0, -0.05 + breath * 0.01);
    this.poseBoneInRootSpace('RightShoulder', 0, 0, 0.05 - breath * 0.01);
    this.poseBoneInRootSpace('LeftArm', lArmX, lArmY, lArmZ);
    this.poseBoneInRootSpace('RightArm', rArmX, rArmY, rArmZ);
    this.poseBoneInRootSpace('LeftForeArm', lForeX, lForeY, 0);
    this.poseBoneInRootSpace('RightForeArm', rForeX, rForeY, 0);
    this.poseBoneInRootSpace('LeftHand', 0, 0, lHandZ);
    this.poseBoneInRootSpace('RightHand', 0, 0, rHandZ);

    // Seated legs -> stand up smoothly as owner rushes forward to pet the cat!
    const sitFactor = isCaught ? THREE.MathUtils.lerp(1.0, 0.12, approach) : 1.0;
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
