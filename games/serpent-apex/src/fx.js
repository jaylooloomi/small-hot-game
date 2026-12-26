import * as THREE from 'three';

const ParticleShader = {
  vertexShader: /* glsl */`
    attribute vec3 aColor;
    attribute float aSize;
    attribute float aLife;
    uniform float uPixelRatio;
    varying vec3 vColor;
    varying float vLife;
    void main() {
      vColor = aColor;
      vLife = aLife;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = aSize * aLife * uPixelRatio * 220.0 / max(-mv.z, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    varying vec3 vColor;
    varying float vLife;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float core = exp(-d * d * 5.0);
      float halo = smoothstep(1.0, 0.0, d) * 0.35;
      float a = (core + halo) * vLife;
      gl_FragColor = vec4(vColor * a * 2.6, a);
    }
  `,
};

const ShockShader = {
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform vec3 uColor;
    uniform float uProgress;
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float r = uProgress;
      float ring = exp(-pow((d - r) * 11.0, 2.0));
      float inner = exp(-d * d * 9.0) * (1.0 - uProgress) * 0.35;
      float a = (ring + inner) * (1.0 - uProgress);
      gl_FragColor = vec4(uColor * a * 1.5, a);
    }
  `,
};

export class FX {
  constructor(scene, maxParticles = 1000) {
    this.scene = scene;
    this.max = maxParticles;
    this.cursor = 0;
    this.time = 0;

    this.pos = new Float32Array(maxParticles * 3);
    this.vel = new Float32Array(maxParticles * 3);
    this.col = new Float32Array(maxParticles * 3);
    this.size = new Float32Array(maxParticles);
    this.life = new Float32Array(maxParticles);
    this.decay = new Float32Array(maxParticles);
    this.gravity = new Float32Array(maxParticles);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('aLife', new THREE.BufferAttribute(this.life, 1));
    this.particleGeo = g;
    this.particles = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
        vertexShader: ParticleShader.vertexShader,
        fragmentShader: ParticleShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.particles.frustumCulled = false;
    scene.add(this.particles);

    this.shockwaves = [];
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(0x3ef0ff) }, uProgress: { value: 1 } },
        vertexShader: ShockShader.vertexShader,
        fragmentShader: ShockShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.12;
      m.visible = false;
      scene.add(m);
      this.shockwaves.push({ mesh: m, active: false, age: 0, duration: 0.7, radius: 4 });
    }
    this.shockCursor = 0;

    // 3D Slash Arcs for Blade Sever impacts!
    this.slashes = [];
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfff0a6,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(new THREE.RingGeometry(0.45, 1.0, 28, 1, -Math.PI * 0.42, Math.PI * 0.84), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.62;
      m.visible = false;
      scene.add(m);
      this.slashes.push({ mesh: m, active: false, age: 0, duration: 0.42, maxScale: 4.2 });
    }
    this.slashCursor = 0;

    this.popups = [];
  }

  emit(pos, color, count, opts = {}) {
    const c = color instanceof THREE.Color ? color : new THREE.Color(color);
    const speed = opts.speed ?? 4.5;
    const up = opts.up ?? 3.2;
    const size = opts.size ?? 0.26;
    const life = opts.life ?? 0.85;
    const spread = opts.spread ?? 0.18;
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * speed;
      this.pos[idx * 3] = pos.x + (Math.random() - 0.5) * spread;
      this.pos[idx * 3 + 1] = pos.y + (Math.random() - 0.5) * spread * 0.5;
      this.pos[idx * 3 + 2] = pos.z + (Math.random() - 0.5) * spread;
      this.vel[idx * 3] = Math.cos(a) * r;
      this.vel[idx * 3 + 1] = up * (0.35 + Math.random() * 0.9);
      this.vel[idx * 3 + 2] = Math.sin(a) * r;
      this.col[idx * 3] = c.r;
      this.col[idx * 3 + 1] = c.g;
      this.col[idx * 3 + 2] = c.b;
      this.size[idx] = size * (0.6 + Math.random() * 0.9);
      this.life[idx] = 1;
      this.decay[idx] = 1 / (life * (0.65 + Math.random() * 0.7));
      this.gravity[idx] = opts.gravity ?? 6.5;
    }
  }

  trail(pos, color, backDir) {
    const c = color instanceof THREE.Color ? color : new THREE.Color(color);
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.pos[idx * 3] = pos.x + (Math.random() - 0.5) * 0.35;
    this.pos[idx * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.15;
    this.pos[idx * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.35;
    this.vel[idx * 3] = backDir.x * (1.5 + Math.random() * 2) + (Math.random() - 0.5) * 1.2;
    this.vel[idx * 3 + 1] = 0.8 + Math.random() * 1.4;
    this.vel[idx * 3 + 2] = backDir.z * (1.5 + Math.random() * 2) + (Math.random() - 0.5) * 1.2;
    this.col[idx * 3] = c.r;
    this.col[idx * 3 + 1] = c.g;
    this.col[idx * 3 + 2] = c.b;
    this.size[idx] = 0.16 + Math.random() * 0.16;
    this.life[idx] = 1;
    this.decay[idx] = 2.6 + Math.random() * 1.4;
    this.gravity[idx] = 1.2;
  }

  shockwave(pos, color, radius = 4.5, duration = 0.65) {
    const s = this.shockwaves[this.shockCursor];
    this.shockCursor = (this.shockCursor + 1) % this.shockwaves.length;
    s.mesh.position.set(pos.x, 0.13, pos.z);
    s.mesh.material.uniforms.uColor.value.set(color);
    s.mesh.material.uniforms.uProgress.value = 0;
    s.mesh.scale.setScalar(radius * 2);
    s.mesh.visible = true;
    s.active = true;
    s.age = 0;
    s.duration = duration;
  }

  slashArc(pos, color = 0xffdc6b, scale = 4.4) {
    const s = this.slashes[this.slashCursor];
    this.slashCursor = (this.slashCursor + 1) % this.slashes.length;
    s.mesh.position.set(pos.x, 0.64, pos.z);
    s.mesh.rotation.z = (Math.random() - 0.5) * Math.PI * 2;
    s.mesh.material.color.set(color);
    s.mesh.material.opacity = 1;
    s.mesh.scale.setScalar(1.0);
    s.mesh.visible = true;
    s.active = true;
    s.age = 0;
    s.duration = 0.42;
    s.maxScale = scale;
  }

  popup(pos, text, color = '#7ef4ff', scale = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = 560;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 560, 128);
    ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.fillStyle = color;
    ctx.fillText(text, 280, 64);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.78;
    ctx.fillText(text, 280, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(pos.x, 1.75, pos.z);
    sprite.scale.set(4.1 * scale, 0.94 * scale, 1);
    this.scene.add(sprite);
    this.popups.push({ sprite, age: 0, duration: 1.1, baseScale: scale });
  }

  update(dt) {
    this.time += dt;
    let dirty = false;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      dirty = true;
      this.life[i] -= this.decay[i] * dt;
      if (this.life[i] <= 0) {
        this.life[i] = 0;
        this.size[i] = 0;
        continue;
      }
      const k = i * 3;
      this.vel[k + 1] -= this.gravity[i] * dt;
      const drag = Math.exp(-1.4 * dt);
      this.vel[k] *= drag;
      this.vel[k + 1] *= drag;
      this.vel[k + 2] *= drag;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
      if (this.pos[k + 1] < 0.1) {
        this.pos[k + 1] = 0.1;
        this.vel[k + 1] *= -0.35;
      }
    }
    if (dirty) {
      this.particleGeo.attributes.position.needsUpdate = true;
      this.particleGeo.attributes.aColor.needsUpdate = true;
      this.particleGeo.attributes.aSize.needsUpdate = true;
      this.particleGeo.attributes.aLife.needsUpdate = true;
    }

    for (const s of this.shockwaves) {
      if (!s.active) continue;
      s.age += dt;
      const p = s.age / s.duration;
      if (p >= 1) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        s.mesh.material.uniforms.uProgress.value = 1 - Math.pow(1 - p, 2);
      }
    }

    for (const sl of this.slashes) {
      if (!sl.active) continue;
      sl.age += dt;
      const p = sl.age / sl.duration;
      if (p >= 1) {
        sl.active = false;
        sl.mesh.visible = false;
      } else {
        const ease = 1 - Math.pow(1 - p, 3);
        sl.mesh.scale.setScalar(1.2 + ease * sl.maxScale);
        sl.mesh.rotation.z += dt * 4.5;
        sl.mesh.material.opacity = 1 - Math.pow(p, 1.6);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.age += dt;
      const t = p.age / p.duration;
      if (t >= 1) {
        this.scene.remove(p.sprite);
        p.sprite.material.map.dispose();
        p.sprite.material.dispose();
        this.popups.splice(i, 1);
      } else {
        p.sprite.position.y += dt * (1.8 - t * 0.8);
        p.sprite.material.opacity = 1 - Math.pow(t, 2.2);
        const s = p.baseScale * (0.85 + Math.min(1, t * 5) * 0.25);
        p.sprite.scale.set(4.1 * s, 0.94 * s, 1);
      }
    }
  }

  clear() {
    this.life.fill(0);
    this.size.fill(0);
    this.particleGeo.attributes.aLife.needsUpdate = true;
    this.particleGeo.attributes.aSize.needsUpdate = true;
    for (const s of this.shockwaves) {
      s.active = false;
      s.mesh.visible = false;
    }
    for (const sl of this.slashes) {
      sl.active = false;
      sl.mesh.visible = false;
    }
    for (const p of this.popups) {
      this.scene.remove(p.sprite);
      p.sprite.material.map.dispose();
      p.sprite.material.dispose();
    }
    this.popups.length = 0;
  }
}
