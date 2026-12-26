import { GRID, MODES, DIFFICULTY, FOOD_TYPES } from './config.js';
import { BOT_DIFFICULTY, BotController } from './ai.js';

const DIRS = {
  up: { x: 0, z: -1 },
  down: { x: 0, z: 1 },
  left: { x: -1, z: 0 },
  right: { x: 1, z: 0 },
};

export const MATCH_DURATION = 90;
export const RESPAWN_DELAY = 2;
export const INVINCIBLE_DURATION = 2.5;
export const BLADE_DURATION = 3.5;
export const BLADE_CHARGES_MAX = 1;
export const BLADE_MIN_SURVIVOR_LEN = 2;
export const SLASH_IMMUNITY_DURATION = 0.9;
export const POST_SLASH_GRACE = 0.45;
export const SPIN_REACTION_DURATION = 0.5;
export const SPIN_ANIM_90 = 0.8;
export const SPIN_ANIM_180 = 1.0;
const TELEGRAPH = 1.5;
const PENALTY_RATIO = 0.25;

function makePlayer(id, cells, dir) {
  return {
    id,
    cells,
    dir: { ...dir },
    queue: [],
    progress: 0,
    stepAccum: 0,
    stepDuration: 0.13,
    score: 0,
    combo: 0,
    comboTimer: 0,
    maxCombo: 0,
    eaten: 0,
    crashes: 0,
    slashes: 0,
    energy: 1,
    boostHeld: false,
    boosting: false,
    boostCooldown: 0,
    overclockTimer: 0,
    bladeCharges: BLADE_CHARGES_MAX,
    bladeTimer: 0,
    bladeGraceTimer: 0,
    slashImmunityTimer: 0,
    alive: true,
    respawnTimer: 0,
    invincibleTimer: 0,
    cause: null,
  };
}

export class Game {
  constructor(onEvent) {
    this.onEvent = onEvent || (() => {});
    this.modeKey = 'classic';
    this.diffKey = 'standard';
    this.versus = true;
    this.botDiff = null;
    this.bot = new BotController(1, 'medium');
    this.status = 'menu';
    this.reset();
  }

  get mode() { return MODES[this.modeKey]; }
  get diff() { return DIFFICULTY[this.diffKey]; }
  get isBotMatch() { return Boolean(this.versus && this.botDiff); }
  get totalEaten() { return this.players.reduce((s, p) => s + p.eaten, 0); }
  get remaining() { return Math.max(0, MATCH_DURATION - this.elapsed); }

  reset() {
    const c = Math.floor(GRID / 2);
    this.players = this.versus
      ? [
          makePlayer(0, Array.from({ length: 5 }, (_, i) => ({ x: 5 - i, z: c - 3 })), DIRS.right),
          makePlayer(1, Array.from({ length: 5 }, (_, i) => ({ x: GRID - 6 + i, z: c + 3 })), DIRS.left),
        ]
      : [makePlayer(0, Array.from({ length: 5 }, (_, i) => ({ x: c - i, z: c })), DIRS.right)];

    this.obstacles = [];
    this.foods = [];
    this.elapsed = 0;
    this.countdown = 0;
    this.specialTimer = 5;
    this.nextHazardAt = this.diff.hazardRate;
    this.warnedTen = false;
    this.winner = null;
    this.status = 'menu';
    this.stepDuration = this.diff.baseStep;
    this.tableTurns = 0;
    this.tableYaw = 0;
    this.spinPhase = null;
    this.spinAnimDuration = 0;
    this.spinAnimElapsed = 0;
    this.spinReactionTimer = 0;
    this.spinFromYaw = 0;
    this.spinToYaw = 0;
    this.spinDeltaDeg = 0;
    this.spinTriggerPlayerId = 0;
  }

  start(modeKey, diffKey, versus = true, botDiff = null) {
    this.modeKey = MODES[modeKey] ? modeKey : 'classic';
    this.diffKey = DIFFICULTY[diffKey] ? diffKey : 'standard';
    this.versus = versus !== false;
    this.botDiff = this.versus && botDiff && BOT_DIFFICULTY[botDiff] ? botDiff : null;
    this.bot.reset(this.botDiff || 'medium');
    this.reset();
    this.status = 'countdown';
    this.countdown = 3;
    for (let i = 0; i < (this.versus ? 5 : 1); i++) this.spawnFood(i);
    this.onEvent('start', {
      mode: this.modeKey,
      diff: this.diffKey,
      versus: this.versus,
      botDiff: this.botDiff,
    });
  }

