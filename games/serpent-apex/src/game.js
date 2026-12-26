import { GRID, MODES, DIFFICULTY, FOOD_TYPES } from './config.js';

const DIRS = {
  up: { x: 0, z: -1 },
  down: { x: 0, z: 1 },
  left: { x: -1, z: 0 },
  right: { x: 1, z: 0 },
};

const TELEGRAPH = 1.5;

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
    energy: 1,
    boostHeld: false,
    boosting: false,
    boostCooldown: 0,
    overclockTimer: 0,
    alive: true,
    cause: null,
  };
}

export class Game {
  constructor(onEvent) {
    this.onEvent = onEvent || (() => {});
    this.modeKey = 'classic';
    this.diffKey = 'standard';
    this.versus = false;
    this.status = 'menu';
    this.reset();
  }

  get mode() { return MODES[this.modeKey]; }
  get diff() { return DIFFICULTY[this.diffKey]; }
  get totalEaten() { return this.players.reduce((s, p) => s + p.eaten, 0); }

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
    this.winner = null;
    this.status = 'menu';
    this.stepDuration = this.diff.baseStep;
  }

  start(modeKey, diffKey, versus = false) {
    this.modeKey = MODES[modeKey] ? modeKey : 'classic';
    this.diffKey = DIFFICULTY[diffKey] ? diffKey : 'standard';
    this.versus = !!versus;
    this.reset();
    this.status = 'playing';
    for (let i = 0; i < (this.versus ? 2 : 1); i++) this.spawnFood(i);
    this.onEvent('start', { mode: this.modeKey, diff: this.diffKey, versus: this.versus });
  }

  setBoost(held, playerId = 0) {
    const p = this.players[playerId];
    if (p) p.boostHeld = held;
  }

  queueDirection(name, playerId = 0) {
    if (this.status !== 'playing' || !DIRS[name]) return false;
    const p = this.players[playerId];
    if (!p || !p.alive) return false;
    const d = DIRS[name];
    const last = p.queue.length ? p.queue[p.queue.length - 1] : p.dir;
    if (d.x === -last.x && d.z === -last.z) return false;
    if (d.x === last.x && d.z === last.z) return false;
    if (p.queue.length >= 3) return false;
    p.queue.push({ ...d });
    return true;
  }

  update(dt) {
    if (this.status !== 'playing') return;
    dt = Math.min(dt, 0.1);
    this.elapsed += dt;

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

    const speedBasis = this.versus ? this.totalEaten : this.players[0].eaten;
    const base = Math.max(this.diff.minStep, this.diff.baseStep - speedBasis * (this.versus ? this.diff.accel * 0.7 : this.diff.accel));
    this.stepDuration = base;

    for (const p of this.players) {
      if (!p.alive) continue;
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
      p.stepDuration = base * (p.boosting ? 0.66 : 1) * (p.overclockTimer > 0 ? 0.88 : 1);
      p.stepAccum += dt;
    }

    let guard = 0;
    while (guard++ < 4 && this.status === 'playing' && this.players.some((p) => p.alive && p.stepAccum >= p.stepDuration)) {
      this.stepAll();
    }

    for (const p of this.players) {
      p.progress = p.alive ? clamp01(p.stepAccum / p.stepDuration) : 0;
    }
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
      if (this.mode.wrap) {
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
      const grow = FOOD_TYPES[f.type].grow;
      for (const p of claimants) grows.set(p.id, (grows.get(p.id) || 0) + grow);
    }

    const occupied = new Set();
    const key = (c) => c.x + ',' + c.z;
    for (const p of this.players) {
      if (!p.alive) continue;
      const grow = grows.get(p.id) || 0;
      const end = p.cells.length - (grow > 0 ? 0 : 1);
      for (let i = 0; i < end; i++) occupied.add(key(p.cells[i]));
    }
    const solidObstacles = new Set(this.obstacles.filter((o) => o.age >= TELEGRAPH).map(key));

    const dying = new Map();
    for (const p of ready) {
      const n = nextByPlayer.get(p.id);
      if (!this.mode.wrap && (n.x < 0 || n.x >= GRID || n.z < 0 || n.z >= GRID)) {
        dying.set(p.id, 'wall');
        continue;
      }
      if (solidObstacles.has(key(n))) {
        dying.set(p.id, 'hazard');
        continue;
      }
      if (occupied.has(key(n))) {
        let own = false;
        const end = p.cells.length - (grows.get(p.id) > 0 ? 0 : 1);
        for (let i = 0; i < end; i++) if (p.cells[i].x === n.x && p.cells[i].z === n.z) own = true;
        dying.set(p.id, own ? 'self' : 'rival');
      }
    }

    if (ready.length === 2) {
      const a = nextByPlayer.get(ready[0].id);
      const b = nextByPlayer.get(ready[1].id);
      const swap = a.x === ready[1].cells[0].x && a.z === ready[1].cells[0].z &&
                   b.x === ready[0].cells[0].x && b.z === ready[0].cells[0].z;
      if (a.x === b.x && a.z === b.z || swap) {
        dying.set(ready[0].id, 'headOn');
        dying.set(ready[1].id, 'headOn');
      }
    }

    const consumed = new Set();
    for (const p of ready) {
      if (dying.has(p.id)) {
        p.alive = false;
        p.cause = dying.get(p.id);
        p.boosting = false;
        this.onEvent('playerDeath', { playerId: p.id, cause: p.cause, at: nextByPlayer.get(p.id) });
        continue;
      }
      const n = nextByPlayer.get(p.id);
      p.cells.unshift({ x: n.x, z: n.z });
      const claimFoods = [...claims.keys()].filter((f) => claims.get(f).includes(p));
      const grow = grows.get(p.id) || 0;
      if (grow > 0) {
        for (let i = 1; i < grow; i++) {
          const t = p.cells[p.cells.length - 1];
          p.cells.push({ x: t.x, z: t.z });
        }
      } else {
        p.cells.pop();
      }

      for (const f of claimFoods) {
        if (consumed.has(f)) continue;
        consumed.add(f);
        this.onEat(p, f, claims.get(f).length > 1);
      }
      this.onEvent('step', { playerId: p.id, head: n });
    }

    for (const f of consumed) {
      const idx = this.foods.indexOf(f);
      if (idx >= 0) this.foods.splice(idx, 1);
    }
    for (let i = this.foods.length; i < (this.versus ? 2 : 1); i++) this.spawnFood(i);

    if (this.totalEaten > 0 && this.mode.hazards && this.totalEaten % this.diff.hazardRate === 0) {
      this.spawnObstacles();
    }

    if (this.status === 'playing') {
      if (this.versus) {
        const alive = this.players.filter((p) => p.alive);
        if (alive.length <= 1) {
          this.winner = alive.length === 1 ? alive[0].id : 'draw';
          this.status = 'over';
          this.onEvent('death', { versus: true, winner: this.winner, at: alive[0] ? alive[0].cells[0] : ready[0].cells[0] });
        }
      } else if (!this.players[0].alive) {
        this.winner = null;
        this.status = 'over';
        this.onEvent('death', { versus: false, winner: null, cause: this.players[0].cause, at: nextByPlayer.get(0) || this.players[0].cells[0] });
      }
    }
  }

  onEat(player, food, contested) {
    const def = FOOD_TYPES[food.type];
    player.eaten += 1;
    player.combo = player.comboTimer > 0 ? player.combo + 1 : 1;
    player.comboTimer = 4.8;
    player.maxCombo = Math.max(player.maxCombo, player.combo);

    const comboMult = 1 + (player.combo - 1) * 0.25;
    const boostMult = player.boosting ? 1.5 : 1;
    const contestMult = contested ? 0.6 : 1;
    const gained = Math.round(def.points * comboMult * boostMult * contestMult * this.mode.scoreMult);
    player.score += gained;
    player.energy = Math.min(1, player.energy + (food.type === 'prism' ? 0.65 : 0.22));
    if (food.type === 'prism') player.overclockTimer = 5;
    if (food.type === 'surge') player.energy = 1;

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
    if (this.status === 'playing') {
      this.status = 'paused';
      this.onEvent('pause');
    }
  }

  resume() {
    if (this.status === 'paused') {
      this.status = 'playing';
      this.onEvent('resume');
    }
  }

  isOccupied(x, z, ignoreFood = null) {
    for (const p of this.players) for (const c of p.cells) if (c.x === x && c.z === z) return true;
    for (const o of this.obstacles) if (o.x === x && o.z === z) return true;
    for (const f of this.foods) if (f !== ignoreFood && f.x === x && f.z === z) return true;
    return false;
  }

  spawnFood(slot, forced) {
    const free = [];
    const head = this.players[0].cells[0];
    for (let x = 0; x < GRID; x++) {
      for (let z = 0; z < GRID; z++) {
        if (this.isOccupied(x, z)) continue;
        const dist = Math.abs(x - head.x) + Math.abs(z - head.z);
        if (dist < 3) continue;
        free.push({ x, z, dist });
      }
    }
    if (!free.length) return;

    let type = forced || 'energy';
    if (!forced && slot === 0 && this.versus && this.totalEaten >= 1 && Math.random() < 0.45) {
      type = Math.random() < 0.5 ? 'surge' : 'prism';
    } else if (!forced) {
      const roll = Math.random();
      if (this.totalEaten >= 3 && roll < (this.versus ? 0.11 : 0.07)) type = 'prism';
      else if (this.totalEaten >= 2 && roll < (this.versus ? 0.3 : 0.22)) type = 'surge';
    }
    const def = FOOD_TYPES[type];
    const pool = free.filter((f) => f.dist >= 4);
    const choices = pool.length ? pool : free;
    const pick = choices[Math.floor(Math.random() * choices.length)];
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
    this.spawnFood(oldFood.slot, type);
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
