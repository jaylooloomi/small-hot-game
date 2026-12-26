import { ARENA_R, ArenaSpec, START_R, bumperPositions, inGap } from './arenas';
import {
  BOMB_FUSE, BOMB_RADIUS, BUN_MASS, BUN_SCALE, BUN_TIME, Bomb, CHARM_TIME, FIRE_DPS, FIRE_TIME, ICE_TIME, ITEM_FIRST, ITEM_GAP, ITEM_IDS,
  ITEM_LIFE, ITEM_MAX, ITEM_RADIUS, ItemDrop, ItemId, SPARK_BONUS, SPARK_TIME, TEA_SPIN,
} from './items';
import { Rng } from './rng';
import { TopSpec } from './specs';

/** Simulation only: no DOM, no Three.js, no wall-clock time. One step is always DT seconds. */
export const DT = 1 / 120;
export const OVERTIME_AT = 40;
export const HARD_LIMIT = 60;
export const WINDUP = 0.6;
export const DASH_COOLDOWN = 1.5;
export const DASH_TIME = 0.32;
export const FALL_LEAN = 1.05;
export const QUAKE_RADIUS = 3.3;
export const SIPHON_RADIUS = 2.3;
export const PERFECT_PULL = 0.86;
const DASH_COST = 0.011;
const GRAVITY = 14;
const MAX_SPEED = 17;

export interface TopInput {
  /** Desired travel direction in arena space, length 0–1. */
  x: number;
  z: number;
  dash: boolean;
  special: boolean;
}
export const NO_INPUT: Readonly<TopInput> = { x: 0, z: 0, dash: false, special: false };

export interface LaunchPlan {
  /** Cord pull 0–1; PERFECT_PULL is the sweet spot. */
  pull: number;
  /** Aim offset from the centre line, -1 to 1 (about ±55°). */
  aim: number;
}

export type SpecialPhase = 'none' | 'windup' | 'active';
export type EndReason = 'stop' | 'out' | 'burst' | 'time';

export interface TopState {
  spec: TopSpec;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** Spin as a fraction of the top's nominal maximum. */
  spin: number;
  armor: number;
  /** Axis lean, radians, as a vector in the floor plane. */
  leanX: number; leanZ: number;
  gauge: number;
  dashCd: number;
  dashT: number;
  phase: SpecialPhase;
  phaseT: number;
  /** Locked travel direction of the rush special. */
  dirX: number; dirZ: number;
  specialHit: boolean;
  /** Seconds of reduced control after being hit hard or interrupted. */
  stun: number;
  airborne: boolean;
  falling: boolean;
  down: EndReason | null;
  hits: number;
  bestHit: number;
  /** Current contact radius and mass; the spec values except while a bun is active. */
  r: number;
  m: number;
  sparkT: number;
  bunT: number;
  charmT: number;
}

export type DuelEvent =
  | { type: 'hit'; x: number; y: number; z: number; nx: number; nz: number; power: number; by: number }
  | { type: 'wall'; who: number; x: number; y: number; z: number; power: number }
  | { type: 'drum'; who: number; index: number; x: number; y: number; z: number; power: number }
  | { type: 'dash'; who: number }
  | { type: 'windup'; who: number }
  | { type: 'special'; who: number }
  | { type: 'specialEnd'; who: number; landed: boolean }
  | { type: 'interrupt'; who: number }
  | { type: 'riposte'; who: number }
  | { type: 'gaugeFull'; who: number }
  | { type: 'wobble'; who: number }
  | { type: 'overtime' }
  | { type: 'gates' }
  | { type: 'itemSpawn'; item: ItemId; key: number; x: number; z: number }
  | { type: 'item'; who: number; item: ItemId; key: number; x: number; z: number }
  | { type: 'charm'; who: number }
  | { type: 'bomb'; x: number; z: number }
  | { type: 'end'; loser: number; reason: EndReason };

export function pullQuality(pull: number): number {
  const miss = Math.abs(pull - PERFECT_PULL);
  if (miss < 0.05) return 1;
  // Overshooting the sweet spot is punished faster than stopping short.
  return Math.max(0, 1 - (pull > PERFECT_PULL ? miss * 3.2 : miss * 1.15));
}

