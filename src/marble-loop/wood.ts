import * as THREE from 'three';

/**
 * 實心木料材質：年輪由 3D 座標算出，而不是貼圖包覆，
 * 所以溝槽、碟面與側邊的紋理會連續，看起來像從整塊木頭刻出來。
 */
const NOISE = /* glsl */ `
varying vec3 vWood;
float wHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wNoise(vec3 x){
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wHash(i), wHash(i + vec3(1,0,0)), f.x), mix(wHash(i + vec3(0,1,0)), wHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(wHash(i + vec3(0,0,1)), wHash(i + vec3(1,0,1)), f.x), mix(wHash(i + vec3(0,1,1)), wHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
vec2 woodGrain(vec3 p){
  float warp = wNoise(p * vec3(0.35, 0.9, 0.9)) * 0.75 + wNoise(p * vec3(0.8, 2.6, 2.6)) * 0.12;
  float r = length(p.yz * vec2(1.0, 0.8) + vec2(3.1, 1.7)) + warp;
  float ring = fract(r * RING_FREQ);
  ring = smoothstep(0.0, 0.75, ring) * (1.0 - smoothstep(0.86, 1.0, ring));
  float fiber = wNoise(p * vec3(2.2, 46.0, 46.0));
  float pore = smoothstep(0.7, 0.95, wNoise(p * vec3(5.0, 85.0, 85.0)));
  return vec2(clamp(0.1 + ring * RING_MIX + fiber * 0.34 + wNoise(p * vec3(0.4, 1.3, 1.3)) * 0.4, 0.0, 1.0), pore);
}
`;

export interface WoodOptions {
  dark: string;
  light: string;
  rings?: number;
  /** 年輪對比 0–1 */
  contrast?: number;
  roughness?: number;
  clearcoat?: number;
}

export function createWood(o: WoodOptions): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: o.roughness ?? 0.5,
    metalness: 0,
    clearcoat: o.clearcoat ?? 0.22,
    clearcoatRoughness: 0.38,
    side: THREE.DoubleSide,
  });
  const dark = new THREE.Color(o.dark);
  const light = new THREE.Color(o.light);
  const mix = (o.contrast ?? 0.24).toFixed(3);
  const rings = (o.rings ?? 2.6).toFixed(3);
  mat.customProgramCacheKey = () => `wood-${rings}-${mix}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDark = { value: dark };
    shader.uniforms.uLight = { value: light };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aWood;\nvarying vec3 vWood;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWood = aWood;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n#define RING_FREQ ${rings}\n#define RING_MIX ${mix}\nuniform vec3 uDark;\nuniform vec3 uLight;\n${NOISE}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 grain = woodGrain(vWood);
        diffuseColor.rgb *= mix(uLight, uDark, grain.x) * (1.0 - 0.35 * grain.y);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + grain.x * 0.1 + grain.y * 0.2, 0.05, 1.0);'
      );
  };
  return mat;
}

/** 寫入木料座標；grain 為木紋方向，seed 讓每塊料的紋理不同 */
export function stampWood(geo: THREE.BufferGeometry, grain: 'x' | 'y' | 'z' = 'x', seed = 0): THREE.BufferGeometry {
  const p = geo.getAttribute('position');
  const a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    a[i * 3] = (grain === 'x' ? x : grain === 'y' ? y : z) + seed * 7.13;
    a[i * 3 + 1] = (grain === 'y' ? x : y) + ((seed * 2.37) % 3);
    a[i * 3 + 2] = (grain === 'z' ? x : z) + ((seed * 1.71) % 3);
  }
  geo.setAttribute('aWood', new THREE.BufferAttribute(a, 3));
  return geo;
}
