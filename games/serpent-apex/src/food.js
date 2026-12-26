import * as THREE from 'three';
import { CELL, FOOD_TYPES, GRID, PALETTE } from './config.js';

function gridWorld(gx, gz, out) {
  const half = (GRID - 1) * 0.5;
  return out.set((gx - half) * CELL, 0, (gz - half) * CELL);
}

function makeInstanced(geometry, material, count, extraAttrs = {}) {
  const g = geometry.clone();
  for (const [name, size] of Object.entries(extraAttrs)) {
    g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * size), size));
  }
  const mesh = new THREE.InstancedMesh(g, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

const PoolShader = {
  vertexShader: /* glsl */`
    attribute vec3 aTint;
    attribute float aGlow;
    varying vec2 vUv;
    varying vec3 vTint;
    varying float vGlow;
    void main() {
      vUv = uv;
      vTint = aTint;
      vGlow = aGlow;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vTint;
    varying float vGlow;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float a = exp(-d * d * 3.8) * (0.42 + 0.08 * sin(uTime * 4.0)) * vGlow;
      gl_FragColor = vec4(vTint * a * 2.0, a);
    }
  `,
};

const TimerShader = {
  vertexShader: /* glsl */`
    attribute vec3 aTint;
    attribute float aProgress;
    attribute float aVisible;
    varying vec2 vUv;
    varying vec3 vTint;
    varying float vProgress;
    varying float vVisible;
    void main() {
      vUv = uv;
      vTint = aTint;
      vProgress = aProgress;
      vVisible = aVisible;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vTint;
    varying float vProgress;
    varying float vVisible;
    void main() {
      if (vVisible < 0.5) discard;
      vec2 p = vUv - 0.5;
      float r = length(p) * 2.0;
      float ang = atan(p.y, p.x) / 6.2831853 + 0.5;
      float ring = smoothstep(0.018, 0.0, abs(r - 0.84));
      float arcMask = step(ang, vProgress);
      float pulse = 0.7 + 0.3 * sin(uTime * 8.0);
      float a = ring * arcMask * pulse;
      gl_FragColor = vec4(vTint * a * 2.4, a);
    }
  `,
};

export class FoodField {
  constructor(scene, maxFoods = 24) {
    this.max = maxFoods;
    this.time = 0;
    this.group = new THREE.Group();
    scene.add(this.group);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x0d2b3c,
      metalness: 0.35,
      roughness: 0.12,
      emissive: 0xffffff,
      emissiveIntensity: 1.2,
      flatShading: true,
    });
    coreMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aTint;\nvarying vec3 vTint;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = aTint;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vTint;');
    };
    coreMat.customProgramCacheKey = () => 'food-core-tint';

    const brightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.core = makeInstanced(new THREE.IcosahedronGeometry(CELL * 0.38, 0), coreMat, maxFoods, { aTint: 3 });
    this.inner = makeInstanced(new THREE.IcosahedronGeometry(CELL * 0.24, 1), brightMat, maxFoods);
    this.rings = makeInstanced(new THREE.TorusGeometry(CELL * 0.54, 0.03, 6, 32), brightMat, maxFoods * 2);
    this.shards = makeInstanced(new THREE.OctahedronGeometry(CELL * 0.08, 0), brightMat, maxFoods * 5);
    this.pool = makeInstanced(
      new THREE.PlaneGeometry(CELL * 3, CELL * 3),
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: PoolShader.vertexShader,
        fragmentShader: PoolShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      maxFoods,
      { aTint: 3, aGlow: 1 }
    );
    this.timer = makeInstanced(
      new THREE.PlaneGeometry(CELL * 2.3, CELL * 2.3),
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: TimerShader.vertexShader,
        fragmentShader: TimerShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      maxFoods,
      { aTint: 3, aProgress: 1, aVisible: 1 }
    );
    for (const m of [this.core, this.inner, this.rings, this.shards, this.pool, this.timer]) {
      this.group.add(m);
    }

    this._mat = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._pos = new THREE.Vector3();
    this._scale = new THREE.Vector3();
    this._euler = new THREE.Euler();
    this._col = new THREE.Color();
    this._tmp = new THREE.Vector3();
  }

  update(dt, foods) {
    this.time += dt;
    const t = this.time;
    const n = Math.min(foods.length, this.max);
    this.core.count = n;
    this.inner.count = n;
    this.rings.count = n * 2;
    this.shards.count = n * 5;
    this.pool.count = n;
    this.timer.count = n;

    const coreTint = this.core.geometry.getAttribute('aTint');
    const poolTint = this.pool.geometry.getAttribute('aTint');
    const poolGlow = this.pool.geometry.getAttribute('aGlow');
    const timerTint = this.timer.geometry.getAttribute('aTint');
    const timerProgress = this.timer.geometry.getAttribute('aProgress');
    const timerVisible = this.timer.geometry.getAttribute('aVisible');

    for (let i = 0; i < n; i++) {
      const f = foods[i];
      const def = FOOD_TYPES[f.type] || FOOD_TYPES.energy;
      const c = this._col.setHex(f.colorOverride ?? def.color);
      const spawn = THREE.MathUtils.smoothstep(f.age, 0, 0.42);
      const pulse = 1 + Math.sin(t * 4.2) * 0.06;
      const scale = spawn * pulse * (def.radius / 0.42);
      gridWorld(f.x, f.z, this._pos);
      const lev = CELL * 0.55 + Math.sin(t * 2.5 + i) * 0.13;

      this._euler.set(t * 0.45, t * 0.9, 0);
      this._q.setFromEuler(this._euler);
      this._scale.setScalar(scale);
      this._mat.compose(this._tmp.set(this._pos.x, lev, this._pos.z), this._q, this._scale);
      this.core.setMatrixAt(i, this._mat);
      this.core.setColorAt(i, c);
      coreTint.setXYZ(i, c.r, c.g, c.b);

      this._euler.set(0, -t * 1.6, 0);
      this._q.setFromEuler(this._euler);
      this._scale.setScalar(spawn * (def.radius / 0.42));
      this._mat.compose(this._tmp.set(this._pos.x, lev, this._pos.z), this._q, this._scale);
      this.inner.setMatrixAt(i, this._mat);
      this.inner.setColorAt(i, c);

      for (let r = 0; r < 2; r++) {
        const idx = i * 2 + r;
        this._q.setFromEuler(this._euler.set(r === 0 ? 0.7 + Math.sin(t * 0.8) * 0.25 : -0.6, r * 0.9 - (r === 0 ? 0 : t * 1.1), r === 0 ? t * 1.4 : t * 0.6));
        this._scale.setScalar(spawn);
        this._mat.compose(this._tmp.set(this._pos.x, lev, this._pos.z), this._q, this._scale);
        this.rings.setMatrixAt(idx, this._mat);
        this.rings.setColorAt(idx, c);
      }

      for (let s = 0; s < 5; s++) {
        const idx = i * 5 + s;
        const phase = (s / 5) * Math.PI * 2;
        const a = phase + t * 0.85;
        const rad = CELL * (0.62 + Math.sin(t * 2 + phase) * 0.06);
        this._pos2 = this._tmp.set(this._pos.x + Math.cos(a) * rad, lev + Math.sin(t * 2.3 + phase * 2) * 0.2, this._pos.z + Math.sin(a) * rad);
        this._q.setFromEuler(this._euler.set(t * 2, t * 1.5, 0));
        this._scale.setScalar(spawn);
        this._mat.compose(this._pos2, this._q, this._scale);
        this.shards.setMatrixAt(idx, this._mat);
        this.shards.setColorAt(idx, c);
      }

      this._q.identity();
      this._scale.set(1, 1, 1);
      this._mat.compose(this._tmp.set(this._pos.x, 0.088, this._pos.z), this._q, this._scale);
      this.pool.setMatrixAt(i, this._mat);
      poolTint.setXYZ(i, c.r, c.g, c.b);
      poolGlow.setX(i, 1);

      this._mat.compose(this._tmp.set(this._pos.x, 0.095, this._pos.z), this._q, this._scale);
      this.timer.setMatrixAt(i, this._mat);
      timerTint.setXYZ(i, c.r, c.g, c.b);
      timerProgress.setX(i, f.maxLife > 0 ? Math.max(0, f.life / f.maxLife) : 0);
      timerVisible.setX(i, f.maxLife > 0 ? 1 : 0);
    }

    for (const m of [this.core, this.inner, this.rings, this.shards, this.pool, this.timer]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    coreTint.needsUpdate = true;
    poolTint.needsUpdate = true;
    poolGlow.needsUpdate = true;
    timerTint.needsUpdate = true;
    timerProgress.needsUpdate = true;
    timerVisible.needsUpdate = true;
    this.pool.material.uniforms.uTime.value = t;
    this.timer.material.uniforms.uTime.value = t;
  }
}

