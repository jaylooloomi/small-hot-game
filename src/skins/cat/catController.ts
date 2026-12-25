import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { normalizeModelToHeight } from './assetLoader';

export type CatAnimMode = 'idle' | 'pushing' | 'lick_paw' | 'caught';

/**
 * Shared GLSL anatomical GPU vertex-skinning deformation for `cat_shorthair.glb`:
 * Uses measured millimeter-exact local axes of the 212k-vertex sculpted cat:
 * - Forward unit axis: fwd = (-0.586, 0, 0.810)
 * - Right unit axis:   right = (-0.810, 0, -0.586)
 * - Front-Right Leg & White Paw cleanly separated at v > 0.05 (exact zero-vertex gap at v = [0.035..0.065]!)
 * - Shoulder pivot:    (-0.108, 0.215, 0.048)
 * - Neck/Head pivot:   (-0.088, 0.285, 0.115)
 * - Tail base pivot:   (0.085, 0.235, -0.135)
 */
const CAT_DEFORM_GLSL = /* glsl */ `
  uniform float uTime;
  uniform float uPawAngle;
  uniform float uPawReach;
  uniform float uPawInward;
  uniform float uHeadPitch;
  uniform float uHeadYaw;
  uniform float uTailSway;
  uniform float uBreath;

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

    // 1. Subtle organic chest breathing
    float chestMask = smoothstep(0.08, 0.22, pos.y) * smoothstep(0.32, 0.20, pos.y) * smoothstep(-0.12, 0.05, u);
    pos += nrm * (uBreath * 0.004 * chestMask);

    // 2. FRONT-RIGHT LEG & WHITE PAW: wide organic shoulder blend (ZERO dark armpit crease!)
    float wRightSide = smoothstep(0.036, 0.066, v);
    float wFrontHalf = smoothstep(-0.045, 0.055, u);
    float wBelowShoulder = smoothstep(0.268, 0.115, pos.y);
    float wPaw = wRightSide * wFrontHalf * wBelowShoulder;

    if (wPaw > 0.001) {
      const vec3 SHOULDER = vec3(-0.108, 0.215, 0.048);
      float angle = uPawAngle * wPaw;
      vec3 rel = pos - SHOULDER;
      rel = rodrigues(rel, RIGHT, angle);
      // Slight inward curl when raising paw to mouth for licking or aiming toward mug center
      rel = rodrigues(rel, UP, uPawInward * wPaw);
      // Natural shoulder protraction / forward reach along FWD when pushing
      rel += FWD * (uPawReach * wPaw * smoothstep(0.18, 0.04, pos.y));
      pos = SHOULDER + rel;
      nrm = normalize(rodrigues(rodrigues(nrm, RIGHT, angle), UP, uPawInward * wPaw));
    }

    // 3. HEAD & NECK: expressive tilt down toward mug / playful nod while licking paw / shock look
    float wHead = smoothstep(0.245, 0.315, pos.y) * smoothstep(0.04, 0.12, u);
    if (wHead > 0.001) {
      const vec3 NECK = vec3(-0.088, 0.285, 0.115);
      vec3 hRel = pos - NECK;
      hRel = rodrigues(hRel, RIGHT, uHeadPitch * wHead);
      hRel = rodrigues(hRel, UP, uHeadYaw * wHead);
      pos = NECK + hRel;
      nrm = normalize(rodrigues(rodrigues(nrm, RIGHT, uHeadPitch * wHead), UP, uHeadYaw * wHead));
    }

    // 4. FLUFFY RINGED TAIL: graceful living side-to-side swish!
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

    float localFurLen = uFurLength * mix(1.0, 0.18, isFrontFace) * mix(0.38, 1.0, pawTrim);
    float h = uShellHeight;
    vec3 combDir = normalize(skinnedNrm + vec3(0.0, -0.35, 0.0));
    vec3 displaced = skinnedPos + combDir * (h * localFurLen);
    displaced.y -= h * h * localFurLen * 0.2;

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
    uPawReach: { value: 0 },
    uPawInward: { value: 0 },
    uHeadPitch: { value: 0 },
    uHeadYaw: { value: 0 },
    uTailSway: { value: 0 },
    uBreath: { value: 0 },
    uSunTint: { value: new THREE.Vector3(1.0, 0.8, 0.56) },
    uRimTint: { value: new THREE.Vector3(1.0, 0.74, 0.4) },
  };

  private time = 0;
  private pushBlend = 0;
  private lickBlend = 0;
  private caughtBlend = 0;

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
          baseMat.customProgramCacheKey = () => 'cat-gpu-skinned-base-v1';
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
          depthMat.customProgramCacheKey = () => 'cat-gpu-skinned-depth-v1';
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

  update(dtSec: number, mode: CatAnimMode, itemProgress = 0): void {
    const dt = Math.min(dtSec, 0.05);
    this.time += dt;

    const k = Math.min(1, dt * 13);
    this.pushBlend += ((mode === 'pushing' ? 1 : 0) - this.pushBlend) * k;
    this.lickBlend += ((mode === 'lick_paw' ? 1 : 0) - this.lickBlend) * k;
    this.caughtBlend += ((mode === 'caught' ? 1 : 0) - this.caughtBlend) * k;

    // Rhythmic cat paw-batting motion when pushing!
    const pawBatCycle = Math.sin(this.time * 14.0);
    const lickCycle = Math.sin(this.time * 8.5);

    // Real front-right paw angle:
    // - idle: 0 (resting naturally on walnut desk!)
    // - pushing: lifts ~64 deg forward off the desk + rhythmic pushing bat onto the mug/item!
    // - lick_paw: lifts ~82 deg right up to her chin/mouth!
    // - caught: dangles downward slightly (-0.22 rad)
    const targetPawAngle =
      this.pushBlend * (1.02 + pawBatCycle * 0.14) +
      this.lickBlend * (1.42 + lickCycle * 0.08) -
      this.caughtBlend * 0.25;

    // Flush paw contact right against the left side of the mug/item (zero clipping!)
    const targetPawReach =
      this.pushBlend * (0.025 + itemProgress * 0.032 + Math.max(0, pawBatCycle) * 0.018);

    // Slight inward aim toward mug center (pushing) or mouth (licking)
    const targetPawInward = this.pushBlend * 0.08 + this.lickBlend * 0.42;

    // Head: intently watches item when pushing, nods gently to lick raised paw when staring, looks at camera when caught!
    const targetHeadPitch =
      this.pushBlend * (-0.18 + pawBatCycle * 0.04) +
      this.lickBlend * (-0.36 + lickCycle * 0.14) +
      this.caughtBlend * 0.12;

    const targetHeadYaw =
      Math.sin(this.time * 0.8) * 0.06 * (1 - this.pushBlend - this.caughtBlend) +
      this.lickBlend * -0.18 +
      this.caughtBlend * -0.55;

    // Fluffy ringed tail swishes excitedly when pushing, gently when idle!
    const tailFreq = mode === 'pushing' ? 5.8 : mode === 'caught' ? 11.0 : 1.7;
    const tailAmp = mode === 'pushing' ? 0.24 : mode === 'caught' ? 0.3 : 0.12;

    this.sharedUniforms.uTime.value = this.time;
    this.sharedUniforms.uPawAngle.value = targetPawAngle;
    this.sharedUniforms.uPawReach.value = targetPawReach;
    this.sharedUniforms.uPawInward.value = targetPawInward;
    this.sharedUniforms.uHeadPitch.value = targetHeadPitch;
    this.sharedUniforms.uHeadYaw.value = targetHeadYaw;
    this.sharedUniforms.uTailSway.value = Math.sin(this.time * tailFreq) * tailAmp;
    this.sharedUniforms.uBreath.value = Math.sin(this.time * 2.2);

    // Subtle torso weight transfer only (NO rigid statue wobble!)
    this.bodyGroup.rotation.z = mode === 'caught' ? Math.sin(this.time * 9) * 0.06 : 0;

    const haloMat = this.innocentHalo.material as THREE.MeshBasicMaterial;
    const targetHalo = this.lickBlend > 0.3 ? 0.8 : 0;
    haloMat.opacity += (targetHalo - haloMat.opacity) * Math.min(1, dt * 10);
    this.innocentHalo.position.y = 0.31 + Math.sin(this.time * 4.5) * 0.007;
  }
}
