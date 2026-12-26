import {
  COMMUTER_RANKS,
  CROWD_SPECS,
  CommuterRank,
  CrowdEntity,
  CrowdKind,
  MrtEvent,
  MrtGameStatus,
  MrtInputState,
  MrtSnapshot,
  PlayerState,
} from './types';

/** Corridor physical geometry (matches neochi-hitsuji's tight, dramatic tilted runway proportions!) */
export const CORRIDOR_HALF_W = 3.25;
export const CORRIDOR_TOP_Z = -10.6;
export const CORRIDOR_BOTTOM_Z = 4.5;
export const LOSE_LINE_Z = 4.65;
export const DANGER_ZONE_START_Z = 2.05;
export const PLAYER_START_Z = 1.1;
export const PLAYER_MIN_Z = -6.8;
export const PLAYER_RADIUS = 0.45;
export const PUNCH_DURATION = 0.24;
export const PUNCH_COOLDOWN = 1.6;
export const PUNCH_RANGE_Z = 2.35;
export const PUNCH_RANGE_X = 1.7;

export function getCommuterRank(elapsedSec: number): {
  rank: CommuterRank;
  nextRank: { title: string; remainingSec: number } | null;
} {
  let idx = 0;
  for (let i = COMMUTER_RANKS.length - 1; i >= 0; i--) {
    if (elapsedSec >= COMMUTER_RANKS[i].minSec) {
      idx = i;
      break;
    }
  }
  const rank = COMMUTER_RANKS[idx];
  const next = COMMUTER_RANKS[idx + 1];
  return {
    rank,
    nextRank: next
      ? {
          title: next.title,
          remainingSec: Math.max(0.1, Number((next.minSec - elapsedSec).toFixed(1))),
        }
      : null,
  };
}

/** Converts survival seconds into a humorous Taipei morning rush-hour clock ("上午 08:13") */
export function formatCommuteClock(elapsedSec: number): string {
  const totalMinutes = Math.floor(elapsedSec);
  const hour = 8 + Math.floor(totalMinutes / 60);
  const min = totalMinutes % 60;
  const hh = String(hour).padStart(2, '0');
  const mm = String(min).padStart(2, '0');
  return `上午 ${hh}:${mm}`;
}

