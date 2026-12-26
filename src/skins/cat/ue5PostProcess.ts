import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * High-performance 60 FPS Unreal Engine 5-inspired Filmic Post-Process Shader:
 * - Golden-hour warm highlights + deep cinematic teal shadow split-toning
 * - Subtle optical radial chromatic aberration (35mm cinema lens)
 * - Subtle animated filmic micro-grain
 * - Dynamic cinema lens vignette & danger-state tension grading
 */
const UE5CinemaGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uDanger: { value: 0 },
    uWarn: { value: 0 },
    uVignette: { value: 0.34 },
    uChromatic: { value: 0.0011 },
    uGrain: { value: 0.015 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDanger;
    uniform float uWarn;
    uniform float uVignette;
    uniform float uChromatic;
    uniform float uGrain;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);

      vec2 caOffset = centered * dist * uChromatic * (1.0 + uDanger * 1.4);
      float r = texture2D(tDiffuse, vUv + caOffset).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - caOffset).b;
      vec3 col = vec3(r, g, b);

      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.92, 0.99, 1.03);
      vec3 highlightTint = vec3(1.05, 0.99, 0.91);
      col *= mix(shadowTint, highlightTint, smoothstep(0.08, 0.78, luma));

      col = mix(col, col * col * (3.0 - 2.0 * col), 0.14);

      float vig = smoothstep(0.38, 0.92, dist);
      col *= 1.0 - vig * (uVignette + uDanger * 0.22);

      if (uWarn > 0.01) {
        col += vec3(0.32, 0.16, 0.02) * vig * uWarn * 0.45;
      }
      if (uDanger > 0.01) {
        col += vec3(0.42, 0.04, 0.03) * vig * uDanger * 0.55;
      }

      float grain = (hash12(gl_FragCoord.xy + fract(uTime * 17.3) * 100.0) - 0.5) * uGrain;
      col += grain;

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export interface UE5PostPipeline {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  gradePass: ShaderPass;
  resize: (width: number, height: number, pixelRatio: number) => void;
  updateUniforms: (time: number, warn: number, danger: number) => void;
  dispose: () => void;
}

export function createUE5PostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  requestedSamples = 2
): UE5PostPipeline {
  // Respect hardware maxSamples & cap at 2x MSAA so mid-range GPUs keep crisp anti-aliasing at half the fillrate cost!
  const maxSamples = renderer.capabilities.isWebGL2
    ? Math.min(requestedSamples, renderer.capabilities.maxSamples || 0)
    : 0;
  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: maxSamples,
  });
  const composer = new EffectComposer(renderer, rt);

  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.round(width * 0.5), Math.round(height * 0.5)),
    0.22,
    0.5,
    0.92
  );
  composer.addPass(bloomPass);

  composer.addPass(new OutputPass());

  const gradePass = new ShaderPass(UE5CinemaGradeShader);
  composer.addPass(gradePass);

  return {
    composer,
    bloomPass,
    gradePass,
    resize: (w: number, h: number, pixelRatio: number) => {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(w, h);
      bloomPass.setSize(Math.round(w * 0.5), Math.round(h * 0.5));
    },
    updateUniforms: (time: number, warn: number, danger: number) => {
      gradePass.uniforms.uTime.value = time;
      gradePass.uniforms.uWarn.value = warn;
      gradePass.uniforms.uDanger.value = danger;
    },
    dispose: () => {
      bloomPass.dispose();
      composer.dispose();
      rt.dispose();
    },
  };
}
