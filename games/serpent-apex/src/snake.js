import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CELL, GRID, PALETTE } from './config.js';
import { PathSampler, gridToWorld } from './path.js';

const MAX_SEGMENTS = 240;
const FINS_PER_SEG = 2;

const GlowPoolShader = {
  uniforms: {
    uTime: { value: 0 },
  },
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
      vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */`
    uniform float uTime;
    varying vec2 vUv;
    varying float vGlow;
    varying vec3 vTint;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float a = exp(-d * d * 4.5) * 0.28 * vGlow;
      gl_FragColor = vec4(vTint * a * 2.2, a);
    }
  `,
};

function injectInstancedGlow(material, mode) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aGlow;\nattribute vec3 aTint;\nvarying float vGlow;\nvarying vec3 vTint;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlow = aGlow;\nvTint = aTint;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vGlow;\nvarying vec3 vTint;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= vTint;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= ${mode === 'basic' ? 'vTint * vGlow' : 'vGlow'};`);
  };
  material.customProgramCacheKey = () => 'instanced-glow-' + mode;
  return material;
}

function makeInstanced(geometry, material, count) {
  const g = geometry.clone();
  g.setAttribute('aGlow', new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
  g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
  const mesh = new THREE.InstancedMesh(g, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

const DEFAULT_PALETTE = {
  base: PALETTE.cyan,
  tail: 0x2368ff,
  shell: 0x1f3b5c,
  emissive: 0x0c6298,
};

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

    this._pos = new THREE.Vector3();
    this._tan = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
    this._mat = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._qr = new THREE.Quaternion();
    this._scale = new THREE.Vector3();
    this._zAxis = new THREE.Vector3(0, 0, 1);

    this.shellMat = injectInstancedGlow(
      new THREE.MeshPhysicalMaterial({
        color: this.palette.shell,
        metalness: 0.88,
        roughness: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        emissive: this.palette.emissive,
        emissiveIntensity: 1.15,
      }),
      'standard'
    );
    this.shellGeo = new RoundedBoxGeometry(CELL * 0.76, CELL * 0.54, CELL * 0.94, 4, CELL * 0.18);
    this.shell = makeInstanced(this.shellGeo, this.shellMat, MAX_SEGMENTS);
    this.shell.castShadow = shadows;
    this.shell.receiveShadow = shadows;
    this.group.add(this.shell);

    this.spineMat = injectInstancedGlow(
      new THREE.MeshStandardMaterial({
        color: 0x061a2a,
        metalness: 0.4,
        roughness: 0.5,
        emissive: this.palette.base,
        emissiveIntensity: 1.5,
      }),
      'basic'
    );
    this.spineGeo = new RoundedBoxGeometry(CELL * 0.14, CELL * 0.1, CELL * 0.68, 2, CELL * 0.04);
    this.spine = makeInstanced(this.spineGeo, this.spineMat, MAX_SEGMENTS);
    this.group.add(this.spine);

    this.finMat = injectInstancedGlow(
      new THREE.MeshStandardMaterial({
        color: 0x0e2038,
        metalness: 0.85,
        roughness: 0.25,
        emissive: 0x2f8bff,
        emissiveIntensity: 1.3,
      }),
      'standard'
    );
    this.finGeo = new RoundedBoxGeometry(CELL * 0.2, CELL * 0.05, CELL * 0.52, 2, CELL * 0.02);
    this.fins = makeInstanced(this.finGeo, this.finMat, MAX_SEGMENTS * FINS_PER_SEG);
    this.group.add(this.fins);

    this.poolMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(GlowPoolShader.uniforms),
      vertexShader: GlowPoolShader.vertexShader,
      fragmentShader: GlowPoolShader.fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.poolGeo = new THREE.PlaneGeometry(CELL * 1.9, CELL * 1.9);
    this.pools = makeInstanced(this.poolGeo, this.poolMat, MAX_SEGMENTS);
    this.group.add(this.pools);

    this.head = this.buildHead();
    this.group.add(this.head);

    this.headPos = new THREE.Vector3();
    this.headForward = new THREE.Vector3(0, 0, 1);
    this.headVisible = true;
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

    const skull = new THREE.Mesh(new RoundedBoxGeometry(CELL * 0.84, CELL * 0.58, CELL * 0.9, 4, CELL * 0.22), shellMat);
    skull.position.set(0, CELL * 0.34, 0);
    skull.castShadow = this.shadows;
    g.add(skull);

    const snout = new THREE.Mesh(new RoundedBoxGeometry(CELL * 0.56, CELL * 0.34, CELL * 0.44, 3, CELL * 0.12), shellMat);
    snout.position.set(0, CELL * 0.3, CELL * 0.5);
    snout.castShadow = this.shadows;
    g.add(snout);

    const crest = new THREE.Mesh(
      new THREE.ConeGeometry(CELL * 0.13, CELL * 0.58, 4),
      trimMat
    );
    crest.rotation.x = -0.35;
    crest.position.set(0, CELL * 0.68, -CELL * 0.16);
    g.add(crest);

    const visor = new THREE.Mesh(new RoundedBoxGeometry(CELL * 0.62, CELL * 0.1, CELL * 0.09, 2, CELL * 0.03), glowMat);
    visor.position.set(0, CELL * 0.38, CELL * 0.68);
    g.add(visor);

    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0x9bf6ff });
    const irisMat = new THREE.MeshBasicMaterial({ color: 0x021018 });
    this.pupils = [];
    for (const s of [-1, 1]) {
      const socket = new THREE.Mesh(new RoundedBoxGeometry(CELL * 0.2, CELL * 0.2, CELL * 0.24, 3, CELL * 0.07), trimMat);
      socket.position.set(s * CELL * 0.31, CELL * 0.43, CELL * 0.36);
      g.add(socket);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(CELL * 0.085, 16, 12), eyeWhiteMat);
      eye.position.set(s * CELL * 0.34, CELL * 0.44, CELL * 0.44);
      g.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(CELL * 0.042, 12, 10), irisMat);
      pupil.position.set(s * CELL * 0.36, CELL * 0.44, CELL * 0.51);
      pupil.userData.baseX = pupil.position.x;
      pupil.userData.baseZ = pupil.position.z;
      g.add(pupil);
      this.pupils.push(pupil);

      const horn = new THREE.Mesh(new THREE.ConeGeometry(CELL * 0.075, CELL * 0.55, 6), trimMat);
      horn.rotation.x = -0.85;
      horn.rotation.z = s * 0.22;
      horn.position.set(s * CELL * 0.24, CELL * 0.62, -CELL * 0.36);
      g.add(horn);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(CELL * 0.045, 10, 8), glowMat);
      tip.position.set(s * CELL * 0.28, CELL * 0.77, -CELL * 0.57);
      g.add(tip);
    }

    this.jaw = new THREE.Group();
    this.jaw.position.set(0, CELL * 0.2, CELL * 0.34);
    const jawPlate = new THREE.Mesh(new RoundedBoxGeometry(CELL * 0.48, CELL * 0.11, CELL * 0.44, 2, CELL * 0.04), trimMat);
    jawPlate.position.set(0, 0, CELL * 0.16);
    this.jaw.add(jawPlate);
    const fangMat = new THREE.MeshBasicMaterial({ color: 0xdff9ff });
    for (const s of [-1, 1]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(CELL * 0.035, CELL * 0.16, 5), fangMat);
      fang.position.set(s * CELL * 0.18, CELL * 0.1, CELL * 0.28);
      this.jaw.add(fang);
    }
    g.add(this.jaw);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(CELL * 0.34, CELL * 0.035, 8, 28), glowMat);
    collar.position.set(0, CELL * 0.32, -CELL * 0.4);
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
  }

  update(dt, player, foods, wrap, status) {
    this.time += dt;
    this.eatFlash = Math.max(0, this.eatFlash - dt * 2.2);
    this.deathFlash = player.alive ? Math.max(0, this.deathFlash - dt * 1.2) : Math.min(1, this.deathFlash + dt * 2.4);
    this.jawOpen = Math.max(0, this.jawOpen - dt * 4.2);

    const cells = player.cells;
    const n = Math.min(cells.length, MAX_SEGMENTS);
    if (n === 0) return null;

    this.sampler.build(cells, player.dir, null, wrap);
    const p = player.progress;

    const boost = player.boosting ? 1 : 0;
    const prism = player.overclockTimer > 0 ? 1 : 0;
    const baseColor = new THREE.Color(prism ? PALETTE.magenta : boost ? PALETTE.gold : this.palette.base);
    const tailColor = new THREE.Color(prism ? 0x9b3fff : boost ? 0xff6a2a : this.palette.tail);
    const tmpColor = new THREE.Color();
    const tint = new THREE.Color();

    this.headGlowMat.color.copy(baseColor).multiplyScalar(0.95 + boost * 0.45 + this.eatFlash * 0.6);
    this.headTrimMat.emissive.copy(baseColor).multiplyScalar(0.55 + boost * 0.3);
    this.headPool.material.uniforms.uColor.value.copy(baseColor);
    this.headPool.material.uniforms.uGlow.value = 0.75 + boost * 0.45 + this.eatFlash * 0.6;

    this.jaw.rotation.x = -this.jawOpen * 0.55;
    const eyeShift = new THREE.Vector3();
    if (foods && foods.length && status === 'playing') {
      let closest = null;
      let best = Infinity;
      for (const f of foods) {
        const w = gridToWorld(f.x, f.z, GRID, CELL);
        const d = w.distanceToSquared(this.head.position);
        if (d < best) { best = d; closest = w; }
      }
      if (closest) eyeShift.subVectors(closest, this.head.position).setY(0).normalize().multiplyScalar(CELL * 0.022);
    }

    const shellGlow = this.shell.geometry.getAttribute('aGlow');
    const shellTint = this.shell.geometry.getAttribute('aTint');
    const spineGlow = this.spine.geometry.getAttribute('aGlow');
    const spineTint = this.spine.geometry.getAttribute('aTint');
    const finGlow = this.fins.geometry.getAttribute('aGlow');
    const finTint = this.fins.geometry.getAttribute('aTint');
    const poolGlow = this.pools.geometry.getAttribute('aGlow');
    const poolTint = this.pools.geometry.getAttribute('aTint');

    for (let i = 0; i < n; i++) {
      const d = this.sampler.segmentDistance(i, p);
      const info = this.sampler.sample(d, this._pos, this._tan);
      this._fwd.copy(this._tan).negate();
      const wave = 0.5 + 0.5 * Math.sin(this.time * (6.5 + boost * 8) - i * 0.52);
      const eatWave = Math.exp(-Math.pow(i - (1 - this.eatFlash) * Math.min(n, 18), 2) * 0.18) * this.eatFlash;
      const frac = n > 1 ? i / (n - 1) : 0;
      let taper = 1;
      if (frac > 0.68) taper = 1 - 0.52 * Math.pow((frac - 0.68) / 0.32, 1.25);
      const fade = info.fade * (1 - this.deathFlash * 0.65);
      const scaleBase = taper * fade;

      this._right.crossVectors(new THREE.Vector3(0, 1, 0), this._fwd).normalize();
      this._up.crossVectors(this._fwd, this._right).normalize();
      this._mat.makeBasis(this._right, this._up, this._fwd);
      this._q.setFromRotationMatrix(this._mat);
      const bank = THREE.MathUtils.clamp(info.turn * 0.38, -0.28, 0.28);
      this._qr.setFromAxisAngle(this._zAxis, bank);
      this._q.multiply(this._qr);

      const bob = Math.sin(this.time * 4.0 - i * 0.45) * 0.025;
      const pulse = 1 + wave * 0.035 + eatWave * 0.12;
      this._scale.set(scaleBase * pulse, scaleBase * (1 + eatWave * 0.18), scaleBase * (1 + wave * 0.025));
      this._pos.y = CELL * 0.32 + bob + eatWave * 0.12;
      this._mat.compose(this._pos, this._q, this._scale);

      this.shell.setMatrixAt(i, this._mat);
      tmpColor.lerpColors(baseColor, tailColor, frac * 0.8);
      tint.setRGB(0.65 + tmpColor.r * 0.45, 0.65 + tmpColor.g * 0.45, 0.7 + tmpColor.b * 0.45);
      shellGlow.setX(i, (0.32 + wave * 0.3 + boost * 0.5 + eatWave * 1.2) * fade);
      shellTint.setXYZ(i, tint.r, tint.g, tint.b);

      this._pos.y += CELL * 0.28 * scaleBase;
      this._scale.set(scaleBase * (1 + eatWave * 0.15), scaleBase, scaleBase);
      this._mat.compose(this._pos, this._q, this._scale);
      this.spine.setMatrixAt(i, this._mat);
      spineGlow.setX(i, (0.5 + wave * 0.55 + boost * 0.9 + eatWave * 1.6) * fade);
      spineTint.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);

      for (let f = 0; f < FINS_PER_SEG; f++) {
        const s = f === 0 ? -1 : 1;
        this._pos.y = CELL * 0.33 + bob;
        this._pos.addScaledVector(this._right, s * CELL * 0.39 * scaleBase);
        this._qr.setFromAxisAngle(this._zAxis, s * (0.34 + wave * 0.08));
        const fq = this._q.clone().multiply(this._qr);
        this._scale.set(scaleBase, scaleBase, scaleBase * (1 - frac * 0.3));
        this._mat.compose(this._pos, fq, this._scale);
        this.fins.setMatrixAt(i * FINS_PER_SEG + f, this._mat);
        finGlow.setX(i * FINS_PER_SEG + f, (0.45 + wave * 0.5 + boost * 1.1 + eatWave * 1.5) * fade);
        finTint.setXYZ(i * FINS_PER_SEG + f, tmpColor.r, tmpColor.g, tmpColor.b);
      }

      const poolPoint = this._pos2 || (this._pos2 = new THREE.Vector3());
      this.sampler.sample(d, poolPoint, this._tan);
      this._pos.set(poolPoint.x, 0.085, poolPoint.z);
      this._q.identity();
      this._scale.set(scaleBase * (0.9 + boost * 0.35), 1, scaleBase * (0.9 + boost * 0.35));
      this._mat.compose(this._pos, this._q, this._scale);
      this.pools.setMatrixAt(i, this._mat);
      poolGlow.setX(i, (0.55 + wave * 0.35 + boost * 0.9) * fade);
      poolTint.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
    }

    this.shell.count = n;
    this.spine.count = n;
    this.fins.count = n * FINS_PER_SEG;
    this.pools.count = n;
    this.shell.instanceMatrix.needsUpdate = true;
    this.spine.instanceMatrix.needsUpdate = true;
    this.fins.instanceMatrix.needsUpdate = true;
    this.pools.instanceMatrix.needsUpdate = true;
    shellGlow.needsUpdate = true;
    shellTint.needsUpdate = true;
    spineGlow.needsUpdate = true;
    spineTint.needsUpdate = true;
    finGlow.needsUpdate = true;
    finTint.needsUpdate = true;
    poolGlow.needsUpdate = true;
    poolTint.needsUpdate = true;
    this.poolMat.uniforms.uTime.value = this.time;

    const headInfo = this.sampler.sample(this.sampler.segmentDistance(0, p), this._pos, this._tan);
    this.headForward.copy(this._tan).negate().normalize();
    this.headPos.copy(this._pos);
    this.headPos.y = CELL * 0.34 + Math.sin(this.time * 4.0) * 0.03 + this.jawOpen * 0.06;
    this.head.position.copy(this.headPos);
    const look = this._pos2 || (this._pos2 = new THREE.Vector3());
    look.copy(this.headPos).add(this.headForward);
    this.head.lookAt(look);
    this.head.rotateZ(THREE.MathUtils.clamp(headInfo.turn * 0.5, -0.35, 0.35));
    const hs = headInfo.fade * (1 - this.deathFlash * 0.25);
    this.head.scale.setScalar(Math.max(0.001, hs * (1 + this.jawOpen * 0.08)));

    for (const pupil of this.pupils) {
      pupil.position.x = pupil.userData.baseX + eyeShift.x * 0.5;
      pupil.position.z = pupil.userData.baseZ + eyeShift.z * 0.4;
    }

    return this.headPos;
  }
}