export class Duel {
  readonly tops: [TopState, TopState];
  readonly events: DuelEvent[] = [];
  time = 0;
  tick = 0;
  winner = -1;
  reason: EndReason | null = null;
  private rng: Rng;
  private launched = [false, false];
  readonly items: ItemDrop[] = [];
  readonly bombs: Bomb[] = [];
  fireT = 0;
  iceT = 0;
  /** Separate stream, so turning items off does not change anything else in a replay. */
  private itemRng: Rng;
  private nextItem = ITEM_FIRST;
  private itemKey = 0;
  private bag: ItemId[] = [];
  private contact = false;
  private wobbling = [false, false];

  constructor(readonly arena: ArenaSpec, specs: readonly [TopSpec, TopSpec], seed: number, private withItems = true) {
    this.rng = new Rng(seed);
    this.itemRng = new Rng(seed ^ 0x1b873593);
    this.tops = [this.make(specs[0], -START_R), this.make(specs[1], START_R)];
  }

  private make(spec: TopSpec, x: number): TopState {
    return {
      spec, x, y: this.arena.height(Math.abs(x)), z: 0, vx: 0, vy: 0, vz: 0,
      spin: 1, armor: spec.armor, leanX: 0, leanZ: 0, gauge: 0, dashCd: 0.6, dashT: 0,
      phase: 'none', phaseT: 0, dirX: 0, dirZ: 0, specialHit: false, stun: 0,
      airborne: false, falling: false, down: null, hits: 0, bestHit: 0,
      r: spec.radius, m: spec.mass, sparkT: 0, bunT: 0, charmT: 0,
    };
  }

  launch(who: number, plan: LaunchPlan): void {
    this.launched[who] = true;
    const t = this.tops[who];
    const q = pullQuality(plan.pull);
    const a = (who === 0 ? 0 : Math.PI) + Math.max(-1, Math.min(1, plan.aim)) * 0.96;
    const speed = 3 + 4 * q;
    t.vx = Math.cos(a) * speed;
    t.vz = Math.sin(a) * speed;
    t.spin = 0.86 + 0.14 * q + (q === 1 ? 0.04 : 0);
    t.gauge = q === 1 ? 0.12 : 0;
    const wobble = 0.05 + (1 - q) * 0.22;
    const dir = this.rng.range(0, Math.PI * 2);
    t.leanX = Math.cos(dir) * wobble;
    t.leanZ = Math.sin(dir) * wobble;
  }

  get gatesOpen(): boolean {
    return this.time >= this.arena.gatesOpenAt;
  }

  drainEvents(): DuelEvent[] {
    return this.events.splice(0);
  }

  step(inputs: readonly [Readonly<TopInput>, Readonly<TopInput>]): void {
    // Unlaunched tops have no spin and would be judged as stalled.
    if (!this.launched[0] || !this.launched[1]) return;
    this.time += DT;
    this.tick++;
    if (this.winner >= 0) {
      for (const t of this.tops) this.settle(t);
      return;
    }
    if (this.time >= OVERTIME_AT && this.time - DT < OVERTIME_AT) this.events.push({ type: 'overtime' });
    if (this.arena.gaps.length && this.gatesOpen && this.time - DT < this.arena.gatesOpenAt) this.events.push({ type: 'gates' });
    this.control(0, inputs[0]);
    this.control(1, inputs[1]);
    this.fields();
    if (this.withItems) this.pickups();
    this.move(0);
    this.move(1);
    this.collide();
    this.judge();
  }

