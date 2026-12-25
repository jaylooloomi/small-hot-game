import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EngineSnapshot } from '../../engine';
import { normalizeModelToHeight } from './assetLoader';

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

  update(dtSec: number, snap: EngineSnapshot): void {
    const dt = Math.min(dtSec, 0.05);
    this.time += dt;

    const isCaught = snap.status === 'ended' && snap.endReason === 'caught';
    const isTell = snap.watcherState === 'tell';
    const isTurning = snap.watcherState === 'turning';
    const isLook = snap.watcherState === 'look';

    let targetTurn = 0;
    if (isCaught || isLook) {
      targetTurn = 1.0;
    } else if (isTurning) {
      const maxT = snap.turnOutcome === 'fake_turn' ? 0.45 : 1.0;
      targetTurn = maxT * snap.watcherStateProgress;
    } else if (isTell) {
      targetTurn = 0.22 + snap.watcherStateProgress * 0.16;
    } else if (snap.watcherState === 'return') {
      targetTurn = 1.0 - snap.watcherStateProgress;
    }

    const turnRate = isTurning || isLook ? 16 : 9;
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

    this.poseBoneInRootSpace('Spine', 0.05 + breath * 0.01, spineYaw * 0.35, 0);
    this.poseBoneInRootSpace('Spine01', 0.05 + breath * 0.01, spineYaw * 0.45, 0);
    this.poseBoneInRootSpace('Spine02', 0.04, spineYaw * 0.55, sneezeShake);

    // Arms lowered smoothly from T-pose and angled FORWARD (+Z toward monitor/keyboard, NEVER backward!)
    const stretchZ = this.stretchAmount * 1.15;
    this.poseBoneInRootSpace('LeftShoulder', 0, 0, -0.05 + breath * 0.01);
    this.poseBoneInRootSpace('RightShoulder', 0, 0, 0.05 - breath * 0.01);
    // Negative X rotates hanging arms FORWARD (+Z in character local space) toward the computer keyboard!
    this.poseBoneInRootSpace('LeftArm', -0.42 - this.stretchAmount * 0.85, -0.18, -1.12 + stretchZ);
    this.poseBoneInRootSpace('RightArm', -0.42 - this.stretchAmount * 0.85, 0.18, 1.12 - stretchZ);
    this.poseBoneInRootSpace('LeftForeArm', -0.78 + typingL, 0.28, 0);
    this.poseBoneInRootSpace('RightForeArm', -0.78 + typingR, -0.28, 0);

    // Seated legs
    const sitFactor = isCaught ? 0.25 : 1.0;
    this.poseBoneInRootSpace('LeftUpLeg', -1.42 * sitFactor, 0.06, 0);
    this.poseBoneInRootSpace('RightUpLeg', -1.42 * sitFactor, -0.06, 0);
    this.poseBoneInRootSpace('LeftLeg', 1.38 * sitFactor, 0, 0);
    this.poseBoneInRootSpace('RightLeg', 1.38 * sitFactor, 0, 0);

    // Head focused on monitor -> turns sharply over shoulder to glare at cat!
    this.poseBoneInRootSpace('neck', 0.12 - this.turnAmount * 0.05, neckYaw, sneezeShake * 0.6);
    this.poseBoneInRootSpace('Head', 0.06 + breath * 0.01 + this.turnAmount * 0.12, headYaw, sneezeShake);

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