  setBoost(held, playerId = 0) {
    const p = this.players[playerId];
    if (p) p.boostHeld = held;
  }

  /** Activate the one-time-per-match Energy Blade Slash (3.5s) to sever a rival's tail! */
  activateBlade(playerId = 0) {
    if (this.status !== 'playing') return false;
    const p = this.players[playerId];
    if (!p || !p.alive || p.bladeCharges <= 0 || p.bladeTimer > 0) return false;
    p.bladeCharges -= 1;
    p.bladeTimer = BLADE_DURATION;
    this.onEvent('bladeStart', { playerId: p.id, duration: BLADE_DURATION, at: p.cells[0] });
    return true;
  }

  /** Trigger a dramatic 90° / 180° / 270° whole-table rotation followed by a 0.5s reaction pause */
  triggerTableSpin(playerId = 0, forcedTurns = null) {
    const deltaTurns =
      forcedTurns === 1 || forcedTurns === 2 || forcedTurns === 3
        ? forcedTurns
        : 1 + Math.floor(Math.random() * 3);
    this.spinFromYaw = this.tableYaw;
    this.tableTurns += deltaTurns;
    this.spinToYaw = this.tableTurns * (Math.PI * 0.5);
    this.spinDeltaDeg = deltaTurns * 90;
    this.spinAnimDuration = deltaTurns === 2 ? SPIN_ANIM_180 : SPIN_ANIM_90;
    this.spinAnimElapsed = 0;
    this.spinReactionTimer = SPIN_REACTION_DURATION;
    this.spinPhase = 'spinning';
    this.spinTriggerPlayerId = playerId;
    for (const p of this.players) {
      p.queue.length = 0;
      p.boostHeld = false;
      p.boosting = false;
    }
    this.onEvent('tableSpinStart', {
      playerId,
      deltaTurns,
      degrees: this.spinDeltaDeg,
      totalDeg: ((this.tableTurns % 4) * 90),
      duration: this.spinAnimDuration,
      reactionTime: SPIN_REACTION_DURATION,
    });
    return this.spinDeltaDeg;
  }

  queueDirection(name, playerId = 0) {
    const allowBuffer = this.status === 'countdown' || (this.status === 'playing' && this.spinPhase === 'reacting');
    if ((this.status !== 'playing' && this.status !== 'countdown') || !DIRS[name]) return false;
    if (this.status === 'playing' && this.spinPhase === 'spinning') return false;
    const p = this.players[playerId];
    if (!p || !p.alive) return false;
    const d = DIRS[name];
    if (allowBuffer) {
      // Allow buffering 1 initial turn during countdown or post-spin 0.5s reaction window
      if (d.x === -p.dir.x && d.z === -p.dir.z) return false;
      if (d.x === p.dir.x && d.z === p.dir.z) {
        p.queue.length = 0;
        return false;
      }
      p.queue = [{ ...d }];
      return true;
    }
    const last = p.queue.length ? p.queue[p.queue.length - 1] : p.dir;
    if (d.x === -last.x && d.z === -last.z) return false;
    if (d.x === last.x && d.z === last.z) return false;
    if (p.queue.length >= 3) return false;
    p.queue.push({ ...d });
    return true;
  }

  update(dt) {
    if (this.status === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.countdown = 0;
        this.status = 'playing';
        this.onEvent('go');
      }
      return;
    }
    if (this.status !== 'playing') return;
    dt = Math.min(dt, 0.1);

    // Whole-table rotation animation + 0.5s post-spin reaction freeze
    if (this.spinPhase === 'spinning') {
      this.spinAnimElapsed += dt;
      const t = clamp01(this.spinAnimElapsed / Math.max(0.01, this.spinAnimDuration));
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.tableYaw = this.spinFromYaw + (this.spinToYaw - this.spinFromYaw) * ease;
      if (this.spinAnimElapsed >= this.spinAnimDuration) {
        this.tableYaw = this.spinToYaw;
        this.spinPhase = 'reacting';
        this.spinReactionTimer = SPIN_REACTION_DURATION;
        this.onEvent('tableSpinReact', {
          playerId: this.spinTriggerPlayerId,
          degrees: this.spinDeltaDeg,
          totalDeg: ((this.tableTurns % 4) * 90),
          reactionTime: SPIN_REACTION_DURATION,
        });
      }
      return;
    }
    if (this.spinPhase === 'reacting') {
      this.spinReactionTimer = Math.max(0, this.spinReactionTimer - dt);
      if (this.spinReactionTimer <= 1e-4) {
        this.spinReactionTimer = 0;
        this.spinPhase = null;
        this.onEvent('tableSpinResume', {
          totalDeg: ((this.tableTurns % 4) * 90),
        });
      }
      return;
    }