  private control(who: number, input: Readonly<TopInput>): void {
    const t = this.tops[who];
    const o = this.tops[1 - who];
    const s = t.spec;
    let ix = input.x;
    let iz = input.z;
    const len = Math.hypot(ix, iz);
    if (len > 1) { ix /= len; iz /= len; }
    const mag = Math.min(1, len);
    // A dying top loses grip, so late steering is weaker but never useless.
    const grip = 0.45 + 0.55 * Math.min(1, t.spin / 0.6);

    t.dashCd = Math.max(0, t.dashCd - DT);
    t.dashT = Math.max(0, t.dashT - DT);
    t.stun = Math.max(0, t.stun - DT);

    let control = t.airborne || t.stun > 0 ? 0.25 : 1;
    if (t.phase === 'windup') control *= 0.3;
    if (t.phase === 'active' && s.special === 'rush') control = 0;
    if (t.phase === 'active' && s.special === 'riposte') control *= 0.6;
    const bite = this.iceT > 0 ? 0.55 : 1;
    t.vx += ix * s.steer * grip * control * bite * DT;
    t.vz += iz * s.steer * grip * control * bite * DT;
    t.leanX += ix * 0.32 * control * DT;
    t.leanZ += iz * 0.32 * control * DT;

    if (input.dash && t.dashCd <= 0 && t.phase === 'none' && t.stun <= 0) {
      let dx = ix;
      let dz = iz;
      if (mag < 0.2) { dx = o.x - t.x; dz = o.z - t.z; }
      const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      // Dashing redirects existing momentum instead of only adding to it, so dodges feel crisp.
      t.vx = t.vx * 0.35 + dx * s.dash * grip;
      t.vz = t.vz * 0.35 + dz * s.dash * grip;
      t.spin -= DASH_COST;
      t.dashCd = DASH_COOLDOWN;
      t.dashT = DASH_TIME;
      this.events.push({ type: 'dash', who });
    }

    if (input.special && t.gauge >= 1 && t.phase === 'none' && t.stun <= 0 && !t.airborne) {
      t.phase = 'windup';
      t.phaseT = WINDUP;
      t.gauge = 0;
      t.specialHit = false;
      this.events.push({ type: 'windup', who });
    }

    if (t.phase !== 'none') {
      t.phaseT -= DT;
      if (t.phaseT <= 0) {
        if (t.phase === 'windup') this.activate(who);
        else this.endSpecial(who);
      }
    } else if (t.gauge < 1) {
      const onHill = Math.hypot(t.x, t.z) < this.arena.chargeRadius;
      this.addGauge(who, DT * (onHill ? 0.1 : 0.034));
    }

    const over = Math.max(0, this.time - OVERTIME_AT);
    let decay = s.decay * (1 + 0.16 * mag * control) + over * over * 0.00035;
    if (t.spin < s.critical) decay += 0.012;
    t.spin = Math.max(0, t.spin - decay * DT);
  }

  private addGauge(who: number, amount: number): void {
    const t = this.tops[who];
    if (t.phase !== 'none' || t.gauge >= 1) return;
    t.gauge = Math.min(1, t.gauge + amount);
    if (t.gauge >= 1) this.events.push({ type: 'gaugeFull', who });
  }

  private activate(who: number): void {
    const t = this.tops[who];
    const o = this.tops[1 - who];
    const dx = o.x - t.x;
    const dz = o.z - t.z;
    const d = Math.hypot(dx, dz) || 1;
    t.phase = 'active';
    this.events.push({ type: 'special', who });
    switch (t.spec.special) {
      case 'rush':
        // Direction locks here; the target has already seen the whole windup.
        t.dirX = dx / d; t.dirZ = dz / d;
        t.phaseT = 0.6;
        break;
      case 'quake': {
        t.phaseT = 0.35;
        const reach = QUAKE_RADIUS + o.r;
        if (d < reach && !o.airborne) {
          const f = 0.55 + 0.45 * (1 - d / reach);
          this.shove(1 - who, (dx / d) * 11 * f, (dz / d) * 11 * f);
          this.hurt(who, 1 - who, 9 * f);
          o.vy = 2.6;
          o.stun = 0.35;
          t.specialHit = true;
          this.events.push({ type: 'hit', x: o.x - (dx / d) * o.r, y: o.y + 0.4, z: o.z - (dz / d) * o.r, nx: dx / d, nz: dz / d, power: 9 * f, by: who });
        }
        break;
      }
      case 'siphon':
        t.phaseT = 3.2;
        break;
      case 'riposte':
        t.phaseT = 2.4;
        break;
    }
  }

  private endSpecial(who: number): void {
    const t = this.tops[who];
    t.phase = 'none';
    t.phaseT = 0;
    if (t.spec.special === 'rush') {
      t.vx *= 0.45; t.vz *= 0.45;
      if (!t.specialHit) { t.spin = Math.max(0, t.spin - 0.05); t.stun = 0.5; }
    }
    this.events.push({ type: 'specialEnd', who, landed: t.specialHit });
  }

