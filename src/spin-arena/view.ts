import * as THREE from 'three';
import { ARENAS, ArenaId } from './arenas';
import { ArenaModel, buildArena, buildReflectionScene, buildSurroundings, disposeTree } from './arenaModels';
import { Duel, DuelEvent, QUAKE_RADIUS, SIPHON_RADIUS, TopState, WINDUP } from './duel';
import { Effects, Trail } from './effects';
import { ITEM_COLORS, ItemLayer } from './itemModels';
import { TOPS, TOP_IDS, TopId } from './specs';
import { TopModel, buildTop } from './topModels';
import { glowMap } from './textures';

export const SIDE_COLORS = ['#45c4ff', '#ff8b3d'] as const;
export type Quality = 'high' | 'medium' | 'low';
/** Pixel-ratio multiplier and shadow size per step; auto mode walks down this list. */
const STEPS: readonly { q: Quality; scale: number; shadow: number }[] = [
  { q: 'high', scale: 1, shadow: 1024 },
  { q: 'medium', scale: 0.8, shadow: 512 },
  { q: 'low', scale: 0.62, shadow: 0 },
  { q: 'low', scale: 0.48, shadow: 0 },
];

const FINISH: Record<TopId, readonly number[]> = {
  ember: [0xb8201a, 0xd9dde2, 0xf0b64a], wok: [0x3b3f45, 0x565b63, 0xc98b3a],
  lotus: [0x4fbf96, 0xc6f2de, 0xf2cd74], heart: [0xc98d52, 0xb3301f, 0xd9a548],
};

interface Pose { x: number; y: number; z: number; lx: number; lz: number; spin: number }
interface Actor { model: TopModel; pivot: THREE.Group; ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; blob: THREE.Mesh; trail: Trail; angle: number; hidden: boolean; id: TopId }