export function formatStopwatch(elapsedSec: number): string {
  const total = Math.max(0, Math.floor(elapsedSec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export class MrtDashSimulation {
  public status: MrtGameStatus = 'title';
  public elapsed = 0;
  public dodgedCount = 0;
  public punchedCount = 0;
  public waveLevel = 1;
  public player: PlayerState;
  public crowds: CrowdEntity[] = [];
  public culpritKind: CrowdKind = 'commuter';
  public culpritShirtIdx = 0;

  private nextId = 1;
  private spawnAccum = 0;
  private patternAccum = 0;
  private titleSpawnAccum = 0;
  private rng: () => number;
  private lastBumpSoundAt = -1;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    this.player = this.makeInitialPlayer();
    this.seedTitleDemoCrowds();
  }

  private makeInitialPlayer(): PlayerState {
    return {
      x: 0,
      z: PLAYER_START_Z,
      vx: 0,
      vz: 0,
      radius: PLAYER_RADIUS,
      facingAngle: 0, // 0 = facing camera on title; Math.PI = facing upstream during play
      stumbleTimer: 0,
      hitCooldown: 0,
      punchTimer: 0,
      punchCooldown: 0,
      punchCooldownMax: PUNCH_COOLDOWN,
      punchHand: 1,
      squash: 0,
      falling: false,
      fallY: 0,
      fallVy: 0,
      fallRot: 0,
      stepPhase: 0,
    };
  }

  private seedTitleDemoCrowds(): void {
    this.crowds = [];
    for (let i = 0; i < 9; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (1.25 + this.rng() * 1.45);
      const z = CORRIDOR_TOP_Z + 1.2 + i * 1.55;
      const kind: CrowdKind = i === 4 ? 'luggage' : i % 3 === 0 ? 'backpacker' : 'commuter';
      this.spawnEntity(kind, x, z);
    }
  }

  resetToTitle(): void {
    this.status = 'title';
    this.elapsed = 0;
    this.dodgedCount = 0;
    this.punchedCount = 0;
    this.waveLevel = 1;
    this.player = this.makeInitialPlayer();
    this.spawnAccum = 0;
    this.patternAccum = 0;
    this.titleSpawnAccum = 0;
    this.lastBumpSoundAt = -1;
    this.seedTitleDemoCrowds();
  }

  start(): void {
    this.status = 'playing';
    this.elapsed = 0;
    this.dodgedCount = 0;
    this.punchedCount = 0;
    this.waveLevel = 1;
    this.culpritKind = 'commuter';
    this.culpritShirtIdx = 0;
    this.player = this.makeInitialPlayer();
    this.player.facingAngle = Math.PI;
    this.crowds = [];
    this.spawnAccum = 0.2;
    this.patternAccum = 0;
    this.lastBumpSoundAt = -1;

    // Immediate lively opening stream pouring out from the MRT train doors at the top!
    this.spawnEntity('commuter', -1.8, CORRIDOR_TOP_Z + 1.2);
    this.spawnEntity('commuter', 1.6, CORRIDOR_TOP_Z + 2.4);
    this.spawnEntity('backpacker', -0.4, CORRIDOR_TOP_Z + 0.4);
  }

  pause(): void {
    if (this.status === 'playing') this.status = 'paused';
  }

  resume(): void {
    if (this.status === 'paused') this.status = 'playing';
  }

  spawnEntity(kind: CrowdKind, x: number, z = CORRIDOR_TOP_Z - 0.35, speedMult = 1): CrowdEntity {
    const spec = CROWD_SPECS[kind];
    const clampedX = Math.max(
      -CORRIDOR_HALF_W + spec.radius + 0.08,
      Math.min(CORRIDOR_HALF_W - spec.radius - 0.08, x)
    );
    const speed =
      (spec.speedMin + this.rng() * (spec.speedMax - spec.speedMin)) * speedMult;
    const entity: CrowdEntity = {
      id: this.nextId++,
      kind,
      x: clampedX,
      z,
      vx: 0,
      vz: speed,
      radius: spec.radius,
      mass: spec.mass,
      baseSpeed: speed,
      swayPhase: this.rng() * Math.PI * 2,
      swayAmp: kind === 'phone_dasher' ? 0.08 : kind === 'luggage' ? 0.14 : 0.35,
      shirtColorIdx: Math.floor(this.rng() * 6),
      falling: false,
      punched: false,
      stunTimer: 0,
      hp: kind === 'luggage' ? 2 : 1,
      fallY: 0,
      fallVy: 0,
      fallRot: 0,
      counted: false,
      hitFlash: 0,
    };
    this.crowds.push(entity);
    return entity;
  }

  private spawnWaveFormation(events: MrtEvent[]): void {
    const t = this.elapsed;
    const speedScale = 1 + Math.min(0.42, t * 0.0065);
    const roll = this.rng();

    // Ensure every wave ALWAYS leaves a fair, weaveable gap for skilled players!
    const gapX = (this.rng() - 0.5) * (CORRIDOR_HALF_W * 1.35);
    const gapHalfW = Math.max(0.88, 1.18 - Math.min(0.28, t * 0.004));

    if (t >= 18 && roll < 0.24) {
      // Formation A: Subway Door Rush Wall with a clear weave gap!
      const lanes = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];
      for (const lx of lanes) {
        if (Math.abs(lx - gapX) < gapHalfW) continue;
        const kind: CrowdKind = this.rng() < 0.22 ? 'backpacker' : 'commuter';
        this.spawnEntity(kind, lx + (this.rng() - 0.5) * 0.2, CORRIDOR_TOP_Z - this.rng() * 0.7, speedScale);
      }
      events.push({ type: 'wave' });
    } else if (t >= 10 && roll < 0.52) {
      // Formation B: Giant Luggage Bulldozer flanked by commuters
      const bx = (this.rng() - 0.5) * 3.8;
      this.spawnEntity('luggage', bx, CORRIDOR_TOP_Z - 0.3, speedScale);
      const flankX = bx > 0 ? bx - 2.2 : bx + 2.2;
      this.spawnEntity('commuter', flankX, CORRIDOR_TOP_Z - 0.9, speedScale);
      this.spawnEntity('commuter', flankX + (bx > 0 ? -0.75 : 0.75), CORRIDOR_TOP_Z - 1.4, speedScale);
    } else if (t >= 16 && roll < 0.74) {
      // Formation C: Phone-scrolling speed dasher aiming near player's lane!
      const targetX = this.player.x + (this.rng() - 0.5) * 1.1;
      this.spawnEntity('phone_dasher', targetX, CORRIDOR_TOP_Z - 0.2, speedScale);
      this.spawnEntity('commuter', -targetX * 0.6, CORRIDOR_TOP_Z - 0.8, speedScale);
    } else {
      // Formation D: Organic staggered crowd stream pouring out of both door sides
      const count = t < 8 ? 2 : t < 24 ? 3 : 4;
      for (let i = 0; i < count; i++) {
        const x = (this.rng() - 0.5) * (CORRIDOR_HALF_W * 1.78);
        const kindRoll = this.rng();
        const kind: CrowdKind =
          t > 12 && kindRoll < 0.14
            ? 'luggage'
            : kindRoll < 0.36
              ? 'backpacker'
              : t > 22 && kindRoll > 0.86
                ? 'phone_dasher'
                : 'commuter';
        this.spawnEntity(kind, x, CORRIDOR_TOP_Z - i * 0.55, speedScale);
      }
    }
  }

  /** Unleashes a comedic cartoon punch that sends blocking commuters flying off the platform! */
  triggerPunch(): MrtEvent[] {
    if (this.status !== 'playing') return [];
    const p = this.player;
    if (p.falling || p.punchCooldown > 0) return [];

    p.punchTimer = PUNCH_DURATION;
    p.punchHand = p.punchHand === 1 ? -1 : 1;
    p.squash = 0.65;
    // Small heroic forward step burst when swinging!
    p.vz = Math.min(p.vz, -2.4);

    let hitCount = 0;
    let koCount = 0;
    let hitCenterX = p.x;
    let hitCenterZ = p.z - 0.9;
    let mainKind: CrowdKind | undefined;

    for (const c of this.crowds) {
      if (c.falling) continue;
      const dx = c.x - p.x;
      const dz = c.z - p.z; // negative = upstream in front of hero
      const inFront = dz <= 0.75 + c.radius * 0.5 && dz >= -(PUNCH_RANGE_Z + c.radius * 0.65);
      const inWidth = Math.abs(dx) <= PUNCH_RANGE_X + c.radius * 0.5;
      if (!inFront || !inWidth) continue;

      hitCount += 1;
      c.hp -= 1;
      c.hitFlash = 1.0;
      if (hitCount === 1) {
        hitCenterX = c.x;
        hitCenterZ = c.z;
        mainKind = c.kind;
      }

      const sideSign = Math.abs(dx) < 0.12 ? (p.punchHand > 0 ? 1 : -1) : Math.sign(dx);

      if (c.hp <= 0) {
        // Comic home-run KO: launch commuter spinning high into the clouds!
        koCount += 1;
        this.punchedCount += 1;
        if (!c.counted) {
          c.counted = true;
          this.dodgedCount += 1;
        }
        c.falling = true;
        c.punched = true;
        c.fallVy = 7.4 + this.rng() * 2.4;
        c.vx = sideSign * (7.2 + this.rng() * 3.0);
        c.vz = -6.8 - this.rng() * 2.5;
      } else {
        // Heavy luggage traveler gets blasted backward + dizzy stun (2nd punch KOs!)
        c.z -= 1.65;
        c.vz = -3.8;
        c.vx = sideSign * 3.4;
        c.stunTimer = 0.65;
      }
    }

    // Multi-hit bonus: hitting 2+ commuters cuts cooldown in half for exhilarating crowd combos!
    const cd = hitCount >= 2 ? PUNCH_COOLDOWN * 0.55 : PUNCH_COOLDOWN;
    p.punchCooldown = cd;
    p.punchCooldownMax = cd;

    if (hitCount > 0) {
      return [
        {
          type: 'punch_hit',
          kind: mainKind,
          hitCount,
          koCount,
          x: hitCenterX,
          z: hitCenterZ,
          intensity: Math.min(1.8, 0.85 + hitCount * 0.3),
        },
      ];
    }
    return [{ type: 'punch_swing', x: p.x, z: p.z - 0.7 }];
  }

  update(dtSec: number, input: MrtInputState): MrtEvent[] {
    const dt = Math.min(0.05, Math.max(0, dtSec));
    const events: MrtEvent[] = [];

    if (this.status === 'paused') return events;

    if (this.status === 'title') {
      // Alive background showcase on the title screen: commuters run past on both sides of the hero!
      this.titleSpawnAccum += dt;
      if (this.titleSpawnAccum >= 0.42) {
        this.titleSpawnAccum = 0;
        const side = this.rng() < 0.5 ? -1 : 1;
        const x = side * (1.25 + this.rng() * 1.5);
        const kind: CrowdKind =
          this.rng() < 0.14 ? 'luggage' : this.rng() < 0.36 ? 'backpacker' : 'commuter';
        this.spawnEntity(kind, x, CORRIDOR_TOP_Z - 0.3, 0.92);
      }
      this.stepCrowdsOnly(dt, true);
      return events;
    }

    if (this.status === 'over') {
      // Let falling player & remaining crowds finish tumbling cleanly
      this.stepFallingPlayer(dt);
      this.stepCrowdsOnly(dt, false);
      return events;
    }

    // === PLAYING STATE ===
    this.elapsed += dt;
    this.waveLevel = 1 + Math.floor(this.elapsed / 12);

    // 1. Spawn escalating waves of exiting MRT commuters
    const spawnInterval = Math.max(0.32, 0.86 - Math.min(0.48, this.elapsed * 0.0085));
    this.spawnAccum += dt;
    if (this.spawnAccum >= spawnInterval) {
      this.spawnAccum -= spawnInterval;
      const speedScale = 1 + Math.min(0.42, this.elapsed * 0.0065);
      const x = (this.rng() - 0.5) * (CORRIDOR_HALF_W * 1.76);
      const r = this.rng();
      const kind: CrowdKind =
        this.elapsed >= 15 && r < 0.14
          ? 'phone_dasher'
          : this.elapsed >= 6 && r < 0.28
            ? 'luggage'
            : r < 0.54
              ? 'backpacker'
              : 'commuter';
      this.spawnEntity(kind, x, CORRIDOR_TOP_Z - 0.25, speedScale);
    }

    const patternInterval = Math.max(1.85, 3.6 - Math.min(1.5, this.elapsed * 0.025));
    this.patternAccum += dt;
    if (this.patternAccum >= patternInterval) {
      this.patternAccum -= patternInterval;
      this.spawnWaveFormation(events);
    }

    // 2. Player movement (responsive lateral dodge + upstream pushback recovery!)
    const p = this.player;
    if (p.stumbleTimer > 0) p.stumbleTimer = Math.max(0, p.stumbleTimer - dt);
    if (p.hitCooldown > 0) p.hitCooldown = Math.max(0, p.hitCooldown - dt);
    if (p.punchTimer > 0) p.punchTimer = Math.max(0, p.punchTimer - dt);
    if (p.punchCooldown > 0) p.punchCooldown = Math.max(0, p.punchCooldown - dt);
    if (p.squash > 0) p.squash = Math.max(0, p.squash - dt * 5.5);

    let moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let moveZ = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    if (Math.abs(input.dragDx) > 0.001 || Math.abs(input.dragDz) > 0.001) {
      moveX = Math.max(-1.4, Math.min(1.4, moveX + input.dragDx));
      moveZ = Math.max(-1.4, Math.min(1.4, moveZ + input.dragDz));
    }

    const maxLatSpeed = 5.4;
    const maxUpSpeed = 4.05;
    const maxDownSpeed = 2.8;
    const controlFactor = p.stumbleTimer > 0 ? 0.58 : 1.0;

    const targetVx = moveX * maxLatSpeed * controlFactor;
    const targetVz =
      moveZ < 0
        ? moveZ * maxUpSpeed * controlFactor
        : moveZ > 0
          ? moveZ * maxDownSpeed * controlFactor
          : 0.35; // gentle natural crowd-draft pull backward when completely idle!

    const accel = 16.0;
    p.vx += (targetVx - p.vx) * Math.min(1, dt * accel);
    // Keep external shove impulse when knocked backward while letting player fight upstream
    const zBlend = p.vz > targetVz + 0.8 ? 5.2 : 12.0;
    p.vz += (targetVz - p.vz) * Math.min(1, dt * zBlend);

    p.x += p.vx * dt;
    p.z += p.vz * dt;

    // Clamp to corridor rails & top barrier
    const maxX = CORRIDOR_HALF_W - p.radius - 0.06;
    if (p.x < -maxX) {
      p.x = -maxX;
      p.vx = Math.max(0, p.vx);
    } else if (p.x > maxX) {
      p.x = maxX;
      p.vx = Math.min(0, p.vx);
    }
    if (p.z < PLAYER_MIN_Z) {
      p.z = PLAYER_MIN_Z;
      p.vz = Math.max(0, p.vz);
    }

    const speedMag = Math.hypot(p.vx, p.vz);
    p.stepPhase += dt * (4.5 + speedMag * 2.1);

    // 3. Advance crowds + crowd-to-crowd soft separation physics
    this.stepCrowdsOnly(dt, false);

    // 4. Resolve soft circle-to-circle crowd shove against player (the heart of neochi-hitsuji!)
    for (const c of this.crowds) {
      if (c.falling) continue;
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const minDist = p.radius + c.radius;
      const distSq = dx * dx + dz * dz;

      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = minDist - dist;
        const nx = dx / dist;
        const nz = dz / dist;

        const spec = CROWD_SPECS[c.kind];
        const totalMass = c.mass + 1.15;
        const playerShare = c.mass / totalMass;
        const crowdShare = 1.15 / totalMass;

        // Physically separate player & commuter
        p.x += nx * overlap * (0.65 + playerShare * 0.55);
        p.z += Math.max(0.28, nz) * overlap * (0.72 + playerShare * 0.65);
        c.x -= nx * overlap * crowdShare * 0.7;
        c.z -= nz * overlap * crowdShare * 0.35;

        // Apply bouncy downstream shove velocity (heavier luggage = massive bulldoze shove!)
        const shoveZ = (2.7 + c.baseSpeed * 0.72) * spec.pushPower;
        p.vz = Math.max(p.vz, shoveZ);
        p.vx += nx * (2.6 * spec.pushPower);
        c.vx -= nx * 1.1;

        p.stumbleTimer = Math.max(p.stumbleTimer, 0.14 + 0.05 * spec.pushPower);
        p.squash = 1.0;
        c.hitFlash = 1.0;

        // Track exact culprit for hilarious Game Over callout!
        this.culpritKind = c.kind;
        this.culpritShirtIdx = c.shirtColorIdx;

        if (this.elapsed - this.lastBumpSoundAt > 0.11) {
          this.lastBumpSoundAt = this.elapsed;
          events.push({
            type: 'bump',
            kind: c.kind,
            intensity: Math.min(1.5, spec.pushPower * 0.7),
            x: (p.x + c.x) * 0.5,
            z: (p.z + c.z) * 0.5,
          });
        }
      }

      // Count dodged commuter once it passes cleanly behind the player!
      if (!c.counted && c.z > p.z + p.radius + c.radius * 0.6) {
        c.counted = true;
        this.dodgedCount += 1;
        events.push({ type: 'passed', kind: c.kind });
      }
    }

    // Re-clamp X after crowd collisions
    if (p.x < -maxX) p.x = -maxX;
    if (p.x > maxX) p.x = maxX;

    // 5. Check bottom drop-off lose condition ("被擠出黃線外就搭不到這班車！")
    if (p.z > LOSE_LINE_Z) {
      this.status = 'over';
      p.falling = true;
      p.fallVy = 2.6;
      p.vz = Math.max(2.4, p.vz);
      events.push({ type: 'gameover', kind: this.culpritKind });
    }

    return events;
  }

  private stepFallingPlayer(dt: number): void {
    const p = this.player;
    if (!p.falling) return;
    p.fallVy -= 18 * dt;
    p.fallY += p.fallVy * dt;
    p.z += p.vz * dt * 0.65;
    p.fallRot += dt * 7.5;
  }

  private stepCrowdsOnly(dt: number, avoidCenterOnTitle: boolean): void {
    // Advance each commuter
    for (let i = this.crowds.length - 1; i >= 0; i--) {
      const c = this.crowds[i];
      if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt * 4);

      if (c.falling) {
        c.fallVy -= 19.5 * dt;
        c.fallY += c.fallVy * dt;
        if (c.punched) {
          c.x += c.vx * dt;
          c.z += c.vz * dt;
          c.fallRot += dt * 15.5;
        } else {
          c.z += c.vz * dt * 0.55;
          c.x += c.vx * dt * 0.4;
          c.fallRot += dt * 6.8;
        }
        if (c.fallY < -6.5 || c.z < CORRIDOR_TOP_Z - 9) {
          this.crowds.splice(i, 1);
        }
        continue;
      }

      if (c.stunTimer > 0) {
        c.stunTimer = Math.max(0, c.stunTimer - dt);
        c.vx *= Math.pow(0.05, dt);
        c.vz *= Math.pow(0.08, dt);
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        const maxX = CORRIDOR_HALF_W - c.radius - 0.05;
        c.x = Math.max(-maxX, Math.min(maxX, c.x));
        c.z = Math.max(CORRIDOR_TOP_Z + 0.2, c.z);
        continue;
      }

      c.swayPhase += dt * (2.6 + c.baseSpeed * 0.5);
      const swayVx = Math.sin(c.swayPhase) * c.swayAmp;
      c.vx += (swayVx - c.vx) * Math.min(1, dt * 6);
      c.vz += (c.baseSpeed - c.vz) * Math.min(1, dt * 5);

      // On Title screen, gently part around the center hero so it looks lively and clean!
      if (avoidCenterOnTitle) {
        const dx = c.x - this.player.x;
        const dz = c.z - this.player.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.55) {
          c.vx += (dx >= 0 ? 1 : -1) * 5.2 * dt;
        }
      }

      c.x += c.vx * dt;
      c.z += c.vz * dt;

      // Bounce gently off left/right corridor rails
      const maxX = CORRIDOR_HALF_W - c.radius - 0.05;
      if (c.x < -maxX) {
        c.x = -maxX;
        c.vx = Math.abs(c.vx) * 0.5;
      } else if (c.x > maxX) {
        c.x = maxX;
        c.vx = -Math.abs(c.vx) * 0.5;
      }

      // Tumble comically off the bottom platform edge!
      if (c.z > CORRIDOR_BOTTOM_Z + 0.15) {
        c.falling = true;
        c.fallVy = 2.2 + this.rng() * 1.4;
        if (this.status === 'playing' && !c.counted) {
          c.counted = true;
          this.dodgedCount += 1;
        }
      }
    }

    // Crowd-to-crowd soft separation so commuters organically jostle & flow around luggage!
    const n = this.crowds.length;
    for (let i = 0; i < n; i++) {
      const a = this.crowds[i];
      if (a.falling) continue;
      for (let j = i + 1; j < n; j++) {
        const b = this.crowds[j];
        if (b.falling) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const minDist = (a.radius + b.radius) * 0.94;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.0001 && dSq < minDist * minDist) {
          const d = Math.sqrt(dSq);
          const overlap = (minDist - d) * 0.45;
          const nx = dx / d;
          const nz = dz / d;
          const total = a.mass + b.mass;
          const fa = b.mass / total;
          const fb = a.mass / total;
          a.x -= nx * overlap * fa;
          a.z -= nz * overlap * fa * 0.45;
          b.x += nx * overlap * fb;
          b.z += nz * overlap * fb * 0.45;
        }
      }
    }
  }

  getSnapshot(): MrtSnapshot {
    const dangerRatio = Math.max(
      0,
      Math.min(1, (this.player.z - DANGER_ZONE_START_Z) / (LOSE_LINE_Z - DANGER_ZONE_START_Z))
    );
    const { rank, nextRank } = getCommuterRank(this.elapsed);
    return {
      status: this.status,
      elapsed: this.elapsed,
      dodgedCount: this.dodgedCount,
      punchedCount: this.punchedCount,
      dangerRatio,
      inDangerZone: this.status === 'playing' && dangerRatio > 0.18,
      player: this.player,
      crowds: this.crowds,
      culpritKind: this.culpritKind,
      culpritShirtIdx: this.culpritShirtIdx,
      rank,
      nextRank,
      commuteClockText: formatCommuteClock(this.elapsed),
      waveLevel: this.waveLevel,
    };
  }
}
