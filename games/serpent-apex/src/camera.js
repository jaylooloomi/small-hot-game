import * as THREE from 'three';
import { ARENA } from './config.js';

export class CameraRig {
  constructor(domElement) {
    this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 420);
    this.mode = 'dynamic';
    this.currentPos = new THREE.Vector3(0, ARENA * 0.75, ARENA * 0.7);
    this.currentTarget = new THREE.Vector3(0, 0, 0);
    this.camera.position.copy(this.currentPos);

    this.orbitAngle = 0.7;
    this.orbitRadius = ARENA * 0.92;
    this.orbitHeight = ARENA * 0.68;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.userZoom = 1;

    this.desiredPos = new THREE.Vector3();
    this.desiredTarget = new THREE.Vector3();

    domElement.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    window.addEventListener('pointerup', () => { this.dragging = false; });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.orbitAngle -= dx * 0.006;
      this.orbitHeight = THREE.MathUtils.clamp(this.orbitHeight + dy * 0.045, 6, ARENA * 1.7);
    });
    domElement.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.userZoom = THREE.MathUtils.clamp(this.userZoom + e.deltaY * 0.0008, 0.65, 1.55);
    }, { passive: false });
  }

  setMode(mode) {
    if (['dynamic', 'tactical', 'orbit'].includes(mode)) this.mode = mode;
  }

  cycleMode() {
    const order = ['dynamic', 'tactical', 'orbit'];
    this.setMode(order[(order.indexOf(this.mode) + 1) % order.length]);
    return this.mode;
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  update(dt, game, headPositions, time, shake) {
    const t = time;
    const headPos = headPositions[0] || new THREE.Vector3();
    const yaw = game.status === 'menu' ? 0 : (game.tableYaw || 0);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const spinLift = game.spinPhase === 'spinning'
      ? Math.sin(Math.min(1, game.spinAnimElapsed / Math.max(0.01, game.spinAnimDuration)) * Math.PI) * ARENA * 0.16
      : 0;

    if (game.status === 'menu') {
      const a = t * 0.11 + 0.6;
      this.desiredPos.set(Math.cos(a) * ARENA * 0.9, ARENA * (0.62 + Math.sin(t * 0.23) * 0.05), Math.sin(a) * ARENA * 0.9);
      this.desiredTarget.set(0, 0.2, 0);
    } else if (this.mode === 'tactical') {
      const [hy, hz] = game.versus ? [1.6, 0.28] : [1.32, 0.26];
      const oz = ARENA * hz * this.userZoom;
      this.desiredPos.set(oz * sinY, ARENA * hy * this.userZoom + spinLift, oz * cosY);
      this.desiredTarget.set(0, 0, 0);
    } else if (this.mode === 'orbit') {
      if (!this.dragging) this.orbitAngle += dt * 0.08;
      const ang = this.orbitAngle + yaw;
      this.desiredPos.set(
        Math.cos(ang) * this.orbitRadius * this.userZoom,
        this.orbitHeight * this.userZoom + spinLift,
        Math.sin(ang) * this.orbitRadius * this.userZoom
      );
      this.desiredTarget.set(0, 0, 0);
    } else if (game.versus) {
      const alive = headPositions.filter(Boolean);
      let mx = 0, mz = 0;
      for (const h of alive) { mx += h.x; mz += h.z; }
      if (alive.length) { mx /= alive.length; mz /= alive.length; }
      // Restore iconic ~47° 2.5D/3D angled perspective, rotated cleanly by game.tableYaw when Spin item triggers
      const shiftZ = ARENA * 0.04;
      const tx = mx * 0.08 + shiftZ * sinY;
      const tz = mz * 0.08 + shiftZ * cosY;
      const ox = mx * 0.04;
      const oz = ARENA * 0.92 * this.userZoom;
      this.desiredTarget.set(tx, 0.25, tz);
      this.desiredPos.set(
        tx + ox * cosY + oz * sinY,
        ARENA * 0.98 * this.userZoom + spinLift,
        tz - ox * sinY + oz * cosY
      );
    } else {
      const follow = 0.4;
      const tx = headPos.x * follow;
      const tz = headPos.z * follow;
      const ox = headPos.x * 0.2 - tx;
      const oz = ARENA * 0.62 * this.userZoom;
      this.desiredTarget.set(tx, 0.1, tz);
      this.desiredPos.set(
        tx + ox * cosY + oz * sinY,
        ARENA * 0.78 * this.userZoom + spinLift,
        tz - ox * sinY + oz * cosY
      );
    }

    const lerp = game.spinPhase === 'spinning'
      ? 1
      : 1 - Math.exp(-dt * (game.status === 'menu' ? 1.6 : game.spinPhase === 'reacting' ? 12 : 3.4));
    this.currentPos.lerp(this.desiredPos, lerp);
    this.currentTarget.lerp(this.desiredTarget, lerp);

    let sx = 0, sy = 0, sz = 0;
    if (shake > 0.001) {
      const s = shake * 0.42;
      sx = (Math.random() - 0.5) * s;
      sy = (Math.random() - 0.5) * s;
      sz = (Math.random() - 0.5) * s;
    }

    this.camera.position.set(this.currentPos.x + sx, this.currentPos.y + sy, this.currentPos.z + sz);
    this.camera.lookAt(this.currentTarget);

    const targetFov = game.players.some((p) => p.alive && p.boosting) && game.status === 'playing' ? 52 : 46;
    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-dt * 5));
      this.camera.updateProjectionMatrix();
    }
  }
}
