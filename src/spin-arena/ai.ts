import { ARENA_R, angleDiff, bumperPositions } from './arenas';
import { Duel, LaunchPlan, PERFECT_PULL, QUAKE_RADIUS, SIPHON_RADIUS, TopInput } from './duel';
import { Rng } from './rng';

export type Difficulty = 'easy' | 'normal' | 'hard';

/** Skill is only perception and judgement: the AI drives the same inputs a player has. */
interface Skill {
  /** Ticks (1/120 s) between something happening and the AI seeing it. */
  delay: number;
  /** Ticks between decisions. */
  think: number;
  aimError: number;
  /** Chance to read a windup and answer it. */
  read: number;
  dashWill: number;
  edgeSense: number;
  pullError: number;
  effort: number;
}

const SKILLS: Record<Difficulty, Skill> = {
  easy: { delay: 46, think: 42, aimError: 0.6, read: 0.12, dashWill: 0.2, edgeSense: 0.55, pullError: 0.26, effort: 0.55 },
  normal: { delay: 30, think: 24, aimError: 0.28, read: 0.5, dashWill: 0.5, edgeSense: 0.85, pullError: 0.13, effort: 0.8 },
  hard: { delay: 20, think: 12, aimError: 0.1, read: 0.86, dashWill: 0.85, edgeSense: 1, pullError: 0.05, effort: 1 },
};

interface Seen {
  x: number; z: number; vx: number; vz: number; spin: number;
  phase: string; phaseT: number; dashCd: number; stun: number;
}

export class DuelAi {
  private rng: Rng;
  private skill: Skill;
  private memory: Seen[] = [];
  private nextThink = 0;
  private out: TopInput = { x: 0, z: 0, dash: false, special: false };
  private reading = false;
  private readRoll = false;
  private orbit: number;

  constructor(private who: number, difficulty: Difficulty, seed: number, private holdSpecial = false) {
    this.rng = new Rng(seed ^ 0x5bd1e995);
    this.skill = SKILLS[difficulty];
    this.orbit = this.rng.next() < 0.5 ? 1 : -1;
  }

  launchPlan(): LaunchPlan {
    return {
      pull: Math.max(0.2, Math.min(1, PERFECT_PULL + this.rng.gauss() * this.skill.pullError)),
      aim: Math.max(-1, Math.min(1, this.rng.gauss() * 0.45)),
    };
  }

  step(duel: Duel): TopInput {
    const o = duel.tops[1 - this.who];
    this.memory.push({
      x: o.x, z: o.z, vx: o.vx, vz: o.vz, spin: o.spin, phase: o.phase, phaseT: o.phaseT, dashCd: o.dashCd, stun: o.stun,
    });
    if (this.memory.length > this.skill.delay) this.memory.shift();
    this.out.dash = false;
    this.out.special = false;
    if (duel.tick >= this.nextThink) {
      this.nextThink = duel.tick + this.skill.think;
      this.decide(duel, this.memory[0]);
    }
    return this.out;
  }