  /** Continuous effects of active specials. */
  private fields(): void {
    for (let who = 0; who < 2; who++) {
      const t = this.tops[who];
      if (t.phase !== 'active') continue;
      const o = this.tops[1 - who];
      if (t.spec.special === 'rush') {
        t.vx = t.dirX * 14; t.vz = t.dirZ * 14;
      } else if (t.spec.special === 'siphon') {
        const dx = t.x - o.x;
        const dz = t.z - o.z;
        const d = Math.hypot(dx, dz);
        const reach = SIPHON_RADIUS + o.r;
        if (d < reach && d > 0.01) {
          const pull = 7.5 * (1 - d / reach) + 2.5;
          o.vx += (dx / d) * pull * DT / o.m;
          o.vz += (dz / d) * pull * DT / o.m;
          const drain = Math.min(o.spin, 0.075 * DT);
          o.spin -= drain;
          t.spin = Math.min(1.04, t.spin + drain * 0.75);
          t.specialHit = true;
        }
      }
    }
  }

  private shove(who: number, dvx: number, dvz: number): void {
    const t = this.tops[who];
    const inv = 1 / Math.sqrt(t.m);
    t.vx += dvx * inv;
    t.vz += dvz * inv;
  }

  private move(who: number): void {
    const t = this.tops[who];
    const s = t.spec;
    let r = Math.hypot(t.x, t.z);

    if (!t.airborne && r > 1e-4) {
      const g = -GRAVITY * this.arena.slope(r) * 0.62;
      t.vx += (t.x / r) * g * DT;
      t.vz += (t.z / r) * g * DT;
    }
    const speed = Math.hypot(t.vx, t.vz);
    if (!t.airborne) {
      if (!(t.phase === 'active' && s.special === 'rush')) {
        // Tip traction turns the velocity vector, which draws the rosette paths real tops make.
        const turn = s.swirl * t.spin * Math.min(1, speed / 2) * DT;
        const c = Math.cos(turn);
        const n = Math.sin(turn);
        const vx = t.vx * c - t.vz * n;
        t.vz = t.vx * n + t.vz * c;
        t.vx = vx;
      }
      const drag = Math.exp(-s.drag * (this.iceT > 0 ? 0.15 : 1) * DT);
      t.vx *= drag; t.vz *= drag;
      t.vx += -t.leanZ * 2.4 * DT;
      t.vz += t.leanX * 2.4 * DT;
    }
    const sp = Math.hypot(t.vx, t.vz);
    if (sp > MAX_SPEED) { t.vx *= MAX_SPEED / sp; t.vz *= MAX_SPEED / sp; }

    t.x += t.vx * DT;
    t.z += t.vz * DT;
    r = Math.hypot(t.x, t.z);

    if (!t.falling && r + t.r > ARENA_R) this.wall(who, r);
    r = Math.hypot(t.x, t.z);
    if (r > ARENA_R + 0.05) t.falling = true;

    this.drums(who);

    const floor = t.falling ? -Infinity : this.arena.height(Math.hypot(t.x, t.z));
    t.vy -= GRAVITY * DT;
    t.y += t.vy * DT;
    if (t.y <= floor) {
      t.y = floor;
      const nr = Math.hypot(t.x, t.z) || 1;
      // Follow the slope so running over the hill can actually leave the ground.
      t.vy = this.arena.slope(nr) * ((t.x * t.vx + t.z * t.vz) / nr);
      t.airborne = false;
    } else if (t.y > floor + 0.06) {
      t.airborne = true;
    }

    this.lean(who);
  }

