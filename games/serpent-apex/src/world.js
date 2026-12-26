import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ARENA, CELL, GRID, PALETTE, QUALITY } from './config.js';
import { gridToWorld } from './path.js';

const CinematicShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uIntensity: { value: 0.45 },
    uShake: { value: 0 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color(0x66f0ff) },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uIntensity;
    uniform float uShake;
    uniform float uFlash;
    uniform vec3 uFlashColor;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec2 uv = vUv;
      vec2 center = uv - 0.5;
      float r2 = dot(center, center);

      vec2 ca = center * (0.0022 + uShake * 0.008) * r2 * 2.0;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - ca).b;

      col = mix(col, col * vec3(1.02, 1.0, 1.05) + vec3(0.0, 0.004, 0.012), 0.6);

      float vignette = smoothstep(0.92, 0.18, r2 * 2.1);
      col *= mix(1.0, vignette, 0.42 + uIntensity * 0.18);

      float grain = (hash(uv * 1024.0 + fract(uTime) * 91.7) - 0.5) * 0.022 * uIntensity;
      col += grain;

      float scan = sin(uv.y * 1400.0) * 0.004 * uIntensity;
      col += scan;

      col += uFlashColor * uFlash * 0.55;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

const GridShader = {
  uniforms: {
    uTime: { value: 0 },
    uSize: { value: GRID },
    uCell: { value: CELL },
    uHead: { value: new THREE.Vector2(0, 0) },
    uHead2: { value: new THREE.Vector2(0, 0) },
    uActiveHead2: { value: 0 },
    uFood: { value: new THREE.Vector2(0, 0) },
    uFood2: { value: new THREE.Vector2(0, 0) },
    uFoodColor: { value: new THREE.Color(PALETTE.cyan) },
    uFoodColor2: { value: new THREE.Color(PALETTE.magenta) },
    uActiveFood2: { value: 0 },
    uPulse: { value: 0 },
    uWrap: { value: 0 },
    uActivity: { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = uv;
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: /* glsl */`
    uniform float uTime;
    uniform float uSize;
    uniform float uCell;
    uniform vec2 uHead;
    uniform vec2 uHead2;
    uniform float uActiveHead2;
    uniform vec2 uFood;
    uniform vec2 uFood2;
    uniform vec3 uFoodColor;
    uniform vec3 uFoodColor2;
    uniform float uActiveFood2;
    uniform float uPulse;
    uniform float uWrap;
    uniform float uActivity;
    varying vec2 vUv;
    varying vec3 vWorld;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
    }

    void main() {
      vec2 g = vUv * uSize;
      vec2 f = fract(g);
      vec2 df = fwidth(g);
      vec2 gridLine = smoothstep(df * 1.6, vec2(0.0), min(f, 1.0 - f));
      float line = max(gridLine.x, gridLine.y);

      float major = 0.0;
      vec2 gm = fract(g / 3.0);
      vec2 dfm = fwidth(g / 3.0);
      vec2 ml = smoothstep(dfm * 1.4, vec2(0.0), min(gm, 1.0 - gm));
      major = max(ml.x, ml.y);

      float cellNoise = hash(floor(g));
      vec2 headUv = (uHead + 0.5) / uSize;
      vec2 headUv2 = (uHead2 + 0.5) / uSize;
      vec2 foodUv = (uFood + 0.5) / uSize;
      vec2 foodUv2 = (uFood2 + 0.5) / uSize;
      float headD = length((vUv - headUv) * uSize);
      float headD2 = length((vUv - headUv2) * uSize);
      float foodD = length((vUv - foodUv) * uSize);
      float foodD2 = length((vUv - foodUv2) * uSize);

      float headGlow = exp(-headD * headD * 0.34) * (0.18 + 0.08 * sin(uTime * 5.0));
      headGlow += exp(-headD2 * headD2 * 0.34) * (0.18 + 0.08 * sin(uTime * 5.0)) * uActiveHead2;
      float foodGlow = exp(-foodD * foodD * 0.22) * 0.42;
      float foodGlow2 = exp(-foodD2 * foodD2 * 0.22) * 0.42 * uActiveFood2;

      float sweep = exp(-pow(fract(uTime * 0.085) * 1.5 - vUv.x * 1.2 + 0.1, 2.0) * 90.0) * 0.28;
      float ring = exp(-pow(headD - fract(uTime * 0.7) * 9.0, 2.0) * 1.6) * 0.12 * uActivity;
      float burst = exp(-pow(foodD - uPulse * 12.0, 2.0) * 0.9) * (1.0 - uPulse) * 0.85;

      vec2 c = vUv - 0.5;
      float radial = 1.0 - smoothstep(0.10, 0.48, dot(c, c));
      float edge = smoothstep(0.0, 0.035, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));

      vec3 base = vec3(0.006, 0.012, 0.026);
      base += vec3(0.005, 0.012, 0.024) * cellNoise;
      vec3 lineCol = mix(vec3(0.06, 0.28, 0.48), vec3(0.22, 0.72, 0.96), major * 0.7 + uWrap * 0.25);
      vec3 col = base;
      col += lineCol * line * (0.085 + major * 0.075 + sweep * 0.7 + radial * 0.06) * (0.45 + radial * 0.55);
      col += vec3(0.06, 0.36, 0.62) * (headGlow + ring) * radial;
      col += uFoodColor * (foodGlow + burst) * radial;
      col += uFoodColor2 * foodGlow2 * radial;
      col *= edge;

      float alpha = clamp(0.86 + line * 0.12 + headGlow + foodGlow, 0.0, 1.0);
      gl_FragColor = vec4(col, alpha);
    }
  `,
};

const AtmosphereShader = {
  uniforms: {
    uTime: { value: 0 },
    uIntensity: { value: 1 },
  },
  vertexShader: /* glsl */`
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform float uTime;
    uniform float uIntensity;
    varying vec3 vDir;

    float hash(vec3 p) {
      p = fract(p * 0.3183099 + 0.1);
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float noise(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
            mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
            mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) {
      float v = 0.5 * noise(p);
      v += 0.25 * noise(p * 2.03);
      return v;
    }

    void main() {
      vec3 d = normalize(vDir);
      float h = d.y * 0.5 + 0.5;
      vec3 col = mix(vec3(0.004, 0.008, 0.022), vec3(0.012, 0.028, 0.062), smoothstep(0.2, 0.8, h));
      float horizon = exp(-abs(d.y + 0.03) * 11.0);
      col += vec3(0.02, 0.10, 0.20) * horizon * 0.65 * uIntensity;
      #ifdef CHEAP
      gl_FragColor = vec4(col, 1.0);
      return;
      #endif

      float n = fbm(d * 3.4 + vec3(uTime * 0.015, uTime * 0.008, -uTime * 0.01));
      float band = smoothstep(0.44, 0.78, n) * smoothstep(-0.15, 0.35, d.y) * smoothstep(0.95, 0.25, d.y);
      col += mix(vec3(0.02, 0.18, 0.36), vec3(0.16, 0.05, 0.34), smoothstep(0.35, 0.7, n)) * band * 0.45 * uIntensity;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const DustShader = {
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
  },
  vertexShader: /* glsl */`
    attribute float aScale;
    attribute float aPhase;
    attribute vec3 aColor;
    uniform float uTime;
    uniform float uPixelRatio;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vColor = aColor;
      vec3 p = position;
      p.y = mod(p.y + uTime * (0.25 + aScale * 0.4) + 12.0, 24.0) - 12.0;
      p.x += sin(uTime * 0.4 + aPhase) * 0.35;
      p.z += cos(uTime * 0.33 + aPhase * 1.3) * 0.35;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = aScale * 26.0 * uPixelRatio / max(-mv.z, 1.0);
      vAlpha = 0.28 + 0.45 * (0.5 + 0.5 * sin(uTime * 1.3 + aPhase * 4.0));
    }
  `,
  fragmentShader: /* glsl */`
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.04, d);
      gl_FragColor = vec4(vColor * a * 1.4, a * vAlpha);
    }
  `,
};

export class World {
  constructor(renderer, qualityKey) {
    this.renderer = renderer;
    this.qualityKey = qualityKey;
    this.quality = QUALITY[qualityKey] || QUALITY.high;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(PALETTE.void);
    this.scene.fog = new THREE.FogExp2(0x040914, 0.0095);

    this.time = 0;
    this.pulse = 1;
    this.flash = 0;
    this.flashColor = new THREE.Color(PALETTE.cyan);
    this.shake = 0;
    this.activity = 0;
    this.wrap = 0;

    this.buildEnvironment();
    this.buildAtmosphere();
    this.buildArena();
    this.buildLights();
    this.buildComposer();
    this.applyQuality(qualityKey);
  }

  buildEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x050a16);

    const panel = (color, intensity, w, h, pos, rot) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
      );
      m.position.set(...pos);
      m.rotation.set(...rot);
      env.add(m);
    };

    panel(0x3ef0ff, 3.2, 14, 3, [0, 8, -10], [Math.PI / 2.6, 0, 0]);
    panel(0x2f7bff, 2.4, 10, 12, [-12, 3, 0], [0, Math.PI / 2, 0]);
    panel(0xff45b8, 2.0, 9, 8, [12, 4, 2], [0, -Math.PI / 2, 0]);
    panel(0xe8f8ff, 2.6, 16, 6, [0, 12, 4], [Math.PI / 2, 0, 0]);
    panel(0xffc857, 1.2, 6, 3, [4, -4, -10], [0, 0, 0]);

    this.envRT = pmrem.fromScene(env, 0.045);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.85;
    pmrem.dispose();
    env.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }

  buildAtmosphere() {
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(180, 32, 24),
      new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(AtmosphereShader.uniforms),
        vertexShader: AtmosphereShader.vertexShader,
        fragmentShader: AtmosphereShader.fragmentShader,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    this.scene.add(this.sky);

    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 80 + Math.random() * 70;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) * 0.6 + 10;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = new THREE.Color().setHSL(0.52 + Math.random() * 0.16, 0.5, 0.6 + Math.random() * 0.35);
      starCol[i * 3] = c.r;
      starCol[i * 3 + 1] = c.g;
      starCol[i * 3 + 2] = c.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ size: 0.55, vertexColors: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    this.scene.add(this.stars);

    const dustCount = this.quality.dust;
    const dPos = new Float32Array(dustCount * 3);
    const dScale = new Float32Array(dustCount);
    const dPhase = new Float32Array(dustCount);
    const dColor = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 30;
      dPos[i * 3] = Math.cos(a) * r;
      dPos[i * 3 + 1] = Math.random() * 24 - 12;
      dPos[i * 3 + 2] = Math.sin(a) * r;
      dScale[i] = 0.35 + Math.random() * 1.1;
      dPhase[i] = Math.random() * Math.PI * 2;
      const c = new THREE.Color(Math.random() < 0.7 ? 0x3ef0ff : 0xb27bff);
      dColor[i * 3] = c.r;
      dColor[i * 3 + 1] = c.g;
      dColor[i * 3 + 2] = c.b;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    dustGeo.setAttribute('aScale', new THREE.BufferAttribute(dScale, 1));
    dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dPhase, 1));
    dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dColor, 3));
    this.dust = new THREE.Points(
      dustGeo,
      new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(DustShader.uniforms),
        vertexShader: DustShader.vertexShader,
        fragmentShader: DustShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.dust.material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    this.scene.add(this.dust);

    this.monoliths = new THREE.Group();
    const monoCount = 22;
    const monoBodies = new THREE.InstancedMesh(
      new RoundedBoxGeometry(1, 1, 1, 2, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0c1628, metalness: 0.88, roughness: 0.32 }),
      monoCount
    );
    const monoStrips = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.09, 1, 0.09),
      new THREE.MeshBasicMaterial({ color: 0x1e7bb8 }),
      monoCount
    );
    const mm = new THREE.Matrix4();
    const mq = new THREE.Quaternion();
    const mp = new THREE.Vector3();
    const ms = new THREE.Vector3();
    const me = new THREE.Euler();
    for (let i = 0; i < monoCount; i++) {
      const a = (i / monoCount) * Math.PI * 2 + Math.random() * 0.15;
      const r = 27 + Math.random() * 22;
      const h = 6 + Math.random() * 20;
      const w = 1.2 + Math.random() * 2.2;
      const y = h * 0.5 - 8;
      mq.setFromEuler(me.set(0, a, 0));
      ms.set(w, h, w);
      mm.compose(mp.set(Math.cos(a) * r, y, Math.sin(a) * r), mq, ms);
      monoBodies.setMatrixAt(i, mm);
      ms.set(1, h * 0.85, 1);
      mm.compose(mp.set(Math.cos(a) * r + Math.cos(a) * w * 0.51, y, Math.sin(a) * r - Math.sin(a) * w * 0.51), mq, ms);
      monoStrips.setMatrixAt(i, mm);
    }
    this.monoliths.add(monoBodies, monoStrips);
    this.scene.add(this.monoliths);

    this.floorPbrMat = new THREE.MeshPhysicalMaterial({
      color: 0x050b16,
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.5,
      clearcoatRoughness: 0.25,
    });
    this.floorCheapMat = new THREE.MeshBasicMaterial({ color: 0x050c18 });
    this.outerFloor = new THREE.Mesh(new THREE.CircleGeometry(72, 64), this.floorCheapMat);
    this.outerFloor.rotation.x = -Math.PI / 2;
    this.outerFloor.position.y = -3.4;
    this.scene.add(this.outerFloor);

    this.haloRings = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(ARENA * (0.72 + i * 0.22), 0.035 + i * 0.012, 8, 128),
        new THREE.MeshBasicMaterial({
          color: i === 1 ? 0x7144ff : 0x1e9ad8,
          transparent: true,
          opacity: 0.16 - i * 0.035,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ring.rotation.x = Math.PI / 2 + (i - 1) * 0.14;
      ring.rotation.z = i * 0.3;
      ring.position.y = -2.4 - i * 0.6;
      this.scene.add(ring);
      this.haloRings.push(ring);
    }
  }

  buildArena() {
    this.arena = new THREE.Group();
    this.scene.add(this.arena);
    const size = ARENA;

    const slabMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b1424,
      metalness: 0.86,
      roughness: 0.28,
      clearcoat: 0.7,
      clearcoatRoughness: 0.18,
    });
    const slab = new THREE.Mesh(new RoundedBoxGeometry(size + 1.4, 0.95, size + 1.4, 4, 0.24), slabMat);
    slab.position.y = -0.5;
    slab.receiveShadow = this.quality.shadows;
    slab.castShadow = this.quality.shadows;
    this.arena.add(slab);

    const bevelFrame = new THREE.Mesh(
      new RoundedBoxGeometry(size + 1.0, 0.16, size + 1.0, 3, 0.06),
      new THREE.MeshPhysicalMaterial({ color: 0x1b2c46, metalness: 0.95, roughness: 0.18, clearcoat: 1 })
    );
    bevelFrame.position.y = -0.02;
    this.arena.add(bevelFrame);

    this.gridMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(GridShader.uniforms),
      vertexShader: GridShader.vertexShader,
      fragmentShader: GridShader.fragmentShader,
      transparent: true,
      depthWrite: false,
    });
    const gridPlane = new THREE.Mesh(new THREE.PlaneGeometry(size, size), this.gridMat);
    gridPlane.rotation.x = -Math.PI / 2;
    gridPlane.position.y = 0.072;
    this.arena.add(gridPlane);

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x10253c,
      metalness: 0.9,
      roughness: 0.2,
      emissive: 0x0c6fa8,
      emissiveIntensity: 0.55,
    });
    this.railMat = railMat;
    const railGeo = new RoundedBoxGeometry(size + 0.45, 0.24, 0.22, 2, 0.05);
    const half = size * 0.5 + 0.24;
    for (let i = 0; i < 4; i++) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.y = 0.2;
      if (i < 2) {
        rail.position.z = i === 0 ? -half : half;
      } else {
        rail.rotation.y = Math.PI / 2;
        rail.position.x = i === 2 ? -half : half;
      }
      this.arena.add(rail);
    }

    const neonMat = new THREE.MeshBasicMaterial({ color: 0x3ef0ff });
    this.neonMat = neonMat;
    const neonGeo = new THREE.BoxGeometry(size + 0.2, 0.035, 0.035);
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(neonGeo, neonMat);
      bar.position.y = 0.325;
      if (i < 2) bar.position.z = i === 0 ? -half : half;
      else {
        bar.rotation.y = Math.PI / 2;
        bar.position.x = i === 2 ? -half : half;
      }
      this.arena.add(bar);
    }

    const pylonMat = new THREE.MeshPhysicalMaterial({ color: 0x0d1a2e, metalness: 0.92, roughness: 0.22, clearcoat: 0.8 });
    const pylonGlowMat = new THREE.MeshBasicMaterial({ color: 0x3ef0ff });
    this.pylonGlowMat = pylonGlowMat;
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        const p = new THREE.Group();
        const base = new THREE.Mesh(new RoundedBoxGeometry(1.0, 2.6, 1.0, 3, 0.12), pylonMat);
        base.position.y = 0.6;
        base.castShadow = this.quality.shadows;
        p.add(base);
        const cap = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.22, 1.15, 2, 0.05), pylonMat);
        cap.position.y = 1.98;
        p.add(cap);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.0, 0.09), pylonGlowMat);
        strip.position.set(sx * -0.46, 0.65, sz * -0.46);
        p.add(strip);
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.42), pylonGlowMat);
        top.position.y = 2.1;
        p.add(top);
        p.position.set(sx * (half + 0.1), 0, sz * (half + 0.1));
        this.arena.add(p);
      }
    }

    const spine = new THREE.Mesh(
      new THREE.CylinderGeometry(size * 0.34, size * 0.42, 1.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x0a1324, metalness: 0.9, roughness: 0.3 })
    );
    spine.position.y = -1.55;
    this.arena.add(spine);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(size * 0.26, size * 0.26, 0.12, 48),
      new THREE.MeshBasicMaterial({ color: 0x1fbfff, transparent: true, opacity: 0.7 })
    );
    core.position.y = -2.2;
    this.arena.add(core);
    this.core = core;

    const underRing = new THREE.Mesh(
      new THREE.TorusGeometry(size * 0.58, 0.08, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x2f7bff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    underRing.rotation.x = Math.PI / 2;
    underRing.position.y = -1.15;
    this.arena.add(underRing);
    this.underRing = underRing;

    const floorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(size * 2.6, size * 2.6),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(0x1470c8) }, uTime: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
          void main(){
            float d = length(vUv - 0.5) * 2.0;
            float a = exp(-d * d * 5.0) * (0.22 + 0.04 * sin(uTime * 1.1));
            gl_FragColor = vec4(uColor * a * 2.0, a);
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.y = -3.35;
    this.scene.add(floorGlow);
    this.floorGlow = floorGlow;
  }

  buildLights() {
    this.scene.add(new THREE.HemisphereLight(0x2b5b9e, 0x05070f, 0.75));

    const key = new THREE.DirectionalLight(0xa8e4ff, 1.8);
    key.position.set(12, 24, 10);
    if (this.quality.shadows) {
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.near = 2;
      key.shadow.camera.far = 65;
      const s = ARENA * 0.75;
      key.shadow.camera.left = -s;
      key.shadow.camera.right = s;
      key.shadow.camera.top = s;
      key.shadow.camera.bottom = -s;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    this.scene.add(key);
    this.keyLight = key;

    const rim = new THREE.DirectionalLight(0x7a48ff, 1.15);
    rim.position.set(-14, 10, -16);
    this.scene.add(rim);

    const warm = new THREE.PointLight(0xffc857, 22, 34, 2);
    warm.position.set(-ARENA * 0.55, 6, ARENA * 0.55);
    this.scene.add(warm);

    const magenta = new THREE.PointLight(0xff45b8, 18, 32, 2);
    magenta.position.set(ARENA * 0.58, 5, -ARENA * 0.55);
    this.scene.add(magenta);

    this.headLights = [];
    this.foodLights = [];
    for (let i = 0; i < 2; i++) {
      const hl = new THREE.PointLight(i === 0 ? 0x3ef0ff : 0xff45b8, 9, 11, 2);
      hl.position.set(0, 2.2, 0);
      this.scene.add(hl);
      this.headLights.push(hl);
      const fl = new THREE.PointLight(0x3ef0ff, 9, 12, 2);
      fl.position.set(0, 2.4, 0);
      this.scene.add(fl);
      this.foodLights.push(fl);
    }
  }

  buildComposer() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.58, 0.5, 0.78);
    this.composer.addPass(this.bloomPass);
    this.gradePass = new ShaderPass(CinematicShader);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(new OutputPass());
    if (this.quality.smaa) {
      this.smaaPass = new SMAAPass(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio());
      this.composer.addPass(this.smaaPass);
    }
  }

  attachCamera(camera) {
    this.camera = camera;
    this.composer.passes[0].camera = camera;
  }

  setMode(modeKey) {
    this.wrap = modeKey === 'wrap' || modeKey === 'zen' ? 1 : 0;
    this.gridMat.uniforms.uWrap.value = this.wrap;
    this.railMat.emissiveIntensity = this.wrap ? 0.1 : 0.7;
    this.neonMat.color.setHex(this.wrap ? 0x9b6bff : 0x3ef0ff);
    this.pylonGlowMat.color.setHex(this.wrap ? 0x9b6bff : 0x3ef0ff);
  }

  triggerPulse(color) {
    this.pulse = 0;
    if (color) this.flashColor.set(color);
    this.flash = Math.min(0.7, this.flash + 0.16);
  }

  triggerImpact(color, strength = 1) {
    this.flashColor.set(color || 0xff3366);
    this.flash = Math.min(1.2, this.flash + 0.6 * strength);
    this.shake = Math.min(1.4, this.shake + 0.8 * strength);
  }

  update(dt, game, headInfos) {
    this.time += dt;
    const t = this.time;
    this.pulse = Math.min(1, this.pulse + dt * 1.8);
    this.flash = Math.max(0, this.flash - dt * 2.8);
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const anyBoost = game.players.some((p) => p.alive && p.boosting);
    this.activity = THREE.MathUtils.lerp(this.activity, anyBoost ? 1 : 0.25, Math.min(1, dt * 4));

    const u = this.gridMat.uniforms;
    u.uTime.value = t;
    u.uPulse.value = this.pulse;
    u.uActivity.value = this.activity;

    for (let i = 0; i < 2; i++) {
      const info = headInfos[i];
      const hl = this.headLights[i];
      if (info && info.pos) {
        const gridX = (info.pos.x / CELL) + (GRID - 1) * 0.5;
        const gridZ = (info.pos.z / CELL) + (GRID - 1) * 0.5;
        if (i === 0) u.uHead.value.set(gridX, gridZ);
        else { u.uHead2.value.set(gridX, gridZ); u.uActiveHead2.value = game.players[1] ? 1 : 0; }
        hl.position.set(info.pos.x, 2.1, info.pos.z);
        hl.intensity = (info.boosting ? 16 : 9) + Math.sin(t * 6 + i) * 1.5;
        hl.color.setHex(info.boosting ? PALETTE.gold : info.color);
      } else {
        hl.intensity = THREE.MathUtils.lerp(hl.intensity, 0, dt * 5);
        if (i === 1) u.uActiveHead2.value = 0;
      }

      const f = game.foods[i];
      const fl = this.foodLights[i];
      if (f) {
        const col = foodColor(f.type);
        const fp = gridToWorld(f.x, f.z, GRID, CELL);
        if (i === 0) {
          u.uFood.value.set(f.x, f.z);
          u.uFoodColor.value.lerp(col, Math.min(1, dt * 8));
        } else {
          u.uFood2.value.set(f.x, f.z);
          u.uFoodColor2.value.lerp(col, Math.min(1, dt * 8));
          u.uActiveFood2.value = 1;
        }
        fl.color.copy(col);
        fl.position.set(fp.x, 2.0 + Math.sin(t * 3 + i) * 0.25, fp.z);
        fl.intensity = 9 + Math.sin(t * 4.5 + i) * 2;
      } else {
        fl.intensity = THREE.MathUtils.lerp(fl.intensity, 0, dt * 5);
        if (i === 1) u.uActiveFood2.value = 0;
      }
    }

    this.sky.material.uniforms.uTime.value = t;
    this.dust.material.uniforms.uTime.value = t;
    this.floorGlow.material.uniforms.uTime.value = t;
    this.haloRings[0].rotation.z = t * 0.03;
    this.haloRings[1].rotation.z = -t * 0.022;
    this.haloRings[2].rotation.z = t * 0.015;
    this.underRing.rotation.z = t * 0.08;
    this.core.material.opacity = 0.55 + Math.sin(t * 1.8) * 0.15;
    this.monoliths.rotation.y = t * 0.004;
    this.stars.rotation.y = t * 0.002;

    this.gradePass.uniforms.uTime.value = t;
    this.gradePass.uniforms.uShake.value = this.shake;
    this.gradePass.uniforms.uFlash.value = this.flash;
    this.gradePass.uniforms.uFlashColor.value.copy(this.flashColor);
    this.bloomPass.strength = 0.56 + this.activity * 0.16 + this.flash * 0.2;
  }

  applyQuality(key) {
    const q = QUALITY[key] || QUALITY.medium;
    this.qualityKey = key;
    this.quality = q;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    this.renderer.shadowMap.enabled = q.shadows;
    this.keyLight.castShadow = q.shadows;
    this.bloomPass.enabled = q.bloom;
    this.dust.visible = q.dust > 0;
    this.stars.visible = q.dust >= 240;
    this.floorGlow.visible = q.pixelRatio >= 1;
    this.haloRings.forEach((r) => { r.visible = q.pixelRatio >= 1; });
    this.outerFloor.material = q.pixelRatio >= 1.5 ? this.floorPbrMat : this.floorCheapMat;
    const cheap = q.pixelRatio < 1.5;
    if (cheap) this.sky.material.defines.CHEAP = '';
    else delete this.sky.material.defines.CHEAP;
    this.sky.material.needsUpdate = true;
    if (this.smaaPass) this.smaaPass.enabled = q.smaa;
    this.resize(window.innerWidth, window.innerHeight);
  }

  resize(w, h) {
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    if (this.smaaPass) this.smaaPass.setSize(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio());
  }

  render() {
    this.composer.render();
  }
}

const FOOD_COLORS = {
  surge: new THREE.Color(PALETTE.gold),
  prism: new THREE.Color(PALETTE.magenta),
  energy: new THREE.Color(PALETTE.cyan),
};

function foodColor(type) {
  return FOOD_COLORS[type] || FOOD_COLORS.energy;
}