export class ArenaView {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.5, 90);
  private key: THREE.DirectionalLight;
  private env: THREE.WebGLRenderTarget;
  private arena: ArenaModel | null = null;
  private arenaId: ArenaId = 'bowl';
  readonly fx = new Effects();
  readonly items = new ItemLayer();
  private grind = [0, 0];
  private models = new Map<string, TopModel>();
  private actors: Actor[] = [];
  private prev: Pose[] = [];
  private zone: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private arrow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private target = new THREE.Vector3();
  private dist = 15;
  private shake = 0;
  private punch = 0;
  private step = 0;
  private autoQuality = true;
  private frameAvg = 16;
  private slowFor = 0;
  private warm = 0;
  private w = 1;
  private h = 1;
  yaw = 0;
  reducedMotion = false;
  /** 0 normal framing, 1 close on the finish. */
  closeUp = 0;
  private closeNow = 0;
  /** Screen fraction kept clear for UI: top, right, bottom, left. */
  inset = { top: 0.1, right: 0, bottom: 0.05, left: 0 };
  private insetNow = { x: 0, y: 0 };
  showcase: { id: TopId; alt: boolean } | null = null;
  private show: { key: string; pivot: THREE.Group; model: TopModel } | null = null;

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    host.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x0d0a12);
    this.scene.fog = new THREE.Fog(0x0d0a12, 24, 50);

    const pm = new THREE.PMREMGenerator(this.renderer);
    const rs = buildReflectionScene();
    this.env = pm.fromScene(rs, 0.03, 0.1, 40);
    pm.dispose();
    disposeTree(rs);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 0.62;

    this.key = new THREE.DirectionalLight(0xffe0b5, 2.7);
    this.key.position.set(-4, 13, 5);
    this.key.castShadow = true;
    const sc = this.key.shadow.camera;
    sc.left = sc.bottom = -6.5; sc.right = sc.top = 6.5; sc.near = 4; sc.far = 24;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.03;
    this.scene.add(this.key, this.key.target);
    const rim = new THREE.DirectionalLight(0x7fb2ff, 0.8);
    rim.position.set(7, 5, -9);
    this.scene.add(rim, buildSurroundings(), this.items.root, this.fx.root);

    const glow = glowMap();
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.02, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: SIDE_COLORS[i], transparent: true, opacity: 0.85, depthWrite: false }));
      const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, color: 0x000000, transparent: true, opacity: 0.8, depthWrite: false }));
      const trail = new Trail(SIDE_COLORS[i]);
      const zone = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
      const s = new THREE.Shape();
      s.moveTo(0, -0.16); s.lineTo(2.9, -0.1); s.lineTo(2.9, -0.34); s.lineTo(3.7, 0); s.lineTo(2.9, 0.34); s.lineTo(2.9, 0.1); s.lineTo(0, 0.16);
      const arrow = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(1, 0, 0), new THREE.MeshBasicMaterial({ color: SIDE_COLORS[i], transparent: true, opacity: 0.8, depthWrite: false, depthTest: false }));
      ring.visible = blob.visible = trail.mesh.visible = zone.visible = arrow.visible = false;
      zone.renderOrder = arrow.renderOrder = 2;
      this.scene.add(blob, ring, trail.mesh, zone, arrow);
      this.zone.push(zone);
      this.arrow.push(arrow);
      this.actors.push({ model: null as never, pivot: new THREE.Group(), ring, blob, trail, angle: 0, hidden: true, id: 'ember' });
      this.scene.add(this.actors[i].pivot);
      this.prev.push({ x: 0, y: 0, z: 0, lx: 0, lz: 0, spin: 1 });
    }
    this.applyStep();
  }

  private model(id: TopId, alt: boolean, slot: string): TopModel {
    const key = `${slot}:${id}:${alt}`;
    let m = this.models.get(key);
    if (!m) { m = buildTop(id, alt); this.models.set(key, m); }
    return m;
  }

  /** Small portraits for the selection cards, rendered once from the real models. */
  portraits(size: number): Record<TopId, string> {
    const out = {} as Record<TopId, string>;
    const scene = new THREE.Scene();
    scene.environment = this.env.texture;
    const light = new THREE.DirectionalLight(0xffe7c8, 2.6);
    light.position.set(-2, 4, 3);
    scene.add(light);
    const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
    cam.position.set(0, 1.75, 3.7);
    cam.lookAt(0, 0.42, 0);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size, false);
    this.renderer.setClearColor(0x000000, 0);
    const c2 = document.createElement('canvas');
    c2.width = c2.height = size;
    const g2 = c2.getContext('2d')!;
    for (const id of TOP_IDS) {
      const m = this.model(id, false, 'a');
      m.setSpin(0, 0.5);
      m.root.rotation.z = -0.14;
      scene.add(m.root);
      this.renderer.setRenderTarget(null);
      this.renderer.render(scene, cam);
      scene.remove(m.root);
      m.root.rotation.z = 0;
      g2.clearRect(0, 0, size, size);
      g2.drawImage(this.renderer.domElement, 0, 0);
      out[id] = c2.toDataURL('image/png');
    }
    this.resize();
    return out;
  }

  setArena(id: ArenaId): void {
    if (this.arena && this.arenaId === id) return;
    if (this.arena) { this.scene.remove(this.arena.root); this.arena.dispose(); }
    this.arenaId = id;
    this.arena = buildArena(id);
    this.scene.add(this.arena.root);
    this.items.setFloor(ARENAS[id].height);
  }

  setTops(ids: readonly [TopId, TopId]): void {
    ids.forEach((id, i) => {
      const a = this.actors[i];
      a.pivot.clear();
      a.model = this.model(id, i === 1 && ids[0] === id, i ? 'b' : 'a');
      a.id = id;
      a.pivot.add(a.model.root);
      a.angle = i;
      const r = TOPS[id].radius;
      a.ring.scale.setScalar(r + 0.1);
      a.blob.scale.setScalar(r);
    });
    this.resetRound();
  }

  resetRound(): void {
    this.fx.clear();
    this.items.clear();
    for (const a of this.actors) { a.trail.reset(); a.hidden = false; a.pivot.visible = true; a.model.setGlow(WHITE, 0); }
    this.shake = this.punch = 0;
  }

  snapshot(duel: Duel): void {
    duel.tops.forEach((t, i) => {
      const p = this.prev[i];
      p.x = t.x; p.y = t.y; p.z = t.z; p.lx = t.leanX; p.lz = t.leanZ; p.spin = t.spin;
    });
  }

  aim(who: number, on: boolean, angle: number, heat: number, x: number, y: number, z = 0): void {
    const m = this.arrow[who];
    m.visible = on;
    if (!on) return;
    m.position.set(x, y + 0.12, z);
    m.rotation.y = -angle;
    m.scale.set(0.75 + heat * 0.35, 1, 1);
    m.material.opacity = 0.45 + heat * 0.5;
  }

  onEvent(e: DuelEvent, duel: Duel): void {
    const floor = (x: number, z: number) => ARENAS[this.arenaId].height(Math.min(5, Math.hypot(x, z))) + 0.08;
    switch (e.type) {
      case 'hit': {
        this.fx.sparks(e.x, e.y, e.z, e.nx, e.nz, e.power, SPARK);
        if (duel.tops.some((t) => t.sparkT > 0)) {
          // The spark ring's promise: every clash showers metal.
          this.fx.sparks(e.x, e.y + 0.1, e.z, -e.nx, -e.nz, 9 + e.power, SPARK);
          this.fx.ring(e.x, floor(e.x, e.z), e.z, 1.5, 0.3, 0xffb03a);
        }
        this.fx.flash(e.x, e.y, e.z, 0.7 + Math.min(2.4, e.power * 0.17), 0.16, 0xffd9a0);
        if (e.power > 8) this.fx.ring(e.x, floor(e.x, e.z), e.z, 1.2 + e.power * 0.1, 0.32, 0xffb066);
        this.kick(e.power);
        break;
      }
      case 'wall':
        if (e.power > 2.4) this.fx.sparks(e.x, e.y, e.z, e.x / 5, e.z / 5, e.power * 0.55, SPARK);
        if (e.power > 5) this.kick(e.power * 0.4);
        break;
      case 'drum':
        this.arena?.beat(e.index);
        this.fx.ring(e.x, e.y + 0.3, e.z, 0.95, 0.26, 0xffe2a8);
        break;
      case 'dash': {
        const t = duel.tops[e.who];
        this.fx.ring(t.x, floor(t.x, t.z), t.z, 1.15, 0.24, SIDE_COLORS[e.who]);
        break;
      }
      case 'special': {
        const t = duel.tops[e.who];
        if (t.spec.special === 'quake') { this.fx.ring(t.x, floor(t.x, t.z), t.z, QUAKE_RADIUS, 0.4, 0xffc36b); this.fx.ring(t.x, floor(t.x, t.z), t.z, QUAKE_RADIUS * 0.7, 0.5, 0xff8b4a); this.kick(9); }
        else this.fx.flash(t.x, t.y + 0.4, t.z, 2.2, 0.28, SIDE_COLORS[e.who]);
        break;
      }
      case 'interrupt': case 'riposte': {
        const t = duel.tops[e.who];
        this.fx.ring(t.x, t.y + 0.4, t.z, 1.9, 0.34, e.type === 'riposte' ? 0xffe08a : 0xffffff);
        break;
      }
      case 'itemSpawn': this.fx.ring(e.x, floor(e.x, e.z), e.z, 0.9, 0.5, ITEM_COLORS[e.item]); break;
      case 'item': {
        const t = duel.tops[e.who];
        this.fx.ring(t.x, floor(t.x, t.z), t.z, 1.7, 0.42, ITEM_COLORS[e.item]);
        this.fx.flash(t.x, t.y + 0.5, t.z, 1.7, 0.3, ITEM_COLORS[e.item]);
        if (e.item === 'spark') this.fx.sparks(t.x, t.y + 0.5, t.z, 1, 0, 12, SPARK);
        if (e.item === 'swap') {
          const o = duel.tops[1 - e.who];
          this.fx.ring(o.x, floor(o.x, o.z), o.z, 1.7, 0.42, ITEM_COLORS.swap);
          for (const a of this.actors) a.trail.reset();
        }
        if (e.item === 'fire') this.fx.ring(0, floor(0, 0) + 0.1, 0, 5, 0.6, 0xff6a2a);
        break;
      }
      case 'charm': {
        const t = duel.tops[e.who];
        this.fx.ring(t.x, t.y + 0.4, t.z, 1.6, 0.4, 0xffd84a);
        this.fx.ring(t.x, floor(t.x, t.z), t.z, 2.2, 0.5, 0xffd84a);
        break;
      }
      case 'bomb': {
        const y = floor(e.x, e.z);
        this.fx.ring(e.x, y, e.z, 2.3, 0.4, 0xffb066);
        this.fx.ring(e.x, y, e.z, 1.4, 0.3, 0xff5a36);
        this.fx.flash(e.x, y + 0.4, e.z, 3, 0.32, 0xffb870);
        for (let i = 0; i < 3; i++) { const a = i * 2.1; this.fx.sparks(e.x, y + 0.2, e.z, Math.cos(a), Math.sin(a), 11, SPARK); }
        this.kick(10);
        break;
      }
      case 'end': {
        const t = duel.tops[e.loser];
        if (e.reason === 'burst') {
          this.actors[e.loser].hidden = true;
          this.fx.burst(t.x, t.y, t.z, floor(t.x, t.z), FINISH[t.spec.id]);
          this.fx.sparks(t.x, t.y + 0.5, t.z, 1, 0, 14, SPARK);
          this.fx.flash(t.x, t.y + 0.4, t.z, 3.6, 0.4, 0xffc98a);
          this.kick(14);
        }
        break;
      }
    }
  }

  private kick(power: number): void {
    if (this.reducedMotion) return;
    this.shake = Math.min(0.42, this.shake + power * 0.017);
    if (power > 7) this.punch = Math.min(1, this.punch + 0.3);
  }

  /** Pointer or key direction (screen right/up) to arena plane. */
  toArena(sx: number, sy: number): { x: number; z: number } {
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    return { x: sx * c - sy * s, z: -sx * s - sy * c };
  }

  private place(duel: Duel, i: number, t: TopState, p: Pose, alpha: number, dt: number): void {
    const a = this.actors[i];
    const x = p.x + (t.x - p.x) * alpha;
    const y = p.y + (t.y - p.y) * alpha;
    const z = p.z + (t.z - p.z) * alpha;
    let lx = p.lx + (t.leanX - p.lx) * alpha;
    let lz = p.lz + (t.leanZ - p.lz) * alpha;
    const m = Math.hypot(lx, lz);
    a.pivot.position.set(x, y, z);
    const big = t.r / t.spec.radius;
    a.pivot.scale.setScalar(big);
    a.ring.scale.setScalar(t.r + 0.1);
    a.blob.scale.setScalar(t.r);
    if (m > 1e-5) { lx /= m; lz /= m; a.pivot.quaternion.setFromAxisAngle(AXIS.set(lz, 0, -lx), m); } else a.pivot.quaternion.identity();
    a.angle += t.spin * 52 * dt;
    a.model.setSpin(t.spin, a.angle);
    a.pivot.visible = !a.hidden;
    const arena = ARENAS[this.arenaId];
    const r = Math.hypot(x, z);
    const fy = arena.height(Math.min(5, r));
    const grounded = !t.falling && !a.hidden;
    a.ring.visible = grounded && !t.down;
    // Tilt the marker with the slope so it lies on the bowl instead of cutting through it.
    const sl = Math.atan(arena.slope(r));
    a.ring.position.set(x, fy + 0.07 + Math.abs(Math.sin(sl)) * 0.05, z);
    if (r > 0.01) a.ring.quaternion.setFromAxisAngle(AXIS.set(-z / r, 0, x / r), sl);
    a.blob.visible = grounded;
    a.blob.position.set(x, fy + 0.045, z);
    a.blob.quaternion.copy(a.ring.quaternion);
    const sp = Math.hypot(t.vx, t.vz);
    if (grounded) a.trail.update(dt, x, fy, z, Math.min(1, (t.dashT > 0 ? 0.7 : 0) + (t.phase === 'active' ? 0.5 : 0) + sp * 0.03));
    else a.trail.reset();

    // Catches up after a slow frame, so the shower is as dense at 20 fps as at 60.
    this.grind[i] = t.sparkT > 0 && grounded && duel.winner < 0 ? Math.min(0.12, this.grind[i] + dt) : 0;
    while (this.grind[i] > 0.03) {
      this.grind[i] -= 0.03;
      const g = a.angle * 1.7 + this.grind[i] * 60;
      this.fx.sparks(x + Math.cos(g) * t.r, y + 0.42 * big, z + Math.sin(g) * t.r, Math.cos(g), Math.sin(g), 1.5, SPARK);
    }

    let glow = 0;
    if (duel.winner >= 0) glow = 0;
    else if (t.phase === 'windup') glow = 0.25 + 0.75 * (1 - t.phaseT / WINDUP);
    else if (t.phase === 'active') glow = 0.55;
    else if (t.gauge >= 1) glow = this.reducedMotion ? 0.12 : 0.1 + 0.07 * Math.sin(performance.now() * 0.008);
    a.model.setGlow(this.sideColor[i], glow * 0.7);

    const zone = this.zone[i];
    const s = t.spec.special;
    zone.visible = duel.winner < 0 && t.phase !== 'none' && s !== 'rush' && grounded;
    if (zone.visible) {
      const reach = s === 'quake' ? QUAKE_RADIUS : s === 'siphon' ? SIPHON_RADIUS : 1.15;
      const grow = t.phase === 'windup' ? 1 - Math.max(0, t.phaseT / WINDUP) * 0.55 : 1;
      zone.scale.setScalar(reach * grow);
      zone.position.set(x, fy + 0.15, z);
      zone.material.color.set(s === 'riposte' ? 0xffe08a : SIDE_COLORS[i]);
      zone.material.opacity = t.phase === 'windup' ? 0.95 : 0.6;
    }
    if (s === 'rush') {
      // Telegraph: the arrow points where the rush would go if it fired now.
      const on = t.phase === 'windup' && duel.winner < 0;
      if (on || this.rushAim[i]) {
        this.rushAim[i] = on;
        const foe = this.prev[1 - i];
        this.aim(i, on, Math.atan2(foe.z - z, foe.x - x), 1 - Math.max(0, t.phaseT) / WINDUP, x, fy, z);
      }
    }
  }
  private rushAim = [false, false];
  private sideColor = SIDE_COLORS.map((c) => new THREE.Color(c));

  render(duel: Duel | null, alpha: number, dt: number, realDt: number): void {
    this.tune(realDt);
    this.arena?.update(dt, duel?.time ?? performance.now() / 1000, duel?.drumsDown ?? false);
    const cam = this.camera;
    let tx = 0;
    let tz = 0;
    let ty = 0.3;
    let need = 14;
    const drop = duel?.reason === 'out' ? 1 : 0;
    const pitch = 0.92 + (drop ? 0.2 : -0.16) * this.closeNow;

    this.updateShowcase(realDt);
    if (this.showcase) {
      for (const a of this.actors) { a.pivot.visible = a.ring.visible = a.blob.visible = false; a.trail.reset(); }
      need = 6.2; ty = ARENAS[this.arenaId].height(0) + 0.45;
    } else if (duel) {
      duel.tops.forEach((t, i) => this.place(duel, i, t, this.prev[i], alpha, dt));
      const [a, b] = this.actors.map((q) => q.pivot.position);
      const loser = duel.winner >= 0 ? duel.tops[1 - duel.winner] : null;
      tx = (a.x + b.x) / 2; tz = (a.z + b.z) / 2;
      // Two-shot framing: solve the distance at which both tops and a margin fit the free area.
      const rx = Math.cos(this.yaw); const rz = -Math.sin(this.yaw);
      const dx = b.x - a.x; const dz = b.z - a.z;
      const across = Math.abs(dx * rx + dz * rz) / 2;
      const along = Math.abs(dx * -rz + dz * rx) / 2;
      const tanV = Math.tan((cam.fov * Math.PI) / 360);
      const freeH = 1 - this.inset.top - this.inset.bottom;
      const freeW = 1 - this.inset.left - this.inset.right;
      const margin = 1.75 - 0.35 * this.closeNow;
      const byW = (across + margin) / (tanV * cam.aspect * freeW);
      const byH = (along * Math.sin(pitch) + margin) / (tanV * freeH) + along * Math.cos(pitch) * 0.55;
      need = Math.max(byW, byH, this.closeNow > 0.3 ? 6.5 : 11);
      need = Math.min(need, cam.aspect < 0.8 ? 30 : 22);
      ty = Math.max(-0.6, (a.y + b.y) / 2) + 0.2;
      // Keep some arena in frame rather than following every twitch.
      const k = 0.86;
      tx *= k; tz *= k;
      if (loser?.falling) {
        // Follow the drop past the wall, from above, with the winner's edge still in frame.
        const l = this.actors[duel.tops.indexOf(loser)].pivot.position;
        const k = 4.6 / Math.max(4.6, Math.hypot(l.x, l.z));
        tx = l.x * k; tz = l.z * k; ty = -0.4; need = cam.aspect < 0.8 ? 17 : 13;
      }
    } else {
      for (const a of this.actors) { a.pivot.visible = a.ring.visible = a.blob.visible = false; }
    }

    this.items.calm = this.reducedMotion;
    this.items.update(this.showcase ? null : duel, dt, ARENAS[this.arenaId].height, (i) => this.actors[i].pivot.position);
    // The whole scene takes on the colour of the fire or the ice, without any flicker.
    this.key.color.copy(SUN).lerp(EMBER, this.items.fire * 0.75).lerp(FROST, this.items.ice * 0.6);

    const f = 1 - Math.exp(-realDt * 5.5);
    this.closeNow += (this.closeUp - this.closeNow) * (1 - Math.exp(-realDt * 6));
    this.target.x += (tx - this.target.x) * f;
    this.target.y += (ty - this.target.y) * f;
    this.target.z += (tz - this.target.z) * f;
    // Pull back quickly, creep in slowly: a top must never leave the frame.
    this.dist += (need - this.dist) * (1 - Math.exp(-realDt * (need > this.dist ? 9 : 2.6)));
    this.shake *= Math.exp(-realDt * 9);
    this.punch *= Math.exp(-realDt * 7);
    const d = this.dist * (1 - this.punch * 0.035);
    const horiz = Math.cos(pitch) * d;
    cam.position.set(this.target.x + Math.sin(this.yaw) * horiz, this.target.y + Math.sin(pitch) * d, this.target.z + Math.cos(this.yaw) * horiz);
    cam.lookAt(this.target);
    if (this.shake > 0.002) {
      const t = performance.now() * 0.05;
      cam.position.x += Math.sin(t * 1.7) * this.shake * 0.5;
      cam.position.y += Math.sin(t * 2.3 + 1) * this.shake * 0.5;
    }
    const ix = (this.inset.left - this.inset.right) / 2;
    const iy = (this.inset.top - this.inset.bottom) / 2;
    this.insetNow.x += (ix - this.insetNow.x) * f;
    this.insetNow.y += (iy - this.insetNow.y) * f;
    cam.setViewOffset(this.w, this.h, -this.insetNow.x * this.w, -this.insetNow.y * this.h, this.w, this.h);
    this.fx.update(dt);
    this.renderer.render(this.scene, cam);
  }

  /** Screen position just above a top, for the name tags. */
  project(i: number): { x: number; y: number } | null {
    const a = this.actors[i];
    if (a.hidden) return null;
    V.copy(a.pivot.position);
    V.y += 1.15 * a.pivot.scale.y;
    V.project(this.camera);
    if (V.z > 1) return null;
    return { x: (V.x * 0.5 + 0.5) * this.w, y: (0.5 - V.y * 0.5) * this.h };
  }

  /** Screen position above an item on the floor. */
  projectItem(x: number, z: number): { x: number; y: number } {
    V.set(x, ARENAS[this.arenaId].height(Math.hypot(x, z)) + 1.35, z).project(this.camera);
    return { x: (V.x * 0.5 + 0.5) * this.w, y: (0.5 - V.y * 0.5) * this.h };
  }

  private updateShowcase(dt: number): void {
    const s = this.showcase;
    const key = s ? `${s.id}:${s.alt}` : '';
    if (this.show && this.show.key !== key) { this.scene.remove(this.show.pivot); this.show = null; }
    if (!s) return;
    if (!this.show) {
      const pivot = new THREE.Group();
      const model = this.model(s.id, s.alt, 'show');
      model.setGlow(WHITE, 0);
      pivot.add(model.root);
      pivot.position.y = ARENAS[this.arenaId].height(0) + 0.02;
      this.scene.add(pivot);
      this.show = { key, pivot, model };
    }
    this.show.pivot.position.y = ARENAS[this.arenaId].height(0) + 0.02;
    this.showAngle += dt * (this.reducedMotion ? 0.4 : 1.3);
    this.show.model.setSpin(0.1, this.showAngle);
    this.show.pivot.rotation.z = Math.sin(this.showAngle * 0.8) * 0.06;
  }
  private showAngle = 0;

  /** Follows measured frame time downwards only, so quality never oscillates mid-match. */
  private tune(realDt: number): void {
    // One long frame is a shader compile or a tab switch; several in a row are a slow GPU.
    const spike = realDt > 0.12 && !this.wasLong;
    this.wasLong = realDt > 0.12;
    this.warm += realDt;
    if (spike || this.warm < 2.5) return;
    this.frameAvg += (realDt * 1000 - this.frameAvg) * Math.min(0.3, realDt * 2.4);
    if (!this.autoQuality) return;
    this.rest -= realDt;
    if (this.trial > 0) {
      // Judge a step by what it bought. One step may be lost in the noise of a busy GPU, so go on
      // down before concluding that resolution is not the bottleneck and taking the sharp picture back.
      this.trial -= realDt;
      if (this.trial > 0 || this.frameAvg <= 18.1 || this.frameAvg <= this.beforeStep * 0.93) return;
      if (this.step < STEPS.length - 1) { this.step++; this.trial = 2.5; } else { this.step = this.fromStep; this.rest = 40; }
      this.applyStep();
      return;
    }
    this.slowFor = this.frameAvg > 18.1 ? this.slowFor + realDt : 0;
    if (this.slowFor > 1.6 && this.rest <= 0 && this.step < STEPS.length - 1) {
      this.beforeStep = this.frameAvg;
      this.fromStep = this.step;
      this.trial = 2.5;
      this.slowFor = 0;
      this.step++;
      this.applyStep();
    }
  }
  private trial = 0;
  private beforeStep = 0;
  private fromStep = 0;
  /** After a fruitless search, leave the picture alone for a while. */
  private rest = 0;
  private wasLong = false;

  setQuality(q: Quality | 'auto'): void {
    this.autoQuality = q === 'auto';
    this.step = q === 'auto' ? 0 : STEPS.findIndex((s) => s.q === q);
    this.frameAvg = 16;
    this.slowFor = 0;
    this.trial = 0;
    this.rest = 0;
    this.applyStep();
  }
  get stats(): { fps: number; step: number; quality: Quality; calls: number; triangles: number; geometries: number; textures: number } {
    const i = this.renderer.info;
    return { fps: Math.round(1000 / this.frameAvg), step: this.step, quality: STEPS[this.step].q, calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures };
  }

  private applyStep(): void {
    const s = STEPS[this.step];
    const on = s.shadow > 0;
    if (this.renderer.shadowMap.enabled !== on) {
      this.renderer.shadowMap.enabled = on;
      this.key.castShadow = on;
      this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && 'needsUpdate' in m) m.needsUpdate = true; });
    }
    if (on && this.key.shadow.mapSize.x !== s.shadow) { this.key.shadow.mapSize.set(s.shadow, s.shadow); this.key.shadow.map?.dispose(); this.key.shadow.map = null as never; }
    this.fx.density = this.items.density = s.q === 'low' ? 0.5 : 1;
    this.resize();
  }

  resize(): void {
    this.w = Math.max(1, window.innerWidth);
    this.h = Math.max(1, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5) * STEPS[this.step].scale);
    this.renderer.setSize(this.w, this.h, true);
    this.camera.aspect = this.w / this.h;
    this.camera.fov = this.w < this.h ? 44 : 36;
    this.camera.updateProjectionMatrix();
  }
}
const AXIS = new THREE.Vector3();
const V = new THREE.Vector3();
const SUN = new THREE.Color(0xffe0b5);
const EMBER = new THREE.Color(0xff7a35);
const FROST = new THREE.Color(0xa8dcff);
const WHITE = new THREE.Color(0xffffff);
const SPARK = new THREE.Color(1, 0.62, 0.24);
