import * as THREE from 'three';
import { CELL, FOOD_TYPES, GRID, PALETTE } from './config.js';
import { gridToWorld } from './path.js';

const TimerShader = {
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform vec3 uColor;
    uniform float uProgress;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec2 p = vUv - 0.5;
      float r = length(p) * 2.0;
      float ang = atan(p.y, p.x) / 6.2831853 + 0.5;
      float ring = smoothstep(0.018, 0.0, abs(r - 0.84));
      float active = step(ang, uProgress);
      float pulse = 0.7 + 0.3 * sin(uTime * 8.0);
      float a = ring * active * pulse;
      gl_FragColor = vec4(uColor * a * 2.4, a);
    }
  `,
};

const PoolShader = {
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform vec3 uColor;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float a = exp(-d * d * 3.8) * (0.42 + 0.08 * sin(uTime * 4.0));
      gl_FragColor = vec4(uColor * a * 2.0, a);
    }
  `,
};

export class FoodView {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.time = 0;
    this.currentType = null;

    this.coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d2b3c,
      metalness: 0.35,
      roughness: 0.12,
      transmission: 0.25,
      thickness: 0.8,
      clearcoat: 1,
      emissive: PALETTE.cyan,
      emissiveIntensity: 1.2,
      flatShading: true,
    });
    this.innerMat = new THREE.MeshBasicMaterial({ color: PALETTE.cyan });
    this.ringMat = new THREE.MeshBasicMaterial({ color: PALETTE.cyan });
    this.shardMat = new THREE.MeshBasicMaterial({ color: PALETTE.cyan });

    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(CELL * 0.38, 0), this.coreMat);
    this.core.castShadow = true;
    this.group.add(this.core);

    this.inner = new THREE.Mesh(new THREE.IcosahedronGeometry(CELL * 0.24, 1), this.innerMat);
    this.group.add(this.inner);

    this.rings = [];
    for (let i = 0; i < 2; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(CELL * (0.54 + i * 0.14), 0.03, 8, 48), this.ringMat);
      r.rotation.set(i === 0 ? 0.7 : -0.6, i * 0.9, 0.3);
      this.group.add(r);
      this.rings.push(r);
    }

    this.shards = [];
    const shardGeo = new THREE.OctahedronGeometry(CELL * 0.08, 0);
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(shardGeo, this.shardMat);
      s.userData.phase = (i / 5) * Math.PI * 2;
      this.group.add(s);
      this.shards.push(s);
    }

    this.pool = new THREE.Mesh(
      new THREE.PlaneGeometry(CELL * 3, CELL * 3),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(PALETTE.cyan) }, uTime: { value: 0 } },
        vertexShader: PoolShader.vertexShader,
        fragmentShader: PoolShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.pool.rotation.x = -Math.PI / 2;
    this.pool.position.y = 0.088;
    this.group.add(this.pool);

    this.timer = new THREE.Mesh(
      new THREE.PlaneGeometry(CELL * 2.3, CELL * 2.3),
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(PALETTE.gold) },
          uProgress: { value: 1 },
          uTime: { value: 0 },
        },
        vertexShader: TimerShader.vertexShader,
        fragmentShader: TimerShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.timer.rotation.x = -Math.PI / 2;
    this.timer.position.y = 0.095;
    this.group.add(this.timer);

    this.group.visible = false;
  }

  setType(type) {
    if (this.currentType === type) return;
    this.currentType = type;
    const def = FOOD_TYPES[type] || FOOD_TYPES.energy;
    const c = new THREE.Color(def.color);
    const e = new THREE.Color(def.emissive);
    this.coreMat.emissive.copy(e);
    this.innerMat.color.copy(c);
    this.ringMat.color.copy(c);
    this.shardMat.color.copy(c);
    this.pool.material.uniforms.uColor.value.copy(c);
    this.timer.material.uniforms.uColor.value.copy(c);
    const scale = def.radius / 0.42;
  }

  update(dt, food) {
    this.time += dt;
    const t = this.time;
    if (!food) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    this.setType(food.type);
    const def = FOOD_TYPES[food.type];
    const p = gridToWorld(food.x, food.z, GRID, CELL);
    this.group.position.set(p.x, 0, p.z);

    const spawn = THREE.MathUtils.smoothstep(food.age, 0, 0.42);
    const pulse = 1 + Math.sin(t * 4.2) * 0.06;
    this.core.scale.setScalar(spawn * pulse * (def.radius / 0.42));
    this.inner.scale.setScalar(spawn * (def.radius / 0.42));
    this.core.rotation.y = t * 0.9;
    this.core.rotation.x = t * 0.45;
    this.inner.rotation.y = -t * 1.6;
    this.coreMat.emissiveIntensity = 1.6 + Math.sin(t * 5) * 0.45 + (food.type === 'prism' ? 1.0 : 0);

    const lev = CELL * 0.55 + Math.sin(t * 2.5) * 0.13;
    this.core.position.y = lev;
    this.inner.position.y = lev;

    this.rings[0].position.y = lev;
    this.rings[0].rotation.z = t * 1.4;
    this.rings[0].rotation.x = 0.7 + Math.sin(t * 0.8) * 0.25;
    this.rings[1].position.y = lev;
    this.rings[1].rotation.y = -t * 1.1;
    this.rings[1].rotation.z = t * 0.6;
    this.rings[0].scale.setScalar(spawn);
    this.rings[1].scale.setScalar(spawn);

    for (const s of this.shards) {
      const a = s.userData.phase + t * 0.85;
      const r = CELL * (0.62 + Math.sin(t * 2 + s.userData.phase) * 0.06);
      s.position.set(Math.cos(a) * r, lev + Math.sin(t * 2.3 + s.userData.phase * 2) * 0.2, Math.sin(a) * r);
      s.rotation.set(t * 2, t * 1.5, 0);
      s.scale.setScalar(spawn);
    }

    this.pool.material.uniforms.uTime.value = t;
    this.timer.material.uniforms.uTime.value = t;
    this.timer.visible = food.maxLife > 0;
    if (food.maxLife > 0) {
      this.timer.material.uniforms.uProgress.value = Math.max(0, food.life / food.maxLife);
    }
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
    this.edgeMat = new THREE.MeshBasicMaterial({ color: 0xff6a4a, toneMapped: false });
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
    const p = gridToWorld(x, z, GRID, CELL);
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);

    const crystal = new THREE.Mesh(CRYSTAL_GEO, this.bodyMat);
    crystal.position.y = CELL * 0.625;
    crystal.castShadow = true;
    g.add(crystal);

    const cap = new THREE.Mesh(SHARD_CAP_GEO, this.edgeMat);
    cap.position.y = CELL * 1.36;
    g.add(cap);

    const warn = new THREE.Mesh(WARNING_GEO, this.warnMat);
    warn.rotation.x = -Math.PI / 2;
    warn.position.y = 0.11;
    g.add(warn);

    this.scene.add(g);
    return { group: g, crystal, cap, warn, solid: false };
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
        this.items.delete(key);
      }
    }
  }

  clear() {
    for (const item of this.items.values()) this.scene.remove(item.group);
    this.items.clear();
  }
}