  private decide(duel: Duel, foe: Seen): void {
    const me = duel.tops[this.who];
    const foeSpec = duel.tops[1 - this.who].spec;
    const sk = this.skill;
    const lead = sk.delay / 120;
    const fx = foe.x + foe.vx * (lead + 0.12);
    const fz = foe.z + foe.vz * (lead + 0.12);
    let dx = fx - me.x;
    let dz = fz - me.z;
    const dist = Math.hypot(dx, dz) || 1;
    dx /= dist; dz /= dist;
    const r = Math.hypot(me.x, me.z);
    const sp = me.spec.special;
    const closing = -((foe.vx - me.vx) * dx + (foe.vz - me.vz) * dz);

    let wx = dx;
    let wz = dz;
    let dash = false;

    // Baseline plan by temperament.
    const spinLead = me.spin - me.spec.critical - (foe.spin - foeSpec.critical);
    if (me.spec.id === 'lotus' && spinLead > -0.12) {
      // Outlast: circle away, keep near the middle.
      const away = dist < 2.6 ? 1 : 0.2;
      const centre = duel.arena.bumpers ? (r < 2 ? -0.5 : 0) : 0.22;
      wx = -dx * away - dz * this.orbit * 0.7 - me.x * centre;
      wz = -dz * away + dx * this.orbit * 0.7 - me.z * centre;
      dash = dist < 1.9 && closing > 3 && this.rng.next() < sk.dashWill * 0.55;
    } else if (me.spec.id === 'wok') {
      // Hold the centre, let them come, then lean in.
      if (dist > 2.6) { wx = dx * 0.5 - me.x * 0.3; wz = dz * 0.5 - me.z * 0.3; }
      dash = dist < 2.6 && this.rng.next() < sk.dashWill * 0.6;
    } else {
      dash = dist > 1.5 && dist < 3.6 && this.rng.next() < sk.dashWill * (me.spec.id === 'ember' ? 0.8 : 0.6);
    }
    if (me.spin < me.spec.critical + 0.1 && spinLead < 0) dash = dash || (dist < 3 && this.rng.next() < sk.dashWill);

    // Read the opponent's special.
    if (foe.phase !== 'none') {
      if (!this.reading) {
        this.reading = true;
        this.readRoll = this.rng.next() < sk.read;
      }
      if (this.readRoll) {
        const special = foeSpec.special;
        if (foe.phase === 'windup' && foe.phaseT > 0.34 && dist < 2.4 && me.dashCd <= 0) {
          wx = dx; wz = dz; dash = true;
        } else if (special === 'rush') {
          wx = -dz * this.orbit; wz = dx * this.orbit;
          dash = foe.phaseT < 0.24 || foe.phase === 'active';
        } else if (special === 'quake' && foe.phase === 'windup') {
          wx = -dx; wz = -dz; dash = dist < QUAKE_RADIUS;
        } else if (special === 'siphon') {
          wx = -dx; wz = -dz; dash = dist < SIPHON_RADIUS + 0.6;
        } else if (special === 'riposte') {
          wx = -dx; wz = -dz; dash = dist < 1.9 && closing > 1;
        }
      }
    } else this.reading = false;

    // Own special: only when it can matter.
    let special = false;
    if (me.gauge >= 1 && !this.holdSpecial) {
      const patience = 0.35 + 0.65 * sk.read;
      const good =
        sp === 'rush' ? dist > 1.4 && dist < 4.4 && (foe.dashCd > 0.5 || foe.stun > 0 || this.rng.next() < 0.12)
        : sp === 'quake' ? dist < 2.7
        : sp === 'siphon' ? dist < 2.5 && spinLead < 0.45
        : dist < 2.8 && closing > 0.5;
      special = good ? this.rng.next() < patience : this.rng.next() < 0.03 * (1 - sk.read);
    }

    const err = this.rng.gauss() * sk.aimError;
    let x = wx * Math.cos(err) - wz * Math.sin(err);
    let z = wx * Math.sin(err) + wz * Math.cos(err);
    const m = Math.hypot(x, z) || 1;
    x /= m; z /= m;

    // Stay away from exits and drums.
    const gates = duel.arena.gaps.length > 0;
    if (gates && r > 2.7) {
      const ang = Math.atan2(me.z, me.x);
      const near = duel.arena.gaps.some((g) => Math.abs(angleDiff(ang, g.angle)) < g.half + 0.35);
      const outward = (me.vx * me.x + me.vz * me.z) / r;
      const need = sk.edgeSense * ((r - 2.7) / (ARENA_R - 2.7)) * (near ? 2.4 : 0.7) + (near && outward > 2 ? sk.edgeSense : 0);
      x -= (me.x / r) * need; z -= (me.z / r) * need;
      if (dash && (x * me.x + z * me.z) / r > 0.35 && this.rng.next() < sk.edgeSense) dash = false;
      if (near && outward > 3.4 && r > 3.3 && this.rng.next() < sk.edgeSense * 0.75) {
        x = -me.x / r; z = -me.z / r; dash = true;
      }
    }
    for (const p of bumperPositions(duel.arena, duel.time + 0.25)) {
      const bx = me.x - p.x;
      const bz = me.z - p.z;
      const bd = Math.hypot(bx, bz) || 1;
      if (bd < 1.9) { x += (bx / bd) * 0.6 * sk.edgeSense; z += (bz / bd) * 0.6 * sk.edgeSense; }
    }
    const mag = Math.max(1, Math.hypot(x, z));
    this.out.x = (x / mag) * sk.effort;
    this.out.z = (z / mag) * sk.effort;
    this.out.dash = dash;
    this.out.special = special;
  }
}