  private lean(who: number): void {
    const t = this.tops[who];
    const s = t.spec;
    const spin = Math.max(t.spin, 0.05);
    // Gyroscopic precession speeds up as the spin dies.
    const rot = Math.min(11, 1.5 / spin) * DT;
    const c = Math.cos(rot);
    const n = Math.sin(rot);
    const lx = t.leanX * c - t.leanZ * n;
    const lz = t.leanX * n + t.leanZ * c;
    const crit = s.critical;
    const rate = t.spin > crit
      ? -(0.35 + (2.4 * (t.spin - crit)) / (1 - crit))
      : 0.35 + (3.4 * (crit - t.spin)) / crit;
    const k = Math.exp(rate * DT);
    const jitter = 0.05 * (1 - Math.min(1, t.spin)) * Math.sqrt(DT);
    t.leanX = lx * k + this.rng.gauss() * jitter;
    t.leanZ = lz * k + this.rng.gauss() * jitter;
    const mag = Math.hypot(t.leanX, t.leanZ);
    // A healthy top can be knocked hard but not laid flat; only lost spin lets it fall.
    const cap = t.spin > crit ? 0.62 : FALL_LEAN + 0.05;
    if (mag > cap) { t.leanX *= cap / mag; t.leanZ *= cap / mag; }
    if (t.spin <= crit && !this.wobbling[who]) {
      this.wobbling[who] = true;
      this.events.push({ type: 'wobble', who });
    } else if (t.spin > crit + 0.03) this.wobbling[who] = false;
  }

  private wall(who: number, r: number): void {
    const t = this.tops[who];
    const nx = t.x / r;
    const nz = t.z / r;
    if (this.gatesOpen && inGap(this.arena, Math.atan2(nz, nx))) return;
    // The wall is a rail: if the hub is already beyond it, the top has left through a gate.
    if (r > ARENA_R) return;
    const lim = ARENA_R - t.r;
    t.x = nx * lim;
    t.z = nz * lim;
    const vn = t.vx * nx + t.vz * nz;
    if (vn <= 0) return;
    t.vx -= 1.62 * vn * nx;
    t.vz -= 1.62 * vn * nz;
    if (vn > 1.2) {
      t.spin = Math.max(0, t.spin - 0.0014 * vn);
      t.leanX += nx * 0.02 * vn;
      t.leanZ += nz * 0.02 * vn;
      this.events.push({ type: 'wall', who, x: nx * ARENA_R, y: t.y + 0.3, z: nz * ARENA_R, power: vn });
    }
    if (t.phase === 'active' && t.spec.special === 'rush') { t.phaseT = 0; }
  }

  private drums(who: number): void {
    const b = this.arena.bumpers;
    // Drums duck under the floor while a giant is about: there is no lane wide enough for it.
    if (!b || this.drumsDown) return;
    const t = this.tops[who];
    bumperPositions(this.arena, this.time).forEach((p, index) => {
      const dx = t.x - p.x;
      const dz = t.z - p.z;
      const d = Math.hypot(dx, dz) || 1e-4;
      const min = b.radius + t.r;
      if (d >= min) return;
      const nx = dx / d;
      const nz = dz / d;
      t.x = p.x + nx * min;
      t.z = p.z + nz * min;
      const vn = t.vx * nx + t.vz * nz;
      if (vn >= 0.5) return;
      // Drum skins give energy back: the harder you hit, the livelier the bounce.
      const out = 3.4 + Math.min(5, -vn * 0.8);
      t.vx += (out - vn) * nx;
      t.vz += (out - vn) * nz;
      t.spin = Math.max(0, t.spin - 0.002);
      if (t.phase === 'active' && t.spec.special === 'rush') t.phaseT = 0;
      this.events.push({ type: 'drum', who, index, x: p.x + nx * b.radius, y: t.y + 0.4, z: p.z + nz * b.radius, power: -vn });
    });
  }

  get drumsDown(): boolean {
    return this.tops[0].r > this.tops[0].spec.radius || this.tops[1].r > this.tops[1].spec.radius;
  }

