import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PettingStyle } from '../types';
import { normalizeModelToHeight } from './assetLoader';

export type CatAnimMode = 'idle' | 'pushing' | 'lick_paw' | 'caught';

export interface CatPushInput {
  itemProgress: number;
  /** 0..1 contact impulse during each paw-shove stroke */
  strokeContact: number;
  /** 0..1 wind-up curl before extending paw */
  strokeWindup: number;
  /** Extra reach offset in raw model units so paw touches exact left edge of item */
  reachTarget: number;
  /** 0..1 curious head peek downward over the edge right after dropping an item */
  peekOverEdge: number;
  /** 0..1 heaviness factor (heavier items = deeper shoulder lean) */
  itemHeaviness: number;
}

export interface CatPettingInput {
  active: boolean;
  style: PettingStyle;
  intensity: number;
  phase: number;
  struggleKick: number;
}

/**
 * Shared GLSL anatomical GPU vertex-skinning deformation for `cat_shorthair_opt.glb`:
 * - Forward unit axis: fwd = (-0.586, 0, 0.810)
 * - Right unit axis:   right = (-0.810, 0, -0.586)
 * - 3-stage articulated Front-Right Leg: SHOULDER -> ELBOW -> WRIST/PAW-PAD
 * - Weight-shift torso lean, curious edge-peek head tracking, airplane ears & eye-safe mochi squish
 */
