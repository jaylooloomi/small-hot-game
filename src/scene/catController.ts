import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { normalizeModelToHeight } from './assetLoader';

/**
 * Drives the rigged CC0 photorealistic orange tabby cat (55 bones, 5 clips):
 * - Balanced warm Fresnel fur sheen (avoids overexposure so tabby stripes & amber eyes pop)
 * - AnimationMixer skeletal animation + tabletop crouched posture facing the yellow mug
 * - Fitted 3D deep-teal leather collar around neck base + ultra-fine translucent whiskers
 */
export class RealisticCatController {
  public readonly root: THREE.Group;
  private mixer: THREE.AnimationMixer;
  private bones = new Map<string, THREE.Bone>();
  private time = 0;
  private pushBlend = 0;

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
            color: new THREE.Color('#d9c2ae'), // Balanced albedo under golden sunset light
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
    // Attach deep-teal leather collar cleanly around the neck base on the chest/neck junction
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

  update(dtSec: number, isPushing = false): void {
    const dt = Math.min(dtSec, 0.05);
    this.time += dt;
    this.mixer.update(dt);

    const targetPush = isPushing ? 1 : 0;
    this.pushBlend += (targetPush - this.pushBlend) * Math.min(1, dt * 8);

    const breath = Math.sin(this.time * 2.1);
    const earFlick = Math.pow(Math.max(0, Math.sin(this.time * 1.4)), 18) * 0.16;
    const tailWave = Math.sin(this.time * 1.8) * 0.14;

    // Crouched tabletop posture resting comfortably on the walnut desk
    const hips = this.bones.get('hips');
    if (hips) {
      hips.position.y -= 0.24;
    }
    this.addBoneEuler('rearUpr.L', -0.95, 0, 0.15);
    this.addBoneEuler('rearLwr.L', 1.35, 0, 0);
    this.addBoneEuler('rearUpr.R', -0.95, 0, -0.15);
    this.addBoneEuler('rearLwr.R', 1.35, 0, 0);

    this.addBoneEuler('spine_04', 0.12 + breath * 0.025, 0, 0);
    this.addBoneEuler('chest', 0.1 + breath * 0.02, -0.05, 0);

    // Focused intense feline gaze toward the yellow ceramic mug
    this.addBoneEuler('neck2', -0.1 + this.pushBlend * 0.05, -0.18, 0.03);
    this.addBoneEuler('head', 0.14 + Math.sin(this.time * 0.9) * 0.02, -0.12, -0.03);

    this.addBoneEuler('ear.L_01', 0, earFlick, 0.05);
    this.addBoneEuler('ear.R_01', 0, -earFlick * 0.6, -0.05);

    // Front right white paw extended along the tabletop toward the yellow mug
    this.addBoneEuler('frontUpr.R', -0.92 - this.pushBlend * 0.26, 0.04, -0.04);
    this.addBoneEuler('frontLwr.R', 0.58 + this.pushBlend * 0.14, 0, 0);
    this.addBoneEuler('frontHorselink.R', 0.28, 0, 0);

    // Front left paw tucked on foreground walnut surface
    this.addBoneEuler('frontUpr.L', -0.68, -0.08, 0.08);
    this.addBoneEuler('frontLwr.L', 0.85, 0, 0);

    this.addBoneEuler('tail1', 0.12, tailWave, 0);
    this.addBoneEuler('tail2', 0.06, tailWave * 1.2, 0);
    this.addBoneEuler('tail3', 0, tailWave * 1.4, 0);
  }
}
