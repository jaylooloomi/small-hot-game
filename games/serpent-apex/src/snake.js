import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CELL, GRID, PALETTE } from './config.js';
import { PathSampler } from './path.js';

const MAX_POINTS = 220;
const RADIAL = 8;
const MAX_POOLS = 80;

const GlowPoolShader = {
  vertexShader: /* glsl */`
    attribute float aGlow;
    attribute vec3 aTint;
    varying vec2 vUv;
    varying float vGlow;
    varying vec3 vTint;
    void main() {
      vUv = uv;
      vGlow = aGlow;
      vTint = aTint;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    varying vec2 vUv;
    varying float vGlow;
    varying vec3 vTint;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float a = exp(-d * d * 4.2) * 0.26 * vGlow;
      gl_FragColor = vec4(vTint * a * 2.0, a);
    }
  `,
};

const DEFAULT_PALETTE = {
  base: PALETTE.cyan,
  tail: 0x008cff,
  shell: 0x0e3454,
  emissive: 0x0c6298,
  boostBase: 0x98ffff,
  boostTail: 0x16b8ff,
  prismBase: 0x6dffea,
  prismTail: 0x00d4ff,
  eye: 0x9bf6ff,
};

function makeBodyGeometry() {
  const g = new THREE.BufferGeometry();
  const vCount = MAX_POINTS * RADIAL;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vCount * 2), 2));
  const indices = new Uint16Array((MAX_POINTS - 1) * RADIAL * 6);
  let o = 0;
  for (let j = 0; j < MAX_POINTS - 1; j++) {
    for (let k = 0; k < RADIAL; k++) {
      const a = j * RADIAL + k;
      const b = j * RADIAL + ((k + 1) % RADIAL);
      const c = (j + 1) * RADIAL + k;
      const d = (j + 1) * RADIAL + ((k + 1) % RADIAL);
      indices[o++] = a; indices[o++] = c; indices[o++] = b;
      indices[o++] = b; indices[o++] = c; indices[o++] = d;
    }
  }
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  return g;
}

function makeRidgeGeometry() {
  const g = new THREE.BufferGeometry();
  const vCount = MAX_POINTS * 2;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
  const indices = new Uint16Array((MAX_POINTS - 1) * 6);
  let o = 0;
  for (let j = 0; j < MAX_POINTS - 1; j++) {
    const a = j * 2;
    const b = j * 2 + 1;
    const c = (j + 1) * 2;
    const d = (j + 1) * 2 + 1;
    indices[o++] = a; indices[o++] = c; indices[o++] = b;
    indices[o++] = b; indices[o++] = c; indices[o++] = d;
  }
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  return g;
}