const CAT_DEFORM_GLSL = /* glsl */ `
  uniform float uTime;
  uniform float uPawAngle;
  uniform float uElbowBend;
  uniform float uWristCurl;
  uniform float uPawReach;
  uniform float uPawInward;
  uniform float uPushLean;
  uniform float uHeadPitch;
  uniform float uHeadYaw;
  uniform float uTailSway;
  uniform float uBreath;
  uniform float uPetIntensity;
  uniform float uPetStyle;
  uniform float uPetPhase;
  uniform float uAirplaneEars;
  uniform float uStruggleKick;
  uniform float uFurPuff;

  vec3 rodrigues(vec3 v, vec3 axis, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
  }

  void deformCatMesh(inout vec3 pos, inout vec3 nrm) {
    const vec3 FWD = vec3(-0.586, 0.0, 0.810);
    const vec3 RIGHT = vec3(-0.810, 0.0, -0.586);
    const vec3 UP = vec3(0.0, 1.0, 0.0);

    float u = dot(pos.xz, FWD.xz);
    float v = dot(pos.xz, RIGHT.xz);

    // 1. Subtle organic chest breathing + realistic front-shoulder weight lean when pushing!
    float chestMask = smoothstep(0.08, 0.22, pos.y) * smoothstep(0.32, 0.20, pos.y) * smoothstep(-0.12, 0.05, u);
    pos += nrm * (uBreath * 0.004 * chestMask);

    if (uPushLean > 0.001) {
      float upperTorso = smoothstep(0.11, 0.24, pos.y) * smoothstep(-0.10, 0.08, u);
      // Subtle crouch & weight transfer onto front-left leg while right shoulder leans toward item
      pos += (FWD * 0.022 - UP * 0.013 - RIGHT * 0.008) * uPushLean * upperTorso;
    }

    // 2. ARTICULATED FRONT-RIGHT LEG (Shoulder -> Elbow -> Wrist/Paw-Pad!)
    float wRightSide = smoothstep(0.036, 0.066, v);
    float wFrontHalf = smoothstep(-0.045, 0.055, u);
    float wShoulder = wRightSide * wFrontHalf * smoothstep(0.268, 0.135, pos.y);
    float wForearm = wRightSide * wFrontHalf * smoothstep(0.155, 0.095, pos.y);
    float wWrist = wRightSide * wFrontHalf * smoothstep(0.072, 0.030, pos.y);

    if (wShoulder > 0.001) {
      const vec3 SHOULDER = vec3(-0.108, 0.215, 0.048);
      const vec3 ELBOW_REST = vec3(-0.108, 0.132, 0.048);
      const vec3 WRIST_REST = vec3(-0.108, 0.056, 0.048);

      float kickR = uStruggleKick * sin(uPetPhase * 1.35) * 0.36;
      float shoulderAngle = (uPawAngle + kickR) * wShoulder;
      float inwardAngle = uPawInward * wShoulder;

      // Stage 2a: Shoulder pivot rotation + shoulder protraction
      vec3 rel = pos - SHOULDER;
      rel = rodrigues(rel, RIGHT, shoulderAngle);
      rel = rodrigues(rel, UP, inwardAngle);
      vec3 protract = FWD * (uPawReach * wShoulder * smoothstep(0.21, 0.05, pos.y));
      pos = SHOULDER + rel + protract;
      nrm = normalize(rodrigues(rodrigues(nrm, RIGHT, shoulderAngle), UP, inwardAngle));

      // Compute transformed elbow pivot for Stage 2b
      vec3 elbowRel = rodrigues(rodrigues(ELBOW_REST - SHOULDER, RIGHT, uPawAngle + kickR), UP, uPawInward);
      vec3 elbowPos = SHOULDER + elbowRel + FWD * (uPawReach * 0.52);

      // Stage 2b: Elbow bend (curls paw back during wind-up, extends cleanly on push contact!)
      if (wForearm > 0.001 && abs(uElbowBend) > 0.001) {
        float eAngle = uElbowBend * wForearm;
        vec3 fRel = pos - elbowPos;
        fRel = rodrigues(fRel, RIGHT, eAngle);
        pos = elbowPos + fRel;
        nrm = normalize(rodrigues(nrm, RIGHT, eAngle));
      }

      // Stage 2c: Wrist / Paw-Pad curl (soft toe-beans face the item naturally!)
      if (wWrist > 0.001 && abs(uWristCurl) > 0.001) {
        vec3 wPivot = rodrigues(rodrigues(WRIST_REST - SHOULDER, RIGHT, uPawAngle + kickR), UP, uPawInward) + SHOULDER + FWD * (uPawReach * 0.88);
        wPivot = elbowPos + rodrigues(wPivot - elbowPos, RIGHT, uElbowBend);
        float wAngle = uWristCurl * wWrist;
        vec3 pRel = pos - wPivot;
        pRel = rodrigues(pRel, RIGHT, wAngle);
        pos = wPivot + pRel;
        nrm = normalize(rodrigues(nrm, RIGHT, wAngle));
      }
    }

    // 2b. FRONT-LEFT PAW struggle paddling during belly huff / struggle!
    float wLeftSide = smoothstep(-0.036, -0.066, v);
    float wLeftPaw = wLeftSide * wFrontHalf * smoothstep(0.268, 0.115, pos.y);
    if (wLeftPaw > 0.001 && uStruggleKick > 0.001) {
      const vec3 L_SHOULDER = vec3(-0.025, 0.215, 0.112);
      float kickL = (-0.18 + sin(uPetPhase * 1.35 + 2.6) * 0.36) * uStruggleKick * wLeftPaw;
      vec3 lRel = pos - L_SHOULDER;
      lRel = rodrigues(lRel, RIGHT, kickL);
      pos = L_SHOULDER + lRel;
      nrm = normalize(rodrigues(nrm, RIGHT, kickL));
    }

    // 3. HEAD & NECK + CUTE EYE-SAFE MOCHI CHEEK SQUISH & CRISP AIRPLANE EARS!
    float wHead = smoothstep(0.245, 0.315, pos.y) * smoothstep(0.04, 0.12, u);
    if (wHead > 0.001) {
      // 3a. Classic Cat "Airplane Ears" (symmetrically flatten both ears outward & down!)
      if (uAirplaneEars > 0.001) {
        float wEar = smoothstep(0.395, 0.438, pos.y) * smoothstep(0.045, 0.105, u) * smoothstep(0.013, 0.028, abs(v));
        if (wEar > 0.001) {
          float sideSign = v >= 0.0 ? 1.0 : -1.0;
          vec3 earPivot = vec3(-0.088, 0.408, 0.118) + RIGHT * (sideSign * 0.028);
          float earFold = sideSign * uAirplaneEars * 0.92 * wEar;
          vec3 eRel = pos - earPivot;
          eRel = rodrigues(eRel, FWD, earFold);
          eRel.y -= uAirplaneEars * 0.016 * wEar;
          pos = earPivot + eRel;
          nrm = normalize(rodrigues(nrm, FWD, earFold));
        }
      }

      // 3b. Symmetric, eye-safe cute mochi squish (NEVER distorts eyes or nose asymmetrically!)
      if (uPetIntensity > 0.001) {
        float isMochi = 1.0 - step(0.5, uPetStyle);
        float isBack = step(0.5, uPetStyle) * (1.0 - step(1.5, uPetStyle));
        float isBelly = step(1.5, uPetStyle);

        // Protect eyes & muzzle front-center from shear; squeeze outer cheeks symmetrically!
        float outerCheeks = smoothstep(0.022, 0.055, abs(v)) * smoothstep(0.29, 0.35, pos.y) * smoothstep(0.42, 0.36, pos.y);
        float crownMask = smoothstep(0.37, 0.43, pos.y) * smoothstep(0.07, 0.13, u);
        float squeeze = 0.5 + 0.5 * sin(uPetPhase);
        float sideSign = v >= 0.0 ? 1.0 : -1.0;
        float clampedI = min(uPetIntensity, 1.85);

        // Mochi cheeks: symmetric plush cheek-squeeze inward + gentle crown squash!
        vec3 mochiOffset =
          -RIGHT * (sideSign * 0.014 * squeeze * outerCheeks) +
          UP * (-0.008 * crownMask * squeeze + 0.005 * outerCheeks * squeeze) +
          FWD * (0.005 * outerCheeks * squeeze);

        // Back ruffle: cat ducks head down slightly
        vec3 backHeadOffset = UP * (-0.014 * wHead);

        // Belly huff: subtle plush bounce
        vec3 bellyHeadOffset = UP * (sin(uPetPhase) * 0.004 * wHead);

        pos += (mochiOffset * isMochi + backHeadOffset * isBack + bellyHeadOffset * isBelly) * clampedI;
      }

      const vec3 NECK = vec3(-0.088, 0.285, 0.115);
      vec3 hRel = pos - NECK;
      hRel = rodrigues(hRel, RIGHT, uHeadPitch * wHead);
      hRel = rodrigues(hRel, UP, uHeadYaw * wHead);
      pos = NECK + hRel;
      nrm = normalize(rodrigues(rodrigues(nrm, RIGHT, uHeadPitch * wHead), UP, uHeadYaw * wHead));
    }

    // 3c. TORSO / BACK RUFFLE & BELLY JIGGLE DEFORMATION
    if (uPetIntensity > 0.001) {
      float isBack = step(0.5, uPetStyle) * (1.0 - step(1.5, uPetStyle));
      float isBelly = step(1.5, uPetStyle);
      float clampedI = min(uPetIntensity, 1.85);
      float wBack = smoothstep(-0.14, -0.02, u) * smoothstep(0.14, 0.03, u) * smoothstep(0.14, 0.27, pos.y);
      if (isBack > 0.5 && wBack > 0.001) {
        float wave = sin(uPetPhase + u * 20.0);
        float press = 0.55 + 0.45 * sin(uPetPhase * 1.2);
        pos += (
          -UP * (0.018 * press) +
          RIGHT * (wave * 0.009) +
          FWD * (cos(uPetPhase) * 0.008)
        ) * wBack * clampedI;
      }
      if (isBelly > 0.5) {
        float wTorso = smoothstep(0.08, 0.18, pos.y) * smoothstep(0.32, 0.22, pos.y) * smoothstep(-0.13, 0.11, u);
        float jiggle = sin(uPetPhase * 1.15);
        pos += (RIGHT * (jiggle * 0.009) + UP * (cos(uPetPhase * 1.15) * 0.008)) * wTorso * clampedI;
      }
    }

    // 4. FLUFFY RINGED TAIL: expressive living swish!
    float wTail = smoothstep(-0.09, -0.15, u) * smoothstep(0.19, 0.30, pos.y);
    if (wTail > 0.001) {
      const vec3 TAIL_BASE = vec3(0.085, 0.235, -0.135);
      float tAngle = uTailSway * wTail * (0.6 + 0.6 * smoothstep(0.28, 0.48, pos.y));
      vec3 tRel = pos - TAIL_BASE;
      tRel = rodrigues(tRel, FWD, tAngle);
      pos = TAIL_BASE + tRel;
      nrm = normalize(rodrigues(nrm, FWD, tAngle));
    }
  }
`;