    this.elapsed += dt;

    if (!this.warnedTen && this.remaining <= 10) {
      this.warnedTen = true;
      this.onEvent('tenSeconds');
    }
    if (this.elapsed >= MATCH_DURATION) {
      this.finishMatch();
      return;
    }

    for (const o of this.obstacles) o.age += dt;
    for (const f of this.foods) {
      f.age += dt;
      if (f.maxLife) {
        f.life -= dt;
        if (f.life <= 0) {
          this.onEvent('foodExpire', f);
          this.replaceFood(f, 'energy');
        }
      }
    }
    this.spawnSpecialFood(dt);

    if (this.isBotMatch) {
      this.bot.update(this, dt);
    }

    for (const p of this.players) {
      if (p.invincibleTimer > 0) p.invincibleTimer = Math.max(0, p.invincibleTimer - dt);
      if (p.bladeGraceTimer > 0) p.bladeGraceTimer = Math.max(0, p.bladeGraceTimer - dt);
      if (p.slashImmunityTimer > 0) p.slashImmunityTimer = Math.max(0, p.slashImmunityTimer - dt);
      if (p.bladeTimer > 0) {
        p.bladeTimer = Math.max(0, p.bladeTimer - dt);
        if (p.bladeTimer <= 0) {
          this.onEvent('bladeEnd', { playerId: p.id, reason: 'expired' });
        }
      }
      if (!p.alive) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) this.respawn(p);
        continue;
      }
      if (p.comboTimer > 0) {
        p.comboTimer -= dt;
        if (p.comboTimer <= 0 && p.combo > 0) {
          p.combo = 0;
          this.onEvent('comboBreak', { playerId: p.id });
        }
      }
      if (p.overclockTimer > 0) p.overclockTimer = Math.max(0, p.overclockTimer - dt);
      if (p.boostCooldown > 0) p.boostCooldown -= dt;
      const wasBoosting = p.boosting;
      p.boosting = p.boostHeld && p.energy > 0.02 && p.boostCooldown <= 0;
      if (p.boosting) {
        p.energy = Math.max(0, p.energy - dt * 0.42);
        if (p.energy <= 0) p.boostCooldown = 0.7;
      } else {
        p.energy = Math.min(1, p.energy + dt * 0.19);
      }
      if (p.boosting !== wasBoosting) {
        this.onEvent(p.boosting ? 'boostStart' : 'boostEnd', { playerId: p.id });
      }
    }

    const speedBasis = this.versus ? this.totalEaten : this.players[0].eaten;
    const base = Math.max(this.diff.minStep, this.diff.baseStep - speedBasis * (this.versus ? this.diff.accel * 0.7 : this.diff.accel));
    this.stepDuration = base;
    for (const p of this.players) {
      if (!p.alive) continue;
      p.stepDuration = base
        * (p.boosting ? 0.66 : 1)
        * (p.overclockTimer > 0 ? 0.88 : 1)
        * (p.bladeTimer > 0 ? 0.89 : 1);
      p.stepAccum += dt;
    }

    let guard = 0;
    while (guard++ < 4 && this.status === 'playing' && this.players.some((p) => p.alive && p.stepAccum >= p.stepDuration)) {
      this.stepAll();
    }
    for (const p of this.players) {
      p.progress = p.alive ? clamp01(p.stepAccum / p.stepDuration) : 0;
    }
    this.ensureFoods();
  }

  finishMatch() {
    this.status = 'over';
    this.elapsed = MATCH_DURATION;
    for (const p of this.players) {
      p.boosting = false;
      p.bladeTimer = 0;
    }
    if (!this.versus) this.winner = 0;
    else {
      const a = this.players[0].score;
      const b = this.players[1].score;
      this.winner = a === b ? 'draw' : a > b ? 0 : 1;
    }
    this.onEvent('matchEnd', { winner: this.winner });
  }

  stepAll() {
    const ready = this.players.filter((p) => p.alive && p.stepAccum >= p.stepDuration);
    if (!ready.length) return;
    for (const p of ready) p.stepAccum -= p.stepDuration;

    const nextByPlayer = new Map();
    for (const p of ready) {
      if (p.queue.length) {
        const d = p.queue.shift();
        if (!(d.x === -p.dir.x && d.z === -p.dir.z)) {
          p.dir = d;
          this.onEvent('turn', { dir: d, playerId: p.id });
        }
      }
      let nx = p.cells[0].x + p.dir.x;
      let nz = p.cells[0].z + p.dir.z;
      const wrap = this.mode.wrap || p.invincibleTimer > 0;
      if (wrap) {
        nx = (nx + GRID) % GRID;
        nz = (nz + GRID) % GRID;
      }
      nextByPlayer.set(p.id, { x: nx, z: nz });
    }

    const claims = new Map();
    for (const f of this.foods) {
      const claimants = ready.filter((p) => {
        const n = nextByPlayer.get(p.id);
        return n.x === f.x && n.z === f.z;
      });
      if (claimants.length) claims.set(f, claimants);
    }

    const grows = new Map();
    for (const [f, claimants] of claims) {
      const grow = f.scatter ? 0 : FOOD_TYPES[f.type].grow;
      for (const p of claimants) grows.set(p.id, (grows.get(p.id) || 0) + grow);
    }

    const key = (c) => c.x + ',' + c.z;
    const solidObstacleByKey = new Map();
    for (const o of this.obstacles) {
      if (o.age >= TELEGRAPH) solidObstacleByKey.set(key(o), o);
    }

    const dying = new Map();
    const pendingSlashes = [];
    const brokenObstacles = [];

    for (const p of ready) {
      if (p.invincibleTimer > 0) continue;
      const n = nextByPlayer.get(p.id);
      if (!this.mode.wrap && (n.x < 0 || n.x >= GRID || n.z < 0 || n.z >= GRID)) {
        dying.set(p.id, 'wall');
        continue;
      }
      const hitObstacle = solidObstacleByKey.get(key(n));
      if (hitObstacle) {
        if (p.bladeTimer > 0) {
          brokenObstacles.push({ player: p, obstacle: hitObstacle, at: n });
        } else {
          dying.set(p.id, 'hazard');
          continue;
        }
      }

      // Check self collision
      let hitSelf = false;
      const selfEnd = p.cells.length - ((grows.get(p.id) || 0) > 0 ? 0 : 1);
      for (let i = 0; i < selfEnd; i++) {
        if (p.cells[i].x === n.x && p.cells[i].z === n.z) {
          hitSelf = true;
          break;
        }
      }
      if (hitSelf) {
        dying.set(p.id, 'self');
        continue;
      }

      // Check collision against rival segments
      for (const rival of this.players) {
        if (rival === p || !rival.alive) continue;
        // Only treat the rival's tail cell as vacating if the rival is actually stepping this tick and not growing!
        const rivalStepping = nextByPlayer.has(rival.id);
        const rivalTailVacates = rivalStepping && (grows.get(rival.id) || 0) === 0;
        const rivalEnd = rival.cells.length - (rivalTailVacates ? 1 : 0);
        let hitIdx = -1;
        for (let i = 0; i < rivalEnd; i++) {
          if (rival.cells[i].x === n.x && rival.cells[i].z === n.z) {
            hitIdx = i;
            break;
          }
        }
        if (hitIdx < 0) continue;

        if (p.bladeGraceTimer > 0) {
          // Just finished a slash or contested food — brief grace to glide cleanly past
          continue;
        }
        if (p.bladeTimer > 0) {
          if (rival.invincibleTimer > 0 || rival.slashImmunityTimer > 0) {
            // Protected rival: pass safely without crashing
            continue;
          }
          if (hitIdx === 0 && rival.bladeTimer > 0) {
            // Blade clash!
            if (!pendingSlashes.some((s) => s.kind === 'clash')) {
              pendingSlashes.push({ kind: 'clash', attacker: p, victim: rival, at: n });
            }
          } else if (hitIdx === 0 || rival.cells.length <= BLADE_MIN_SURVIVOR_LEN) {
            // Direct head cleave or already-short rival cleaved cleanly
            if (!pendingSlashes.some((s) => s.kind === 'headCut' && s.attacker === p && s.victim === rival)) {
              pendingSlashes.push({ kind: 'headCut', attacker: p, victim: rival, at: n });
            }
          } else {
            // Classic Blade Sever: slice off rival's tail from cutFrom onward!
            const cutFrom = Math.min(rival.cells.length - 1, Math.max(BLADE_MIN_SURVIVOR_LEN, hitIdx));
            pendingSlashes.push({ kind: 'sever', attacker: p, victim: rival, cutFrom, at: n });
          }
        } else {
          dying.set(p.id, 'rival');
        }
      }
    }

    // Head-on resolution when both snakes advance on the same tick
    if (ready.length === 2) {
      const p0 = ready[0];
      const p1 = ready[1];
      const a = nextByPlayer.get(p0.id);
      const b = nextByPlayer.get(p1.id);
      const swap = a.x === p1.cells[0].x && a.z === p1.cells[0].z &&
                   b.x === p0.cells[0].x && b.z === p0.cells[0].z;
      const foodCell = [...claims.keys()].some((f) => f.x === a.x && f.z === a.z && f.x === b.x && f.z === b.z);
      if (foodCell && a.x === b.x && a.z === b.z) {
        // Both snakes reached the same food simultaneously — grant brief overlap grace so they don't immediately crash on the shared cell
        p0.bladeGraceTimer = Math.max(p0.bladeGraceTimer, 0.35);
        p1.bladeGraceTimer = Math.max(p1.bladeGraceTimer, 0.35);
      } else if ((a.x === b.x && a.z === b.z) || swap) {
        const b0 = p0.bladeTimer > 0;
        const b1 = p1.bladeTimer > 0;
        if (b0 && b1) {
          dying.delete(p0.id);
          dying.delete(p1.id);
          if (!pendingSlashes.some((s) => s.kind === 'clash')) {
            pendingSlashes.push({ kind: 'clash', attacker: p0, victim: p1, at: a });
          }
        } else if (b0 && !b1) {
          dying.delete(p0.id);
          if (p1.invincibleTimer <= 0 && !pendingSlashes.some((s) => s.kind === 'headCut' && s.attacker === p0 && s.victim === p1)) {
            pendingSlashes.push({ kind: 'headCut', attacker: p0, victim: p1, at: a });
          }
        } else if (b1 && !b0) {
          dying.delete(p1.id);
          if (p0.invincibleTimer <= 0 && !pendingSlashes.some((s) => s.kind === 'headCut' && s.attacker === p1 && s.victim === p0)) {
            pendingSlashes.push({ kind: 'headCut', attacker: p1, victim: p0, at: b });
          }
        } else {
          if (p0.invincibleTimer <= 0 && p0.bladeGraceTimer <= 0) dying.set(p0.id, 'headOn');
          if (p1.invincibleTimer <= 0 && p1.bladeGraceTimer <= 0) dying.set(p1.id, 'headOn');
        }
      }
    }

    // Apply broken obstacles from active blade
    for (const item of brokenObstacles) {
      const idx = this.obstacles.indexOf(item.obstacle);
      if (idx >= 0) {
        this.obstacles.splice(idx, 1);
        item.player.score += 25;
        this.onEvent('bladeBreakObstacle', { playerId: item.player.id, at: item.at, gained: 25 });
      }
    }

    // Apply blade clashes, head cleaves, and tail severs
    for (const s of pendingSlashes) {
      if (s.kind === 'clash') {
        s.attacker.bladeTimer = 0;
        s.victim.bladeTimer = 0;
        s.attacker.bladeGraceTimer = POST_SLASH_GRACE;
        s.victim.bladeGraceTimer = POST_SLASH_GRACE;
        this.onEvent('bladeClash', { at: s.at });
      } else if (s.kind === 'headCut') {
        if (dying.has(s.attacker.id)) continue;
        s.attacker.bladeTimer = 0;
        s.attacker.bladeGraceTimer = POST_SLASH_GRACE;
        s.attacker.slashes += 1;
        const bonus = 50;
        s.attacker.score += bonus;
        dying.set(s.victim.id, 'slashedHead');
        this.onEvent('bladeHeadCut', { attackerId: s.attacker.id, victimId: s.victim.id, at: s.at, bonus });
      } else if (s.kind === 'sever') {
        if (dying.has(s.attacker.id) || dying.has(s.victim.id)) continue;
        this.applyTailSever(s.attacker, s.victim, s.cutFrom, s.at);
      }
    }

    const consumed = new Set(claims.keys());
    for (const [f, claimants] of claims) {
      for (const p of claimants) {
        if (!dying.has(p.id)) this.onEat(p, f, claimants.length > 1);
      }
    }
    for (const p of this.players) {
      if (!p.alive) continue;
      if (dying.has(p.id)) {
        this.crash(p, dying.get(p.id), nextByPlayer.get(p.id) || p.cells[0]);
        continue;
      }
      if (!nextByPlayer.has(p.id)) continue;
      const n = nextByPlayer.get(p.id);
      p.cells.unshift({ x: n.x, z: n.z });
      const grow = grows.get(p.id) || 0;
      if (grow > 0) {
        for (let i = 1; i < grow; i++) {
          const t = p.cells[p.cells.length - 1];
          p.cells.push({ x: t.x, z: t.z });
        }
      } else {
        p.cells.pop();
      }
      this.onEvent('step', { playerId: p.id, head: n });
    }

    for (const f of consumed) {
      const idx = this.foods.indexOf(f);
      if (idx >= 0) this.foods.splice(idx, 1);
    }
    this.ensureFoods();
    if (this.mode.hazards && this.totalEaten >= this.nextHazardAt) {
      this.nextHazardAt += this.diff.hazardRate;
      this.spawnObstacles();
    }
  }

  applyTailSever(attacker, victim, cutFrom, at) {
    const severed = victim.cells.splice(cutFrom);
    const cutCount = severed.length;
    if (cutCount <= 0) return;

    attacker.bladeTimer = 0;
    attacker.bladeGraceTimer = POST_SLASH_GRACE;
    attacker.slashes += 1;
    victim.slashImmunityTimer = SLASH_IMMUNITY_DURATION;
    victim.combo = 0;
    victim.comboTimer = 0;

    const attackerBonus = Math.min(160, cutCount * 20);
    attacker.score += attackerBonus;

    const rawPenalty = Math.max(15, cutCount * 12);
    const victimPenalty = Math.min(victim.score, Math.min(Math.round(victim.score * 0.35) || rawPenalty, rawPenalty));
    victim.score = Math.max(0, victim.score - victimPenalty);

    // Turn severed tail segments into golden high-value scatter energy orbs!
    const dropped = [];
    const scatterFoods = this.foods.filter((f) => f.scatter);
    const room = Math.max(0, 10 - scatterFoods.length);
    const step = Math.max(1, Math.ceil(severed.length / Math.max(1, room)));
    for (let i = 0; i < severed.length && dropped.length < room; i += step) {
      const c = severed[i];
      if (this.isOccupied(c.x, c.z)) continue;
      const food = {
        slot: -1,
        x: c.x,
        z: c.z,
        type: 'surge',
        scatter: true,
        pointsOverride: 15,
        colorOverride: 0xffd15c,
        age: 0,
        life: 7,
        maxLife: 7,
      };
      this.foods.push(food);
      dropped.push(food);
    }

    this.onEvent('bladeSlash', {
      attackerId: attacker.id,
      victimId: victim.id,
      at,
      cutCount,
      attackerBonus,
      victimPenalty,
      victimNewLength: victim.cells.length,
      dropped,
    });
  }

  crash(player, cause, at) {
    const penalty = Math.round(player.score * PENALTY_RATIO);
    player.score = Math.max(0, player.score - penalty);
    player.combo = 0;
    player.comboTimer = 0;
    player.boosting = false;
    player.overclockTimer = 0;
    player.bladeTimer = 0;
    player.crashes += 1;
    player.alive = false;
    player.respawnTimer = RESPAWN_DELAY;
    player.cause = cause;

    const scattered = [];
    const scatterFoods = this.foods.filter((f) => f.scatter);
    const room = Math.max(0, 8 - scatterFoods.length);
    const step = Math.max(1, Math.ceil(player.cells.length / Math.max(1, room)));
    for (let i = 0; i < player.cells.length && scattered.length < room; i += step) {
      const c = player.cells[i];
      if (this.isOccupied(c.x, c.z)) continue;
      const food = {
        slot: -1,
        x: c.x,
        z: c.z,
        type: 'energy',
        scatter: true,
        pointsOverride: 5,
        colorOverride: player.id === 0 ? 0x3ef0ff : 0xff45b8,
        age: 0,
        life: 6,
        maxLife: 6,
      };
      this.foods.push(food);
      scattered.push(food);
    }
    player.cells = [];
    this.ensureFoods();
    this.onEvent('crash', { playerId: player.id, cause, penalty, scattered, at: at || { x: 0, z: 0 } });
  }

  respawn(player) {
    const spot = this.findSafeSpawn(player);
    player.cells = spot.cells;
    player.dir = spot.dir;
    player.queue = [];
    player.progress = 0;
    player.stepAccum = 0;
    player.energy = 1;
    player.boosting = false;
    player.bladeTimer = 0;
    player.bladeGraceTimer = 0;
    player.slashImmunityTimer = 0;
    player.alive = true;
    player.respawnTimer = 0;
    player.invincibleTimer = INVINCIBLE_DURATION;
    this.onEvent('respawn', { playerId: player.id, at: spot.cells[0] });
  }

  findSafeSpawn(player) {
    const center = (GRID - 1) * 0.5;
    const key = (c) => c.x + ',' + c.z;
    const blocked = new Set();
    for (const p of this.players) {
      if (!p.alive || p === player) continue;
      for (const c of p.cells) blocked.add(key(c));
    }
    for (const o of this.obstacles) if (o.age >= TELEGRAPH) blocked.add(key(o));
    for (const f of this.foods) blocked.add(key(f));

    const candidates = [];
    for (let x = 2; x < GRID - 2; x++) {
      for (let z = 2; z < GRID - 2; z++) {
        let minHead = Infinity;
        for (const p of this.players) {
          if (!p.alive || p === player) continue;
          minHead = Math.min(minHead, Math.abs(x - p.cells[0].x) + Math.abs(z - p.cells[0].z));
        }
        if (minHead < 5 && this.versus) continue;
        const dir = Math.abs(center - x) >= Math.abs(center - z)
          ? { x: center > x ? 1 : -1, z: 0 }
          : { x: 0, z: center > z ? 1 : -1 };
        const cells = [];
        let ok = true;
        for (let i = 0; i < 5; i++) {
          const c = { x: x - dir.x * i, z: z - dir.z * i };
          if (c.x < 0 || c.x >= GRID || c.z < 0 || c.z >= GRID || blocked.has(key(c))) { ok = false; break; }
          cells.push(c);
        }
        if (ok) candidates.push({ cells, dir });
      }
    }
    if (candidates.length) return candidates[Math.floor(Math.random() * candidates.length)];

    const dir = { ...DIRS.right };
    const z = player.id === 0 ? 2 : GRID - 3;
    const x = player.id === 0 ? 4 : GRID - 5;
    return { cells: Array.from({ length: 5 }, (_, i) => ({ x: x - i, z })), dir };
  }

  onEat(player, food, contested) {
    const def = FOOD_TYPES[food.type];
    const basePoints = food.pointsOverride ?? def.points;
    player.eaten += 1;
    player.combo = player.comboTimer > 0 ? player.combo + 1 : 1;
    player.comboTimer = 4.8;
    player.maxCombo = Math.max(player.maxCombo, player.combo);

    const comboMult = 1 + (player.combo - 1) * 0.25;
    const boostMult = player.boosting ? 1.5 : 1;
    const contestMult = contested ? 0.6 : 1;
    const gained = Math.round(basePoints * comboMult * boostMult * contestMult * this.mode.scoreMult);
    player.score += gained;
    player.energy = Math.min(1, player.energy + (food.type === 'prism' ? 0.65 : 0.22));
    if (food.type === 'prism') player.overclockTimer = 5;
    if (food.type === 'surge') player.energy = 1;
    if (food.type === 'spin') this.triggerTableSpin(player.id);

    this.onEvent('eat', {
      playerId: player.id,
      food,
      gained,
      contested,
      combo: player.combo,
      comboMult,
      position: { x: food.x, z: food.z },
    });
  }

  pause() {
    if (this.status === 'playing' || this.status === 'countdown') {
      this._resumeStatus = this.status;
      this.status = 'paused';
      this.onEvent('pause');
    }
  }

  resume() {
    if (this.status === 'paused') {
      this.status = this._resumeStatus || 'playing';
      this.onEvent('resume');
    }
  }

  isOccupied(x, z, ignoreFood = null) {
    for (const p of this.players) {
      if (!p.alive) continue;
      for (const c of p.cells) if (c.x === x && c.z === z) return true;
    }
    for (const o of this.obstacles) if (o.x === x && o.z === z) return true;
    for (const f of this.foods) if (f !== ignoreFood && f.x === x && f.z === z) return true;
    return false;
  }

  spawnSpecialFood(dt) {
    this.specialTimer += dt;
    if (this.specialTimer < 8) return;
    this.specialTimer = 0;
    const slots = this.versus ? 5 : 1;
    const slot = Math.floor(Math.random() * slots);
    const existing = this.foods.find((f) => f.slot === slot);
    if (existing) this.foods.splice(this.foods.indexOf(existing), 1);
    const hasSpin = this.foods.some((f) => f.type === 'spin');
    const roll = Math.random();
    const type = !hasSpin && roll < 0.38 ? 'spin' : roll < 0.72 ? 'surge' : 'prism';
    this.spawnFood(slot, type);
  }

  ensureFoods() {
    const need = this.versus ? 5 : 1;
    for (let slot = 0; slot < need; slot++) {
      if (!this.foods.some((f) => f.slot === slot)) this.spawnFood(slot);
    }
  }

  spawnFood(slot, forced) {
    const heads = this.players.filter((p) => p.alive).map((p) => p.cells[0]);
    const free = [];
    for (let x = 0; x < GRID; x++) {
      for (let z = 0; z < GRID; z++) {
        if (this.isOccupied(x, z)) continue;
        let dist = Infinity;
        for (const h of heads) dist = Math.min(dist, Math.abs(x - h.x) + Math.abs(z - h.z));
        if (dist < 3) continue;
        free.push({ x, z, dist });
      }
    }
    if (!free.length) return;

    let type = forced || 'energy';
    if (!forced) {
      const hasSpin = this.foods.some((f) => f.type === 'spin');
      const roll = Math.random();
      if (!hasSpin && this.totalEaten >= 1 && roll < (this.versus ? 0.14 : 0.1)) type = 'spin';
      else if (this.totalEaten >= 3 && roll < (this.versus ? 0.24 : 0.17)) type = 'prism';
      else if (this.totalEaten >= 2 && roll < (this.versus ? 0.42 : 0.32)) type = 'surge';
    }
    const def = FOOD_TYPES[type];
    const pool = free.filter((f) => f.dist >= 4);
    const choices = pool.length ? pool : free;
    let pick;
    if (this.versus && slot === 0 && heads.length === 2 && !forced) {
      const mx = (heads[0].x + heads[1].x) * 0.5;
      const mz = (heads[0].z + heads[1].z) * 0.5;
      const contested = choices
        .map((f) => ({ f, d: Math.abs(f.x - mx) + Math.abs(f.z - mz) }))
        .sort((a, b) => a.d - b.d);
      const top = contested.slice(0, Math.max(1, Math.ceil(contested.length * 0.2)));
      pick = top[Math.floor(Math.random() * top.length)].f;
    } else {
      pick = choices[Math.floor(Math.random() * choices.length)];
    }
    const food = {
      slot,
      x: pick.x,
      z: pick.z,
      type,
      age: 0,
      life: def.duration || 0,
      maxLife: def.duration || 0,
    };
    this.foods.push(food);
    this.onEvent('foodSpawn', food);
  }

  replaceFood(oldFood, type) {
    const idx = this.foods.indexOf(oldFood);
    if (idx >= 0) this.foods.splice(idx, 1);
    if (oldFood.slot >= 0) this.spawnFood(oldFood.slot, type);
  }

  spawnObstacles() {
    if (this.obstacles.length >= 16) return;
    const count = 1 + (Math.random() < 0.45 ? 1 : 0);
    const added = [];
    for (let n = 0; n < count; n++) {
      for (let tries = 0; tries < 60; tries++) {
        const x = 1 + Math.floor(Math.random() * (GRID - 2));
        const z = 1 + Math.floor(Math.random() * (GRID - 2));
        if (this.isOccupied(x, z)) continue;
        const tooClose = this.players.some((p) => p.alive && Math.abs(x - p.cells[0].x) + Math.abs(z - p.cells[0].z) < 5);
        if (tooClose) continue;
        const o = { x, z, age: 0 };
        this.obstacles.push(o);
        added.push(o);
        break;
      }
    }
    if (added.length) this.onEvent('obstacleSpawn', added);
  }
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