export class SnakeView {
  constructor(scene, shadows = true, palette = DEFAULT_PALETTE) {
    this.palette = { ...DEFAULT_PALETTE, ...palette };
    this.group = new THREE.Group();
    scene.add(this.group);
    this.sampler = new PathSampler(CELL, GRID);
    this.time = 0;
    this.eatFlash = 0;
    this.deathFlash = 0;
    this.jawOpen = 0;
    this.shadows = shadows;
    this.timeUniform = { value: 0 };

    this._pos = new THREE.Vector3();
    this._tan = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
    this._yAxis = new THREE.Vector3(0, 1, 0);
    this._q = new THREE.Quaternion();
    this._qr = new THREE.Quaternion();
    this._zAxis = new THREE.Vector3(0, 0, 1);
    this._baseColor = new THREE.Color();
    this._tailColor = new THREE.Color();
    this._tmpColor = new THREE.Color();
    this._eyeShift = new THREE.Vector3();
    this._closest = new THREE.Vector3();
    this._look = new THREE.Vector3();
    this._pos2 = new THREE.Vector3();
    this._mat = new THREE.Matrix4();
    this._scale = new THREE.Vector3();
    this._poolPos = new THREE.Vector3();
    this._poolQuat = new THREE.Quaternion();

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      metalness: 0.82,
      roughness: 0.22,
      clearcoat: 0.95,
      clearcoatRoughness: 0.14,
      emissive: 0xffffff,
      emissiveIntensity: 0.62,
      side: THREE.DoubleSide,
    });
    bodyMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vBodyUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBodyUv = uv;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec2 vBodyUv;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat bodyWave = 0.45 + 0.35 * sin(uTime * 7.0 - vBodyUv.x * 22.0);\ntotalEmissiveRadiance *= vColor.rgb * bodyWave;');
    };
    bodyMat.customProgramCacheKey = () => 'serpent-continuous-body';
    this.bodyGeo = makeBodyGeometry();
    this.body = new THREE.Mesh(this.bodyGeo, bodyMat);
    this.body.frustumCulled = false;
    this.body.castShadow = shadows;
    this.group.add(this.body);

    this.ridgeGeo = makeRidgeGeometry();
    this.ridge = new THREE.Mesh(
      this.ridgeGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    this.ridge.frustumCulled = false;
    this.group.add(this.ridge);

    const poolGeo = new THREE.PlaneGeometry(CELL * 2.1, CELL * 2.1);
    poolGeo.rotateX(-Math.PI / 2);
    poolGeo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(new Float32Array(MAX_POOLS), 1));
    poolGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(MAX_POOLS * 3), 3));
    this.pools = new THREE.InstancedMesh(
      poolGeo,
      new THREE.ShaderMaterial({
        vertexShader: GlowPoolShader.vertexShader,
        fragmentShader: GlowPoolShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      MAX_POOLS
    );
    this.pools.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pools.frustumCulled = false;
    this.group.add(this.pools);

    this.head = this.buildHead();
    this.group.add(this.head);

    this.headPos = new THREE.Vector3();
    this.headForward = new THREE.Vector3(0, 0, 1);
  }

  buildHead() {
    const g = new THREE.Group();
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: this.palette.shell,
      metalness: 0.9,
      roughness: 0.16,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      emissive: this.palette.emissive,
      emissiveIntensity: 0.8,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x0d2036,
      metalness: 0.95,
      roughness: 0.15,
      emissive: this.palette.base,
      emissiveIntensity: 1.0,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: this.palette.base });
    this.headGlowMat = glowMat;
    this.headTrimMat = trimMat;

    const skull = new THREE.Mesh(new RoundedBoxGeometry(CELL * 0.88, CELL * 0.68, CELL * 0.96, 4, CELL * 0.24), shellMat);
    skull.position.set(0, CELL * 0.34, 0);
    skull.castShadow = this.shadows;
    g.add(skull);

    const snout = new THREE.Mesh(new RoundedBoxGeometry(CELL * 0.58, CELL * 0.38, CELL * 0.46, 3, CELL * 0.14), shellMat);
    snout.position.set(0, CELL * 0.3, CELL * 0.52);
    g.add(snout);

    const crest = new THREE.Mesh(new THREE.ConeGeometry(CELL * 0.13, CELL * 0.58, 4), trimMat);
    crest.rotation.x = -0.35;
    crest.position.set(0, CELL * 0.72, -CELL * 0.16);
    g.add(crest);

    const visor = new THREE.Mesh(new RoundedBoxGeometry(CELL * 0.64, CELL * 0.11, CELL * 0.09, 2, CELL * 0.03), glowMat);
    visor.position.set(0, CELL * 0.4, CELL * 0.72);
    g.add(visor);

    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: this.palette.eye || 0x9bf6ff });
    const irisMat = new THREE.MeshBasicMaterial({ color: 0x021018 });
    this.pupils = [];
    for (const s of [-1, 1]) {
      const socket = new THREE.Mesh(new RoundedBoxGeometry(CELL * 0.2, CELL * 0.2, CELL * 0.24, 3, CELL * 0.07), trimMat);
      socket.position.set(s * CELL * 0.33, CELL * 0.45, CELL * 0.38);
      g.add(socket);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(CELL * 0.085, 12, 10), eyeWhiteMat);
      eye.position.set(s * CELL * 0.36, CELL * 0.46, CELL * 0.46);
      g.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(CELL * 0.042, 10, 8), irisMat);
      pupil.position.set(s * CELL * 0.38, CELL * 0.46, CELL * 0.53);
      pupil.userData.baseX = pupil.position.x;
      pupil.userData.baseZ = pupil.position.z;
      g.add(pupil);
      this.pupils.push(pupil);

      const horn = new THREE.Mesh(new THREE.ConeGeometry(CELL * 0.075, CELL * 0.55, 6), trimMat);
      horn.rotation.x = -0.85;
      horn.rotation.z = s * 0.22;
      horn.position.set(s * CELL * 0.25, CELL * 0.66, -CELL * 0.38);
      g.add(horn);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(CELL * 0.045, 8, 8), glowMat);
      tip.position.set(s * CELL * 0.29, CELL * 0.81, -CELL * 0.59);
      g.add(tip);
    }

    this.jaw = new THREE.Group();
    this.jaw.position.set(0, CELL * 0.2, CELL * 0.36);
    const jawPlate = new THREE.Mesh(new RoundedBoxGeometry(CELL * 0.5, CELL * 0.11, CELL * 0.46, 2, CELL * 0.04), trimMat);
    jawPlate.position.set(0, 0, CELL * 0.16);
    this.jaw.add(jawPlate);
    const fangMat = new THREE.MeshBasicMaterial({ color: 0xdff9ff });
    for (const s of [-1, 1]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(CELL * 0.035, CELL * 0.16, 5), fangMat);
      fang.position.set(s * CELL * 0.19, CELL * 0.1, CELL * 0.28);
      this.jaw.add(fang);
    }
    g.add(this.jaw);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(CELL * 0.38, CELL * 0.035, 8, 24), glowMat);
    collar.position.set(0, CELL * 0.34, -CELL * 0.42);
    g.add(collar);

    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(CELL * 2.5, CELL * 2.5),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(this.palette.base) }, uGlow: { value: 1 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 uColor; uniform float uGlow; varying vec2 vUv;
          void main(){ float d=length(vUv-0.5)*2.0; float a=exp(-d*d*4.0)*0.34*uGlow; gl_FragColor=vec4(uColor*a*2.0,a); }`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = -CELL * 0.28;
    g.add(pool);
    this.headPool = pool;

    // 3D Energy Blade Arc mounted to the head — unfolds when Blade Slash is active!
    const bladeGroup = new THREE.Group();
    bladeGroup.visible = false;
    const bladeMat = new THREE.MeshBasicMaterial({
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const bladeEdgeMat = new THREE.MeshBasicMaterial({
      color: 0xffb833,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    // Swept crescent energy arc around snout
    const arcGeo = new THREE.RingGeometry(CELL * 0.68, CELL * 1.38, 26, 1, -Math.PI * 0.42, Math.PI * 0.84);
    const arcMesh = new THREE.Mesh(arcGeo, bladeEdgeMat);
    arcMesh.rotation.x = -Math.PI / 2;
    arcMesh.rotation.z = -Math.PI / 2;
    arcMesh.position.set(0, CELL * 0.34, CELL * 0.18);
    bladeGroup.add(arcMesh);

    const innerArcGeo = new THREE.RingGeometry(CELL * 0.94, CELL * 1.24, 24, 1, -Math.PI * 0.38, Math.PI * 0.76);
    const innerArcMesh = new THREE.Mesh(innerArcGeo, bladeMat);
    innerArcMesh.rotation.x = -Math.PI / 2;
    innerArcMesh.rotation.z = -Math.PI / 2;
    innerArcMesh.position.set(0, CELL * 0.36, CELL * 0.22);
    bladeGroup.add(innerArcMesh);

    // Twin swept side-fins + forward plasma spear tip
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(CELL * 0.18, CELL * 1.45, 4), bladeMat);
      fin.rotation.x = Math.PI * 0.5;
      fin.rotation.z = s * 0.52;
      fin.position.set(s * CELL * 0.72, CELL * 0.36, CELL * 0.32);
      bladeGroup.add(fin);
    }
    const spear = new THREE.Mesh(new THREE.ConeGeometry(CELL * 0.22, CELL * 1.15, 4), bladeMat);
    spear.rotation.x = Math.PI * 0.5;
    spear.position.set(0, CELL * 0.36, CELL * 1.28);
    bladeGroup.add(spear);

    g.add(bladeGroup);
    this.bladeGroup = bladeGroup;
    this.bladeMat = bladeMat;
    this.bladeEdgeMat = bladeEdgeMat;

    return g;
  }

  triggerEat() {
    this.eatFlash = 1;
    this.jawOpen = 1;
  }

  triggerDeath() {
    this.deathFlash = 1;
  }

  reset() {
    this.eatFlash = 0;
    this.deathFlash = 0;
    this.jawOpen = 0;
    this.head.visible = true;
    this.head.scale.setScalar(1);
    this.bodyGeo.setDrawRange(0, 0);
    this.ridgeGeo.setDrawRange(0, 0);
    this.pools.count = 0;
  }

  update(dt, player, foods, wrap, status) {
    this.time += dt;
    this.timeUniform.value = this.time;
    this.eatFlash = Math.max(0, this.eatFlash - dt * 2.2);
    this.deathFlash = player.alive ? Math.max(0, this.deathFlash - dt * 1.2) : Math.min(1, this.deathFlash + dt * 2.4);
    this.jawOpen = Math.max(0, this.jawOpen - dt * 4.2);

    const cells = player.cells;
    if (!cells || cells.length === 0) return null;
    this.sampler.build(cells, player.dir, null, wrap);
    const p = player.progress;
    const boost = player.boosting ? 1 : 0;
    const prism = player.overclockTimer > 0 ? 1 : 0;
    const blade = player.bladeTimer > 0 ? 1 : 0;
    // Keep each snake's distinct identity color ALWAYS recognizable even when boosting, overclocked, or using Blade!
    const baseColor = this._baseColor.setHex(
      prism ? this.palette.prismBase : boost ? this.palette.boostBase : this.palette.base
    );
    const tailColor = this._tailColor.setHex(
      prism ? this.palette.prismTail : boost ? this.palette.boostTail : this.palette.tail
    );
    if (blade) {
      // Subtle golden rim sheen while preserving core player hue
      baseColor.lerp(this._tmpColor.setHex(0xfff0a6), 0.28);
    }
    const invinciblePulse = player.invincibleTimer > 0 ? 0.55 + 0.45 * Math.abs(Math.sin(this.time * 14)) : 1;

    this.headGlowMat.color.copy(baseColor).multiplyScalar(0.95 + boost * 0.45 + blade * 0.85 + this.eatFlash * 0.6);
    this.headTrimMat.emissive.copy(baseColor).multiplyScalar(0.55 + boost * 0.3 + blade * 0.65);
    this.headPool.material.uniforms.uColor.value.copy(baseColor);
    this.headPool.material.uniforms.uGlow.value = 0.75 + boost * 0.45 + blade * 0.95 + this.eatFlash * 0.6;
    this.jaw.rotation.x = -this.jawOpen * 0.55 - blade * 0.22;

    if (this.bladeGroup) {
      this.bladeGroup.visible = blade > 0;
      if (blade > 0) {
        const pulse = 0.94 + 0.14 * Math.sin(this.time * 24);
        const blink = player.bladeTimer < 0.8 ? 0.45 + 0.55 * Math.abs(Math.sin(this.time * 28)) : 1;
        this.bladeGroup.scale.set(pulse, 1, pulse);
        this.bladeMat.opacity = 0.92 * blink;
        this.bladeEdgeMat.opacity = 0.75 * blink;
      }
    }

    const eyeShift = this._eyeShift.set(0, 0, 0);
    if (foods && foods.length && status === 'playing') {
      let best = Infinity;
      for (const f of foods) {
        this._closest.set((f.x - (GRID - 1) * 0.5) * CELL, 0, (f.z - (GRID - 1) * 0.5) * CELL);
        const d = this._closest.distanceToSquared(this.head.position);
        if (d < best) { best = d; eyeShift.subVectors(this._closest, this.head.position).setY(0).normalize().multiplyScalar(CELL * 0.022); }
      }
    }

    const dHead = this.sampler.segmentDistance(0, p);
    const dTail = this.sampler.segmentDistance(cells.length - 1, p) + CELL * 0.55;
    const count = Math.max(6, Math.min(MAX_POINTS, Math.ceil((dTail - dHead) / (CELL * 0.2)) + 1));

    const bp = this.bodyGeo.attributes.position.array;
    const bn = this.bodyGeo.attributes.normal.array;
    const bc = this.bodyGeo.attributes.color.array;
    const bu = this.bodyGeo.attributes.uv.array;
    const rp = this.ridgeGeo.attributes.position.array;
    const rc = this.ridgeGeo.attributes.color.array;
    const poolGlow = this.pools.geometry.getAttribute('aGlow');
    const poolTint = this.pools.geometry.getAttribute('aTint');
    const color = this._tmpColor;
    let poolCount = 0;

    for (let j = 0; j < count; j++) {
      const t = j / (count - 1);
      const d = dHead + (dTail - dHead) * t;
      const info = this.sampler.sample(d, this._pos, this._tan);
      this._fwd.copy(this._tan).negate();
      this._right.crossVectors(this._yAxis, this._fwd).normalize();
      this._up.crossVectors(this._fwd, this._right).normalize();
      const fade = Math.max(0.001, info.fade * (1 - this.deathFlash * 0.65) * invinciblePulse);
      const radius = CELL * (0.5 - 0.2 * Math.pow(t, 1.5)) * fade;
      const wave = 0.78 + 0.22 * Math.sin(this.time * (6.5 + boost * 8) - t * 22);
      const eatWave = Math.exp(-Math.pow(t * cells.length - (1 - this.eatFlash) * Math.min(cells.length, 16), 2) * 0.3) * this.eatFlash;
      color.lerpColors(baseColor, tailColor, t * 0.85);
      const cr = Math.min(1.4, color.r * wave * (1 + eatWave * 0.6 + boost * 0.25));
      const cg = Math.min(1.4, color.g * wave * (1 + eatWave * 0.6 + boost * 0.25));
      const cb = Math.min(1.4, color.b * wave * (1 + eatWave * 0.6 + boost * 0.25));
      const cy = CELL * 0.33 + Math.sin(this.time * 4 - t * 18) * 0.02;

      for (let k = 0; k < RADIAL; k++) {
        const a = (k / RADIAL) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = this._right.x * ca + this._up.x * sa;
        const ny = this._right.y * ca + this._up.y * sa;
        const nz = this._right.z * ca + this._up.z * sa;
        const vi = j * RADIAL + k;
        bp[vi * 3] = this._pos.x + nx * radius;
        bp[vi * 3 + 1] = cy + ny * radius;
        bp[vi * 3 + 2] = this._pos.z + nz * radius;
        bn[vi * 3] = nx;
        bn[vi * 3 + 1] = ny;
        bn[vi * 3 + 2] = nz;
        const shade = 0.72 + 0.28 * Math.max(0, sa);
        bc[vi * 3] = cr * shade;
        bc[vi * 3 + 1] = cg * shade;
        bc[vi * 3 + 2] = cb * shade;
        bu[vi * 2] = t;
        bu[vi * 2 + 1] = k / RADIAL;
      }

      const ridgeW = CELL * 0.09 * fade;
      const ridgeY = cy + radius * 0.96;
      const r0 = j * 2;
      rp[r0 * 3] = this._pos.x - this._right.x * ridgeW;
      rp[r0 * 3 + 1] = ridgeY - this._right.y * ridgeW;
      rp[r0 * 3 + 2] = this._pos.z - this._right.z * ridgeW;
      rp[(r0 + 1) * 3] = this._pos.x + this._right.x * ridgeW;
      rp[(r0 + 1) * 3 + 1] = ridgeY + this._right.y * ridgeW;
      rp[(r0 + 1) * 3 + 2] = this._pos.z + this._right.z * ridgeW;
      const glow = 0.7 + 0.5 * Math.sin(this.time * 7 - t * 24) + boost * 0.7 + eatWave * 1.4;
      for (let s = 0; s < 2; s++) {
        rc[(r0 + s) * 3] = Math.min(1.5, cr * glow);
        rc[(r0 + s) * 3 + 1] = Math.min(1.5, cg * glow);
        rc[(r0 + s) * 3 + 2] = Math.min(1.5, cb * glow);
      }

      if (j % 3 === 0 && poolCount < MAX_POOLS) {
        this._poolQuat.identity();
        this._scale.set(fade * (0.9 + boost * 0.3), 1, fade * (0.9 + boost * 0.3));
        this._mat.compose(this._poolPos.set(this._pos.x, 0.085, this._pos.z), this._poolQuat, this._scale);
        this.pools.setMatrixAt(poolCount, this._mat);
        poolGlow.setX(poolCount, (0.55 + boost * 0.8) * fade);
        poolTint.setXYZ(poolCount, color.r, color.g, color.b);
        poolCount++;
      }

      if (j === 0) {
        this.headForward.copy(this._fwd).normalize();
        this.headPos.copy(this._pos);
        this.headPos.y = CELL * 0.35 + Math.sin(this.time * 4) * 0.025 + this.jawOpen * 0.06;
        this.head.position.copy(this.headPos);
        this._look.copy(this.headPos).add(this.headForward);
        this.head.lookAt(this._look);
        this.head.rotateZ(THREE.MathUtils.clamp(info.turn * 0.5, -0.35, 0.35));
        this.head.scale.setScalar(Math.max(0.001, fade * (1 + this.jawOpen * 0.08)));
      }
    }

    this.bodyGeo.setDrawRange(0, (count - 1) * RADIAL * 6);
    this.ridgeGeo.setDrawRange(0, (count - 1) * 6);
    for (const attr of [this.bodyGeo.attributes.position, this.bodyGeo.attributes.normal, this.bodyGeo.attributes.color, this.bodyGeo.attributes.uv, this.ridgeGeo.attributes.position, this.ridgeGeo.attributes.color]) {
      attr.needsUpdate = true;
    }
    this.pools.count = poolCount;
    this.pools.instanceMatrix.needsUpdate = true;
    poolGlow.needsUpdate = true;
    poolTint.needsUpdate = true;

    for (const pupil of this.pupils) {
      pupil.position.x = pupil.userData.baseX + eyeShift.x * 0.5;
      pupil.position.z = pupil.userData.baseZ + eyeShift.z * 0.4;
    }
    return this.headPos;
  }
}