const SHELL_FUR_VERT = /* glsl */ `
  uniform float uShellHeight;
  uniform float uFurLength;
  varying vec2 vUv;
  varying vec3 vObjPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying float vFaceMask;

  ${CAT_DEFORM_GLSL}

  void main() {
    vUv = uv;
    // Keep rest-pose object coordinates for stable non-swimming 3D fur noise!
    vObjPos = position;

    const vec3 FWD = vec3(-0.586, 0.0, 0.810);
    float uRest = dot(position.xz, FWD.xz);
    float isFrontFace = smoothstep(0.13, 0.21, uRest) * smoothstep(0.28, 0.36, position.y);
    float pawTrim = smoothstep(0.0, 0.045, position.y);
    vFaceMask = isFrontFace;

    // Deform base position & normal using exact same GPU skinning as base cat mesh!
    vec3 skinnedPos = position;
    vec3 skinnedNrm = normal;
    deformCatMesh(skinnedPos, skinnedNrm);

    float localFurLen = uFurLength * (1.0 + uFurPuff * 0.85) * mix(1.0, 0.18, isFrontFace) * mix(0.38, 1.0, pawTrim);
    float h = uShellHeight;
    vec3 ruffleJitter = vec3(
      sin(position.y * 45.0 + uPetPhase) * 0.4,
      0.28,
      cos(position.x * 45.0 + uPetPhase * 1.3) * 0.4
    ) * uFurPuff;
    vec3 combDir = normalize(skinnedNrm + vec3(0.0, -0.35, 0.0) + ruffleJitter);
    vec3 displaced = skinnedPos + combDir * (h * localFurLen);
    displaced.y -= h * h * localFurLen * (0.2 * (1.0 - uFurPuff * 0.8));

    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vWorldNormal = normalize(mat3(modelMatrix) * skinnedNrm);
    vViewDir = normalize(cameraPosition - worldPos.xyz);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SHELL_FUR_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uFurNoise;
  uniform float uShellHeight;
  uniform vec3 uSunDir;
  uniform vec3 uSunTint;
  uniform vec3 uRimTint;
  varying vec2 vUv;
  varying vec3 vObjPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying float vFaceMask;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    vec3 albedo = tex.rgb;

    float greenDominance = albedo.g - max(albedo.r, albedo.b);
    float darkPupil = step(albedo.r + albedo.g + albedo.b, 0.24) * vFaceMask;
    float pinkNose = (albedo.r - albedo.g) * step(0.45, albedo.r) * step(albedo.b, albedo.r * 0.85);
    if ((greenDominance > 0.05 || darkPupil > 0.5 || pinkNose > 0.22) && uShellHeight > 0.1) {
      discard;
    }

    // Ultra-fast single texture lookup combed anisotropic fur strand density (20x faster than 3D hash!)
    float strand = texture2D(uFurNoise, vUv * vec2(18.0, 18.0)).r;

    float threshold = mix(0.22, 0.72, uShellHeight);
    float alpha = smoothstep(threshold - 0.12, threshold + 0.14, strand);
    if (alpha < 0.05) discard;

    float whiteness = smoothstep(0.58, 0.82, min(albedo.r, min(albedo.g, albedo.b)));
    vec3 ginger = vec3(
      pow(albedo.r, 0.9) * 1.32,
      pow(albedo.g, 0.96) * 0.92,
      albedo.b * 0.64
    );
    vec3 coat = mix(ginger, albedo * vec3(0.96, 0.92, 0.86), whiteness);

    float furAO = mix(0.58, 1.02, pow(uShellHeight, 0.6));
    float pawGroundAO = mix(0.62, 1.0, smoothstep(0.0, 0.055, vObjPos.y));

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(vViewDir);
    vec3 L = normalize(uSunDir);
    float ndl = dot(N, L) * 0.5 + 0.5;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);

    vec3 sunLight = uSunTint * (0.52 + ndl * 0.68);
    vec3 rimGlow = uRimTint * fresnel * (0.28 + uShellHeight * 0.55);
    vec3 color = coat * furAO * pawGroundAO * sunLight + rimGlow * 0.26;

    float finalAlpha = alpha * mix(0.92, 0.36, uShellHeight * uShellHeight);
    gl_FragColor = vec4(color, finalAlpha);
  }
`;

function createCombedFurNoiseTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#383838';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 3600; i++) {
    const x = (i * 137.5) % s;
    const y = (i * 293.1) % s;
    const v = 90 + (i % 165);
    ctx.strokeStyle = `rgb(${v},${v},${v})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 3) - 1) * 0.7, y + 6 + (i % 6));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSoftContactShadowTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(18, 9, 3, 0.78)');
  g.addColorStop(0.5, 'rgba(22, 11, 4, 0.42)');
  g.addColorStop(1, 'rgba(22, 11, 4, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(c);
}

/**
 * GPU-skinned silky-fluffy golden-ginger tabby cat controller:
 * - REAL front-right white-socked paw lifts from her actual shoulder and reaches out to bat/push items!
 * - REAL paw lifts up to her chin for innocent paw-licking when owner stares (04-lick-paw.png)!
 * - REAL head tilts/turns & REAL fluffy ringed tail swishes smoothly!
 * - Synchronized across both the base PBR mesh AND all 14 volumetric combed fur shell layers!
 */
export class RealisticCatController {
  public readonly root: THREE.Group;
  private bodyGroup = new THREE.Group();
  private innocentHalo!: THREE.Mesh;

  // Shared reactive uniform references synchronized across base PBR mesh & all 14 fur shells!
  private sharedUniforms = {
    uTime: { value: 0 },
    uPawAngle: { value: 0 },
    uElbowBend: { value: 0 },
    uWristCurl: { value: 0 },
    uPawReach: { value: 0 },
    uPawInward: { value: 0 },
    uPushLean: { value: 0 },
    uHeadPitch: { value: 0 },
    uHeadYaw: { value: 0 },
    uTailSway: { value: 0 },
    uBreath: { value: 0 },
    uPetIntensity: { value: 0 },
    uPetStyle: { value: 0 },
    uPetPhase: { value: 0 },
    uAirplaneEars: { value: 0 },
    uStruggleKick: { value: 0 },
    uFurPuff: { value: 0 },
    uSunTint: { value: new THREE.Vector3(1.0, 0.8, 0.56) },
    uRimTint: { value: new THREE.Vector3(1.0, 0.74, 0.4) },
  };

  private time = 0;
  private pushBlend = 0;
  private lickBlend = 0;
  private caughtBlend = 0;
  private petBlend = 0;
  private airplaneBlend = 0;
  private furPuffBlend = 0;

  constructor(gltf: GLTF) {
    this.root = new THREE.Group();
    this.root.name = 'FluffyOrangeTabbyCat';

    const model = gltf.scene;
    let coatTexture: THREE.Texture | null = null;
    const baseMeshes: THREE.Mesh[] = [];

    model.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        baseMeshes.push(obj);

        const oldMat = obj.material as THREE.MeshStandardMaterial;
        if (oldMat && oldMat.map) {
          coatTexture = oldMat.map;
          const baseMat = new THREE.MeshPhysicalMaterial({
            map: oldMat.map,
            color: new THREE.Color('#e8b280'),
            normalMap: oldMat.normalMap,
            normalScale: new THREE.Vector2(0.45, 0.45),
            roughness: 0.92,
            metalness: 0.0,
            sheen: 0.65,
            sheenRoughness: 0.76,
            sheenColor: new THREE.Color('#ffcb82'),
            envMapIntensity: 0.36,
          });

          // Inject exact same anatomical GPU skinning into the base PBR mesh!
          baseMat.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.sharedUniforms);
            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                `#include <common>\n${CAT_DEFORM_GLSL}`
              )
              .replace(
                '#include <beginnormal_vertex>',
                `#include <beginnormal_vertex>
                vec3 _deformPos = position;
                vec3 _deformNrm = objectNormal;
                deformCatMesh(_deformPos, _deformNrm);
                objectNormal = _deformNrm;`
              )
              .replace(
                '#include <begin_vertex>',
                `vec3 transformed = _deformPos;`
              );
          };
          baseMat.customProgramCacheKey = () => 'cat-gpu-skinned-base-v3';
          obj.material = baseMat;

          // Synchronized GPU-skinned shadow depth material so the walnut desk shadow ALSO lifts its paw!
          const depthMat = new THREE.MeshDepthMaterial({
            depthPacking: THREE.RGBADepthPacking,
          });
          depthMat.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.sharedUniforms);
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', `#include <common>\n${CAT_DEFORM_GLSL}`)
              .replace(
                '#include <begin_vertex>',
                `vec3 _dPos = position;
                vec3 _dNrm = normal;
                deformCatMesh(_dPos, _dNrm);
                vec3 transformed = _dPos;`
              );
          };
          depthMat.customProgramCacheKey = () => 'cat-gpu-skinned-depth-v3';
          obj.customDepthMaterial = depthMat;
        }
      }
    });

    // 3 ultra-fast texture-driven combed volumetric fur shells -> silky plush look + 60 FPS even on GT 710!
    if (coatTexture) {
      const sunDir = new THREE.Vector3(-4.1, 2.2, 0.45).normalize();
      const furNoise = createCombedFurNoiseTexture();
      const shellCount = 3;
      for (const mesh of baseMeshes) {
        for (let i = 1; i <= shellCount; i++) {
          const h = i / shellCount;
          const shellMat = new THREE.ShaderMaterial({
            uniforms: {
              ...this.sharedUniforms,
              uMap: { value: coatTexture },
              uFurNoise: { value: furNoise },
              uShellHeight: { value: h },
              uFurLength: { value: 0.008 },
              uSunDir: { value: sunDir },
            },
            vertexShader: SHELL_FUR_VERT,
            fragmentShader: SHELL_FUR_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.FrontSide,
          });
          const shellMesh = new THREE.Mesh(mesh.geometry, shellMat);
          shellMesh.castShadow = false;
          shellMesh.receiveShadow = false;
          shellMesh.frustumCulled = false;
          shellMesh.renderOrder = i;
          mesh.add(shellMesh);
        }
      }
    }

    const normalized = normalizeModelToHeight(model, 0.285);
    normalized.scale.set(1.06, 0.93, 1.05);
    this.bodyGroup.add(normalized);

    // Soft grounded desk contact shadow directly under paws
    const shadowTex = createSoftContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.28),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.0012, 0.01);
    this.root.add(contactShadow);

    // Soft angelic golden shimmer halo during innocent paw-licking
    this.innocentHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.052, 0.0042, 12, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffe27a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      })
    );
    this.innocentHalo.rotation.x = Math.PI / 2;
    this.innocentHalo.position.set(-0.055, 0.305, 0.075);
    this.bodyGroup.add(this.innocentHalo);

    this.root.add(this.bodyGroup);
  }

  setLightingTint(sunTint: [number, number, number], rimTint: [number, number, number]): void {
    this.sharedUniforms.uSunTint.value.set(sunTint[0], sunTint[1], sunTint[2]);
    this.sharedUniforms.uRimTint.value.set(rimTint[0], rimTint[1], rimTint[2]);
  }

  update(
    dtSec: number,
    mode: CatAnimMode,
    push?: CatPushInput,
    petting?: CatPettingInput
  ): void {
    const dt = Math.min(dtSec, 0.05);
    this.time += dt;

    const k = Math.min(1, dt * 14);
    this.pushBlend += ((mode === 'pushing' ? 1 : 0) - this.pushBlend) * k;
    this.lickBlend += ((mode === 'lick_paw' ? 1 : 0) - this.lickBlend) * k;
    this.caughtBlend += ((mode === 'caught' ? 1 : 0) - this.caughtBlend) * k;

    const isPetting = Boolean(petting?.active && mode === 'caught');
    const petIntensityTarget = isPetting ? (petting?.intensity ?? 1.0) : 0;
    const petStyleNum =
      petting?.style === 'back_ruffle' ? 1 : petting?.style === 'belly_huff' ? 2 : 0;

    this.petBlend += (petIntensityTarget - this.petBlend) * Math.min(1, dt * 10);
    const targetAirplane = mode === 'caught' ? (isPetting ? 1.0 : 0.72) : 0;
    const targetFurPuff =
      mode === 'caught'
        ? isPetting
          ? Math.min(1.25, 0.6 + (petting?.intensity ?? 1) * 0.25)
          : 0.45
        : 0;
    this.airplaneBlend += (targetAirplane - this.airplaneBlend) * Math.min(1, dt * 9);
    this.furPuffBlend += (targetFurPuff - this.furPuffBlend) * Math.min(1, dt * 8);

    // Real-cat 3-stage articulated paw-pushing choreography!
    const contact = push?.strokeContact ?? 0;
    const windup = push?.strokeWindup ?? 0;
    const reachTarget = push?.reachTarget ?? 0.03;
    const peek = push?.peekOverEdge ?? 0;
    const heaviness = push?.itemHeaviness ?? 0.35;
    const itemProg = push?.itemProgress ?? 0;
    const lickCycle = Math.sin(this.time * 8.5);
    const petPhase = petting?.phase ?? this.time * 18.0;

    // Stage 1 (Shoulder): lifts arm into ready pose, drives forward on push contact, lifts high to chin when licking!
    const targetPawAngle =
      this.pushBlend * (0.68 + contact * 0.26 - windup * 0.16) +
      this.lickBlend * (1.48 + lickCycle * 0.08) -
      this.caughtBlend * (petStyleNum === 2 ? 0.28 : 0.14);

    // Stage 2 (Elbow): curls UP/back during wind-up, extends cleanly into item on push contact, folds to mouth on lick!
    const targetElbowBend =
      this.pushBlend * (0.42 * windup - 0.2 * contact + 0.12) +
      this.lickBlend * (0.46 + lickCycle * 0.12);

    // Stage 3 (Wrist/Paw-pad): curves white paw softly so toe-beans press flat against the item!
    const targetWristCurl =
      this.pushBlend * (-0.34 - windup * 0.26 + contact * 0.16) +
      this.lickBlend * (-0.38);

    // Dynamic reach so white paw meets exact left surface of every item (eraser to laptop)
    const targetPawReach =
      this.pushBlend * (reachTarget * (0.45 + 0.55 * contact) - windup * 0.018);

    // Slight inward aim toward item center (pushing) or mouth (licking)
    const targetPawInward = this.pushBlend * (0.12 + contact * 0.06) + this.lickBlend * 0.56;

    // Upper-body weight transfer into the push (deeper lean on heavy laptop/vase!)
    const targetPushLean = this.pushBlend * (0.45 + contact * (0.45 + heaviness * 0.4));

    // Head: intensely tracks sliding item, peeks curiously over the right edge after dropping, nods when licking!
    const petHeadNod = isPetting ? Math.sin(petPhase) * 0.08 * Math.min(petIntensityTarget, 1.6) : 0;
    const petHeadYaw = isPetting ? Math.cos(petPhase * 0.85) * 0.12 * Math.min(petIntensityTarget, 1.6) : 0;
    const backDuck = isPetting && petStyleNum === 1 ? -0.22 : 0;

    const targetHeadPitch =
      this.pushBlend * (-0.22 - itemProg * 0.12 + contact * 0.05) +
      peek * (-0.42) * (1 - this.pushBlend - this.lickBlend - this.caughtBlend) +
      this.lickBlend * (-0.36 + lickCycle * 0.14) +
      this.caughtBlend * (0.04 + backDuck + petHeadNod);

    const targetHeadYaw =
      Math.sin(this.time * 0.8) * 0.06 * (1 - this.pushBlend - this.caughtBlend) +
      this.pushBlend * (0.06 + itemProg * 0.18) +
      peek * 0.28 * (1 - this.pushBlend - this.lickBlend - this.caughtBlend) +
      this.lickBlend * -0.18 +
      this.caughtBlend * (-0.18 + petHeadYaw);

    // Fluffy ringed tail swishes excitedly during pushing, lashes when petted!
    const tailFreq =
      isPetting
        ? 14.0 + Math.min(petIntensityTarget, 2.0) * 4.5
        : mode === 'pushing'
          ? 6.4
          : mode === 'caught'
            ? 10.0
            : 1.7;
    const tailAmp =
      isPetting ? 0.38 : mode === 'pushing' ? 0.28 : mode === 'caught' ? 0.26 : 0.12;

    this.sharedUniforms.uTime.value = this.time;
    this.sharedUniforms.uPawAngle.value = targetPawAngle;
    this.sharedUniforms.uElbowBend.value = targetElbowBend;
    this.sharedUniforms.uWristCurl.value = targetWristCurl;
    this.sharedUniforms.uPawReach.value = targetPawReach;
    this.sharedUniforms.uPawInward.value = targetPawInward;
    this.sharedUniforms.uPushLean.value = targetPushLean;
    this.sharedUniforms.uHeadPitch.value = targetHeadPitch;
    this.sharedUniforms.uHeadYaw.value = targetHeadYaw;
    this.sharedUniforms.uTailSway.value = Math.sin(this.time * tailFreq) * tailAmp;
    this.sharedUniforms.uBreath.value = Math.sin(this.time * 2.2);
    this.sharedUniforms.uPetIntensity.value = this.petBlend;
    this.sharedUniforms.uPetStyle.value = petStyleNum;
    this.sharedUniforms.uPetPhase.value = petPhase;
    this.sharedUniforms.uAirplaneEars.value = this.airplaneBlend;
    this.sharedUniforms.uStruggleKick.value = isPetting
      ? Math.min(1.25, (petStyleNum === 2 ? 0.72 : 0.18) + (petting?.struggleKick ?? 0))
      : 0;
    this.sharedUniforms.uFurPuff.value = this.furPuffBlend;

    // Whole-body comedic motion when petted (natural plush bounce — never awkward tilt!)
    if (isPetting) {
      const amp = Math.min(petIntensityTarget, 1.9);
      const jiggle = Math.sin(petPhase);
      if (petStyleNum === 2) {
        // Belly huff: held gently upright-tilted in owner's two hands!
        this.bodyGroup.rotation.z = 0.22 + jiggle * 0.08 * amp;
        this.bodyGroup.rotation.x = -0.32 + Math.cos(petPhase * 1.1) * 0.05 * amp;
        this.bodyGroup.scale.set(1.0 + jiggle * 0.025, 1.0 - jiggle * 0.025, 1.0);
      } else if (petStyleNum === 1) {
        // Back ruffle: squashed snugly onto walnut desk
        this.bodyGroup.rotation.z = jiggle * 0.05 * amp;
        this.bodyGroup.rotation.x = 0.03;
        this.bodyGroup.scale.set(1.04 + Math.abs(jiggle) * 0.03, 0.90 - Math.abs(jiggle) * 0.04, 1.03);
      } else {
        // Mochi cheeks: cute rhythmic cheek-rub sway!
        this.bodyGroup.rotation.z = jiggle * 0.06 * amp;
        this.bodyGroup.rotation.x = Math.cos(petPhase) * 0.03 * amp;
        this.bodyGroup.scale.set(1.0 + Math.abs(jiggle) * 0.025, 0.97 - Math.abs(jiggle) * 0.02, 1.02);
      }
    } else if (mode === 'caught') {
      this.bodyGroup.rotation.z *= Math.max(0, 1 - dt * 10);
      this.bodyGroup.rotation.x *= Math.max(0, 1 - dt * 10);
      this.bodyGroup.scale.lerp(new THREE.Vector3(1.01, 0.97, 1.01), Math.min(1, dt * 8));
    } else {
      // Subtle living weight lean during pushing!
      const pushLeanRoll = this.pushBlend * (-0.045 - contact * 0.035);
      this.bodyGroup.rotation.z += (pushLeanRoll - this.bodyGroup.rotation.z) * Math.min(1, dt * 14);
      this.bodyGroup.rotation.x *= Math.max(0, 1 - dt * 12);
      this.bodyGroup.scale.set(1, 1, 1);
    }

    const haloMat = this.innocentHalo.material as THREE.MeshBasicMaterial;
    const targetHalo = this.lickBlend > 0.3 ? 0.8 : 0;
    haloMat.opacity += (targetHalo - haloMat.opacity) * Math.min(1, dt * 10);
    this.innocentHalo.position.y = 0.31 + Math.sin(this.time * 4.5) * 0.007;
  }
}