  private pickups(): void {
    this.fireT = Math.max(0, this.fireT - DT);
    this.iceT = Math.max(0, this.iceT - DT);
    for (const t of this.tops) {
      t.sparkT = Math.max(0, t.sparkT - DT);
      t.bunT = Math.max(0, t.bunT - DT);
      t.charmT = Math.max(0, t.charmT - DT);
      // Grow and shrink over a moment so nobody is suddenly inside somebody else.
      const grow = Math.max(0, Math.min(1, (t.r / t.spec.radius - 1) / (BUN_SCALE - 1) + (t.bunT > 0 ? 3 : -3) * DT));
      t.r = grow < 1e-9 ? t.spec.radius : t.spec.radius * (1 + (BUN_SCALE - 1) * grow);
      t.m = t.spec.mass * (1 + (BUN_MASS - 1) * grow);
      // Fire wears both sides down but always leaves the finish to a real hit.
      if (this.fireT > 0 && !t.falling) t.armor = Math.max(Math.min(1, t.armor), t.armor - FIRE_DPS * DT);
    }

    if (this.time >= this.nextItem) {
      this.nextItem = this.time + this.itemRng.range(ITEM_GAP[0], ITEM_GAP[1]);
      if (this.items.length < ITEM_MAX) {
        // Shuffled bag: every kind shows up before any repeats.
        if (!this.bag.length) this.bag = [...ITEM_IDS];
        const id = this.bag.splice(Math.floor(this.itemRng.next() * this.bag.length), 1)[0];
        const a = this.itemRng.range(0, Math.PI * 2);
        const r = this.itemRng.range(0.6, 3.3);
        const drop = { id, key: this.itemKey++, x: Math.cos(a) * r, z: Math.sin(a) * r, left: ITEM_LIFE };
        this.items.push(drop);
        this.events.push({ type: 'itemSpawn', item: id, key: drop.key, x: drop.x, z: drop.z });
      }
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.left -= DT;
      const reach = this.tops.map((t) => (t.falling ? Infinity : Math.hypot(t.x - it.x, t.z - it.z) - t.r - ITEM_RADIUS));
      const who = reach[0] <= reach[1] ? 0 : 1;
      // A freshly dropped item cannot be taken in the same instant it lands.
      if (reach[who] < 0 && it.left < ITEM_LIFE - 0.35) {
        this.items.splice(i, 1);
        this.eat(who, it);
      } else if (it.left <= 0) this.items.splice(i, 1);
    }
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.left -= DT;
      if (b.left > 0) continue;
      this.bombs.splice(i, 1);
      this.events.push({ type: 'bomb', x: b.x, z: b.z });
      this.tops.forEach((t, who) => {
        const dx = t.x - b.x;
        const dz = t.z - b.z;
        const d = Math.hypot(dx, dz) || 0.01;
        const reach = BOMB_RADIUS + t.r;
        if (d > reach || t.falling) return;
        const f = 0.5 + 0.5 * (1 - d / reach);
        this.shove(who, (dx / d) * 9 * f, (dz / d) * 9 * f);
        t.vy = Math.max(t.vy, 2.4);
        t.stun = Math.max(t.stun, 0.25);
        this.hurt(1 - who, who, 8 * f);
      });
    }
  }

  private eat(who: number, it: ItemDrop): void {
    const t = this.tops[who];
    const o = this.tops[1 - who];
    switch (it.id) {
      case 'spark': t.sparkT = SPARK_TIME; break;
      case 'fire': this.fireT = FIRE_TIME; break;
      case 'tea': t.spin = Math.min(1.04, t.spin + TEA_SPIN); break;
      case 'bun': t.bunT = BUN_TIME; break;
      case 'ice': this.iceT = ICE_TIME; break;
      case 'charm': t.charmT = CHARM_TIME; break;
      case 'bang': this.bombs.push({ key: it.key, by: who, x: it.x, z: it.z, left: BOMB_FUSE }); break;
      case 'swap':
        if (!o.falling) {
          // Trade places but keep your own momentum: whoever was being chased is now the chaser.
          for (const k of ['x', 'y', 'z'] as const) { const v = t[k]; t[k] = o[k]; o[k] = v; }
          for (const q of this.tops) { const r = Math.hypot(q.x, q.z); const lim = ARENA_R - q.r; if (r > lim) { q.x *= lim / r; q.z *= lim / r; } }
          this.contact = false;
        }
        break;
    }
    this.events.push({ type: 'item', who, item: it.id, key: it.key, x: it.x, z: it.z });
  }

  /** Damage dealt to `to`; returns nothing because all effects land on the state. */
  private hurt(from: number, to: number, power: number): void {
    const a = this.tops[from];
    const d = this.tops[to];
    if (d.charmT > 0) {
      d.charmT = 0;
      this.events.push({ type: 'charm', who: to });
      return;
    }
    const dmg = (power * a.spec.attack * (a.sparkT > 0 ? SPARK_BONUS : 1)) / d.spec.defense;
    d.spin = Math.max(0, d.spin - dmg * 0.0016);
    d.armor = Math.max(0, d.armor - Math.max(0, dmg - 1.6) * 0.72);
    this.addGauge(to, dmg * 0.008);
    this.addGauge(from, dmg * 0.006);
    a.hits++;
    a.bestHit = Math.max(a.bestHit, dmg);
  }

  private collide(): void {
    const [a, b] = this.tops;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const min = a.r + b.r;
    const d = Math.hypot(dx, dz) || 1e-4;
    if (d >= min || Math.abs(a.y - b.y) > 0.75 || a.falling || b.falling) {
      if (d > min + 0.04) this.contact = false;
      return;
    }
    const nx = dx / d;
    const nz = dz / d;
    const ma = a.m;
    const mb = b.m;
    const mt = ma + mb;
    const pen = min - d;
    a.x -= nx * pen * (mb / mt); a.z -= nz * pen * (mb / mt);
    b.x += nx * pen * (ma / mt); b.z += nz * pen * (ma / mt);

    for (const t of this.tops) t.y = Math.max(t.y, this.arena.height(Math.hypot(t.x, t.z)));

    const van = a.vx * nx + a.vz * nz;
    const vbn = b.vx * nx + b.vz * nz;
    const rel = van - vbn;
    if (rel <= 0 && this.contact) return;
    const closing = Math.max(0, rel);
    const fresh = !this.contact;
    this.contact = true;

    const mr = (ma * mb) / mt;
    // Blades turn spin into an outward kick. Scaled by closing speed so resting contact stays calm.
    const bite = Math.min(1, closing / 3);
    const kick = (a.spec.blade * a.spin + b.spec.blade * b.spin) * (0.12 + 0.88 * bite) * 0.62;
    const jn = mr * (1.55 * closing + kick);
    a.vx -= (jn / ma) * nx; a.vz -= (jn / ma) * nz;
    b.vx += (jn / mb) * nx; b.vz += (jn / mb) * nz;

    // Both rims turn the same way, so at the contact point they rub in opposite directions.
    const slip = a.spin + b.spin;
    const jt = 0.13 * jn * Math.min(1, slip);
    const tx = -nz;
    const tz = nx;
    a.vx -= (jt / ma) * tx; a.vz -= (jt / ma) * tz;
    b.vx += (jt / mb) * tx; b.vz += (jt / mb) * tz;
    const rub = jt * 0.0036;
    a.spin = Math.max(0, a.spin - rub / ma);
    b.spin = Math.max(0, b.spin - rub / mb);

    if (!fresh || closing < 0.35) return;

    // Whoever carried the speed into the clash gets the better of it.
    const shareA = Math.max(0, van) / (Math.max(0, van) + Math.max(0, -vbn) + 1e-6);
    const base = closing * 0.95 + kick * 0.35;
    let toB = base * (0.2 + 1.2 * shareA) * Math.sqrt(ma) * (0.55 + 0.45 * a.spin);
    let toA = base * (0.2 + 1.2 * (1 - shareA)) * Math.sqrt(mb) * (0.55 + 0.45 * b.spin);
    if (a.dashT > 0) toB *= 1.3;
    if (b.dashT > 0) toA *= 1.3;

    const mods = [toA, toB];
    for (let who = 0; who < 2; who++) {
      const me = this.tops[who];
      const foe = this.tops[1 - who];
      const sx = who === 0 ? 1 : -1;
      if (me.phase === 'windup' && foe.dashT > 0) {
        me.phase = 'none';
        me.phaseT = 0;
        me.gauge = 0.3;
        me.stun = 0.45;
        this.events.push({ type: 'interrupt', who });
      } else if (me.phase === 'active' && me.spec.special === 'rush') {
        mods[1 - who] = mods[1 - who] * 1.2 + 0.8;
        mods[who] *= 0.45;
        me.specialHit = true;
        me.phaseT = 0;
        this.shove(1 - who, nx * sx * 4.6, nz * sx * 4.6);
        foe.stun = Math.max(foe.stun, 0.3);
      } else if (me.phase === 'active' && me.spec.special === 'riposte') {
        mods[1 - who] = mods[1 - who] + mods[who] * 0.4 + 1;
        mods[who] *= 0.2;
        me.specialHit = true;
        me.phaseT = 0;
        this.shove(1 - who, nx * sx * 5.5, nz * sx * 5.5);
        foe.stun = Math.max(foe.stun, 0.35);
        this.events.push({ type: 'riposte', who });
      }
    }
    this.hurt(0, 1, mods[1]);
    this.hurt(1, 0, mods[0]);
    const tip = 0.024;
    a.leanX -= nx * tip * mods[0]; a.leanZ -= nz * tip * mods[0];
    b.leanX += nx * tip * mods[1]; b.leanZ += nz * tip * mods[1];
    const power = Math.max(mods[0], mods[1]);
    if (power > 9) {
      (mods[1] > mods[0] ? b : a).vy += Math.min(2.4, power * 0.14);
    }
    this.events.push({
      type: 'hit', x: a.x + nx * a.r, y: (a.y + b.y) / 2 + 0.42, z: a.z + nz * a.r,
      nx, nz, power, by: mods[1] >= mods[0] ? 0 : 1,
    });
  }

  private judge(): void {
    const [a, b] = this.tops;
    for (const t of this.tops) {
      if (t.falling && t.y < -0.9) t.down = 'out';
      else if (t.armor <= 0) t.down = 'burst';
      else if (Math.hypot(t.leanX, t.leanZ) >= FALL_LEAN || t.spin <= 0) t.down = 'stop';
    }
    if (!a.down && !b.down && this.time < HARD_LIMIT) return;
    let loser: number;
    if (a.down && !b.down) loser = 0;
    else if (b.down && !a.down) loser = 1;
    else {
      // Simultaneous finish or time-up: remaining life decides, then the seeded coin.
      const la = a.spin + a.armor / a.spec.armor * 0.5;
      const lb = b.spin + b.armor / b.spec.armor * 0.5;
      loser = la === lb ? (this.rng.next() < 0.5 ? 0 : 1) : la < lb ? 0 : 1;
    }
    const t = this.tops[loser];
    this.reason = t.down ?? 'time';
    t.down = this.reason;
    this.tops[1 - loser].down = null;
    this.winner = 1 - loser;
    this.events.push({ type: 'end', loser, reason: this.reason });
  }

  /** After the verdict: keep things moving for the slow-motion shot, without new damage. */
  private settle(t: TopState): void {
    const r = Math.hypot(t.x, t.z);
    if (t.falling) {
      t.vy -= GRAVITY * DT;
      t.x += t.vx * DT; t.y = Math.max(-9, t.y + t.vy * DT); t.z += t.vz * DT;
      // Air drag keeps the loser near the ring, where the finish camera is looking.
      t.vx *= Math.exp(-1.6 * DT); t.vz *= Math.exp(-1.6 * DT);
      t.leanX += t.vx * 0.25 * DT;
      return;
    }
    const drag = Math.exp(-(t.down ? 2.2 : 1.4) * DT);
    t.vx *= drag; t.vz *= drag;
    t.x += t.vx * DT; t.z += t.vz * DT;
    const lim = ARENA_R - t.r;
    if (r > lim) { t.x *= lim / r; t.z *= lim / r; t.vx *= -0.4; t.vz *= -0.4; }
    const floor = this.arena.height(Math.min(r, lim));
    t.vy -= GRAVITY * DT;
    t.y = Math.max(floor, t.y + t.vy * DT);
    if (t.y === floor) t.vy = 0;
    if (t.down) {
      t.spin = Math.max(0, t.spin - 0.09 * DT);
      const mag = Math.hypot(t.leanX, t.leanZ) || 1;
      const want = Math.min(1.22, mag + 0.9 * DT);
      const rot = 5 * t.spin * 6 * DT;
      const lx = t.leanX * Math.cos(rot) - t.leanZ * Math.sin(rot);
      t.leanZ = ((t.leanX * Math.sin(rot) + t.leanZ * Math.cos(rot)) / mag) * want;
      t.leanX = (lx / mag) * want;
    } else {
      t.leanX *= 0.99; t.leanZ *= 0.99;
    }
  }
}