const CRYSTAL_GEO = new THREE.CylinderGeometry(CELL * 0.06, CELL * 0.42, CELL * 1.25, 6, 1);
const WARNING_GEO = new THREE.RingGeometry(CELL * 0.3, CELL * 0.46, 6);
const SHARD_CAP_GEO = new THREE.ConeGeometry(CELL * 0.14, CELL * 0.35, 6);

export class ObstacleView {
  constructor(scene) {
    this.scene = scene;
    this.items = new Map();
    this.time = 0;
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x160f24,
      metalness: 0.7,
      roughness: 0.2,
      clearcoat: 1,
      emissive: 0xff5a3c,
      emissiveIntensity: 0.7,
      flatShading: true,
    });
    this.edgeMat = new THREE.MeshBasicMaterial({ color: 0xff6a4a });
    this.warnMat = new THREE.MeshBasicMaterial({
      color: 0xff5a3c,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  create(x, z) {
    const g = new THREE.Group();
    const half = (GRID - 1) * 0.5;
    g.position.set((x - half) * CELL, 0, (z - half) * CELL);

    const crystal = new THREE.Mesh(CRYSTAL_GEO, this.bodyMat);
    crystal.position.y = CELL * 0.625;
    g.add(crystal);
    const cap = new THREE.Mesh(SHARD_CAP_GEO, this.edgeMat);
    cap.position.y = CELL * 1.36;
    g.add(cap);
    const warnMat = this.warnMat.clone();
    const warn = new THREE.Mesh(WARNING_GEO, warnMat);
    warn.rotation.x = -Math.PI / 2;
    warn.position.y = 0.11;
    g.add(warn);

    this.scene.add(g);
    return { group: g, crystal, cap, warn, warnMat, solid: false };
  }

  update(dt, obstacles) {
    this.time += dt;
    const alive = new Set();
    for (const o of obstacles) {
      const key = `${o.x},${o.z}`;
      alive.add(key);
      let item = this.items.get(key);
      if (!item) {
        item = this.create(o.x, o.z);
        this.items.set(key, item);
      }
      const solid = o.age >= 1.5;
      if (!solid) {
        const t = Math.min(1, o.age / 1.5);
        item.group.scale.set(1, 0.08 + t * 0.08, 1);
        item.warn.scale.setScalar(0.6 + t * 0.9);
        item.warn.rotation.z = this.time * 1.6;
        item.warnMat.opacity = 0.35 + 0.5 * Math.abs(Math.sin(this.time * 9));
        item.cap.visible = false;
      } else {
        if (!item.solid) item.solid = true;
        const rise = THREE.MathUtils.smoothstep(o.age - 1.5, 0, 0.35);
        item.group.scale.set(0.7 + rise * 0.3, 0.16 + rise * 0.84, 0.7 + rise * 0.3);
        item.warn.visible = rise < 0.99;
        item.warn.scale.setScalar(1 + rise * 1.5);
        item.warnMat.opacity = (1 - rise) * 0.6;
        item.cap.visible = rise > 0.6;
        item.crystal.rotation.y = Math.sin(this.time * 0.7 + o.x) * 0.06;
      }
    }
    for (const [key, item] of this.items) {
      if (!alive.has(key)) {
        this.scene.remove(item.group);
        item.warnMat.dispose();
        this.items.delete(key);
      }
    }
  }

  clear() {
    for (const item of this.items.values()) {
      this.scene.remove(item.group);
      item.warnMat.dispose();
    }
    this.items.clear();
  }
}
