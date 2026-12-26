import { GRID, FOOD_TYPES } from './config.js';

export const BOT_DIFFICULTY = {
  easy: {
    label: '簡單',
    desc: '輕鬆練手 · 偶爾走神，適合新手熟悉節奏',
    thinkInterval: 0.21,
    bfsLimit: 10,
    mistakeChance: 0.16,
    boostAggro: 0.12,
    bladeMinLen: 9,
    bladeRange: 2,
    bladeChance: 0.25,
    chaseSlashWeight: 18,
    headThreatPenalty: 12,
    foodValuePower: 0.35,
  },
  medium: {
    label: '中等',
    desc: '均衡對戰 · 主動搶高分球、懂得閃避與適時開刀光',
    thinkInterval: 0.11,
    bfsLimit: 26,
    mistakeChance: 0.04,
    boostAggro: 0.55,
    bladeMinLen: 6,
    bladeRange: 4,
    bladeChance: 0.65,
    chaseSlashWeight: 65,
    headThreatPenalty: 48,
    foodValuePower: 0.85,
  },
  hard: {
    label: '困難',
    desc: '大師級 AI · 空間預判避死路、精準加速搶球與刀光腰斬',
    thinkInterval: 0.05,
    bfsLimit: 48,
    mistakeChance: 0.0,
    boostAggro: 0.92,
    bladeMinLen: 5,
    bladeRange: 5,
    bladeChance: 0.95,
    chaseSlashWeight: 135,
    headThreatPenalty: 95,
    foodValuePower: 1.25,
  },
};

const DIR_LIST = [
  { name: 'up', x: 0, z: -1 },
  { name: 'down', x: 0, z: 1 },
  { name: 'left', x: -1, z: 0 },
  { name: 'right', x: 1, z: 0 },
];

function wrapCoord(v) {
  return (v + GRID) % GRID;
}

function gridDist(a, b, wrap) {
  let dx = Math.abs(a.x - b.x);
  let dz = Math.abs(a.z - b.z);
  if (wrap) {
    dx = Math.min(dx, GRID - dx);
    dz = Math.min(dz, GRID - dz);
  }
  return dx + dz;
}

function cellKey(x, z) {
  return x * GRID + z;
}

function buildDangerMap(game, bot, rival, cfg) {
  const lethal = new Set();
  const obstacleTelegraphCutoff = cfg === BOT_DIFFICULTY.easy ? 1.35 : 0.85;
  const bladeActive = bot.bladeTimer > 0;

  for (const o of game.obstacles) {
    if (o.age >= obstacleTelegraphCutoff && !bladeActive) {
      lethal.add(cellKey(o.x, o.z));
    }
  }

  // Own body (excluding the tail tip which vacates on next step unless eating)
  for (let i = 0; i < bot.cells.length - 1; i++) {
    lethal.add(cellKey(bot.cells[i].x, bot.cells[i].z));
  }

  // Rival body (unless bladeActive and rival is vulnerable -> sever target!)
  const canSlashRival =
    bladeActive &&
    rival &&
    rival.alive &&
    rival.invincibleTimer <= 0 &&
    rival.slashImmunityTimer <= 0;

  if (rival && rival.alive && !canSlashRival) {
    for (let i = 0; i < rival.cells.length - 1; i++) {
      lethal.add(cellKey(rival.cells[i].x, rival.cells[i].z));
    }
  }

  return lethal;
}

function floodFillSpace(startX, startZ, lethal, wrap, limit) {
  if (limit <= 0) return 0;
  const visited = new Set();
  const queue = [startX, startZ];
  visited.add(cellKey(startX, startZ));
  let head = 0;
  let count = 0;

  while (head < queue.length && count < limit) {
    const cx = queue[head++];
    const cz = queue[head++];
    count += 1;

    for (let i = 0; i < 4; i++) {
      let nx = cx + DIR_LIST[i].x;
      let nz = cz + DIR_LIST[i].z;
      if (wrap) {
        nx = wrapCoord(nx);
        nz = wrapCoord(nz);
      } else if (nx < 0 || nx >= GRID || nz < 0 || nz >= GRID) {
        continue;
      }
      const k = cellKey(nx, nz);
      if (visited.has(k) || lethal.has(k)) continue;
      visited.add(k);
      queue.push(nx, nz);
    }
  }
  return count;
}

/**
 * Computes the next steering decision, boost intent, and Energy Blade activation
 * for a bot-controlled serpent on the exact same ruleset as human players.
 */
export function decideBotAction(game, botId = 1, diffKey = 'medium', rng = Math.random) {
  const cfg = BOT_DIFFICULTY[diffKey] || BOT_DIFFICULTY.medium;
  const bot = game.players[botId];
  const rival = game.players[botId === 0 ? 1 : 0];
  if (!bot || !bot.alive || !bot.cells.length) {
    return { dirName: null, boost: false, activateBlade: false };
  }

  const head = bot.cells[0];
  const wrap = Boolean(game.mode.wrap || bot.invincibleTimer > 0);
  const lethal = buildDangerMap(game, bot, rival, cfg);
  const canBladeSlash =
    bot.bladeTimer > 0 &&
    rival &&
    rival.alive &&
    rival.invincibleTimer <= 0 &&
    rival.slashImmunityTimer <= 0;

  // Build valid non-reverse candidate directions
  const candidates = [];
  for (const d of DIR_LIST) {
    if (d.x === -bot.dir.x && d.z === -bot.dir.z) continue;
    let nx = head.x + d.x;
    let nz = head.z + d.z;
    if (wrap) {
      nx = wrapCoord(nx);
      nz = wrapCoord(nz);
    } else if (nx < 0 || nx >= GRID || nz < 0 || nz >= GRID) {
      continue;
    }

    const k = cellKey(nx, nz);
    const isLethal = bot.invincibleTimer <= 0 && lethal.has(k);
    candidates.push({ dir: d, nx, nz, isLethal });
  }

  if (!candidates.length) {
    return { dirName: null, boost: false, activateBlade: false };
  }

  const safeCandidates = candidates.filter((c) => !c.isLethal);
  const pool = safeCandidates.length ? safeCandidates : candidates;

  // Decide best target food
  let bestFood = null;
  let bestFoodVal = -Infinity;
  for (const f of game.foods) {
    const dBot = gridDist(head, f, wrap);
    const pts = f.pointsOverride ?? FOOD_TYPES[f.type].points;
    let value = Math.pow(pts, cfg.foodValuePower) / (dBot + 1.25);

    // Bonus for golden scatter orbs & expiring high-value surge orbs on medium/hard
    if (f.scatter && f.pointsOverride >= 15 && diffKey !== 'easy') {
      value *= 1.45;
    }
    if (rival && rival.alive && diffKey === 'hard') {
      const dRival = gridDist(rival.cells[0], f, wrap);
      // Prefer orbs we can reach first; strongly contest high-value orbs if neck-and-neck
      if (dBot <= dRival) value *= 1.25;
      else if (pts < 30 && dRival + 2 < dBot) value *= 0.55;
    }
    if (value > bestFoodVal) {
      bestFoodVal = value;
      bestFood = f;
    }
  }

  // Decide if we should hunt rival's mid-body while Energy Blade is active
  let slashTarget = null;
  if (canBladeSlash && rival.cells.length >= 3) {
    // Target the best mid-segment to sever maximum tail length!
    let bestSegDist = Infinity;
    for (let i = 1; i < Math.min(rival.cells.length, 6); i++) {
      const seg = rival.cells[i];
      const d = gridDist(head, seg, wrap);
      if (d < bestSegDist) {
        bestSegDist = d;
        slashTarget = seg;
      }
    }
  }

  // Score every candidate direction
  const rivalNextCells = [];
  if (rival && rival.alive && rival.cells.length) {
    const rh = rival.cells[0];
    for (const d of DIR_LIST) {
      if (d.x === -rival.dir.x && d.z === -rival.dir.z) continue;
      let rx = rh.x + d.x;
      let rz = rh.z + d.z;
      if (wrap) {
        rx = wrapCoord(rx);
        rz = wrapCoord(rz);
      } else if (rx < 0 || rx >= GRID || rz < 0 || rz >= GRID) {
        continue;
      }
      rivalNextCells.push({ x: rx, z: rz, isForward: d.x === rival.dir.x && d.z === rival.dir.z });
    }
  }

  let best = pool[0];
  let bestScore = -Infinity;
  const scored = [];

  for (const c of pool) {
    let score = 0;

    // 1. Survival space via flood-fill BFS (prevents boxing itself into tight dead ends!)
    const space = floodFillSpace(c.nx, c.nz, lethal, wrap, cfg.bfsLimit);
    if (space < Math.min(bot.cells.length + 2, cfg.bfsLimit)) {
      score -= (cfg.bfsLimit - space) * (diffKey === 'hard' ? 14 : diffKey === 'medium' ? 8 : 3);
    } else {
      score += space * (diffKey === 'hard' ? 0.65 : 0.35);
    }

    // 2. Mild preference for keeping away from solid perimeter walls on medium/hard
    if (!wrap && diffKey !== 'easy') {
      const wallMargin = Math.min(c.nx, GRID - 1 - c.nx, c.nz, GRID - 1 - c.nz);
      if (wallMargin === 0) score -= diffKey === 'hard' ? 9 : 4;
    }

    // 3. Rival head collision threat (or opportunity if our Blade is active!)
    for (const rn of rivalNextCells) {
      if (rn.x === c.nx && rn.z === c.nz) {
        if (canBladeSlash && rival.bladeTimer <= 0) {
          score += cfg.chaseSlashWeight * 0.7;
        } else if (bot.invincibleTimer <= 0) {
          score -= cfg.headThreatPenalty * (rn.isForward ? 1.35 : 0.8);
          if (rival.bladeTimer > 0) score -= 90;
        }
      }
    }

    // 4. Active Blade hunting! Steer straight into rival's body for a huge tail sever!
    if (canBladeSlash && slashTarget) {
      const distBefore = gridDist(head, slashTarget, wrap);
      const distAfter = gridDist({ x: c.nx, z: c.nz }, slashTarget, wrap);
      score += (distBefore - distAfter) * cfg.chaseSlashWeight;
      // Direct sever hit on this exact step!
      for (let i = 1; i < rival.cells.length; i++) {
        if (rival.cells[i].x === c.nx && rival.cells[i].z === c.nz) {
          score += cfg.chaseSlashWeight * 2.5 + (rival.cells.length - i) * 18;
          break;
        }
      }
    }

    // 5. Food attraction
    if (bestFood) {
      const distBefore = gridDist(head, bestFood, wrap);
      const distAfter = gridDist({ x: c.nx, z: c.nz }, bestFood, wrap);
      score += (distBefore - distAfter) * 32;
      if (c.nx === bestFood.x && c.nz === bestFood.z) {
        const pts = bestFood.pointsOverride ?? FOOD_TYPES[bestFood.type].points;
        score += 40 + pts * 0.8;
      }
    }

    // 6. Keep slight momentum straight to avoid jittery zig-zagging
    if (c.dir.x === bot.dir.x && c.dir.z === bot.dir.z) {
      score += 2.5;
    }

    scored.push({ cand: c, score, space });
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }

  // Easy/Medium human-like occasional imperfection among safe moves
  if (cfg.mistakeChance > 0 && scored.length > 1 && rng() < cfg.mistakeChance) {
    const safePool = scored.filter((s) => !s.cand.isLethal && s.space >= 3);
    if (safePool.length > 1) {
      const pick = safePool[Math.floor(rng() * safePool.length)];
      best = pick.cand;
    }
  }

  // Decide Energy Blade activation (1 charge per match!)
  let activateBlade = false;
  if (
    bot.bladeCharges > 0 &&
    bot.bladeTimer <= 0 &&
    rival &&
    rival.alive &&
    rival.invincibleTimer <= 0 &&
    rival.slashImmunityTimer <= 0
  ) {
    let minBodyDist = Infinity;
    for (let i = 0; i < rival.cells.length; i++) {
      minBodyDist = Math.min(minBodyDist, gridDist(head, rival.cells[i], wrap));
    }
    const rivalHeadDist = gridDist(head, rival.cells[0], wrap);

    // Defensive counter-clash on Hard if P1 pops Blade right next to us!
    const counterClash = diffKey === 'hard' && rival.bladeTimer > 0 && rivalHeadDist <= 3;
    // Offensive tail-sever opportunity when rival has grown juicy or time is running low!
    const lateDesperation = game.remaining <= 22 && bot.score <= rival.score + 40 && minBodyDist <= 5;
    const juicySever = rival.cells.length >= cfg.bladeMinLen && minBodyDist <= cfg.bladeRange;

    if ((counterClash || juicySever || lateDesperation) && rng() < cfg.bladeChance) {
      activateBlade = true;
    }
  }

  // Decide Boost (Overclock) usage
  let boost = false;
  if (bot.energy > 0.22 && bot.boostCooldown <= 0) {
    const bestSpace = scored.find((s) => s.cand === best)?.space ?? 0;
    const plentyOfRoom = bestSpace >= (diffKey === 'hard' ? 14 : 8);
    if (plentyOfRoom) {
      if (canBladeSlash && slashTarget && gridDist(head, slashTarget, wrap) <= 7) {
        boost = rng() < cfg.boostAggro;
      } else if (bestFood) {
        const dFood = gridDist(head, bestFood, wrap);
        const pts = bestFood.pointsOverride ?? FOOD_TYPES[bestFood.type].points;
        const highValue = pts >= 30 || bestFood.scatter;
        const racingRival =
          rival &&
          rival.alive &&
          Math.abs(dFood - gridDist(rival.cells[0], bestFood, wrap)) <= 3;
        if ((highValue && dFood <= 7) || (racingRival && dFood <= 6 && bot.energy > 0.45)) {
          boost = rng() < cfg.boostAggro;
        }
      }
    }
  }

  return {
    dirName: best.dir.name,
    boost,
    activateBlade,
  };
}

export class BotController {
  constructor(playerId = 1, diffKey = 'medium') {
    this.playerId = playerId;
    this.diffKey = BOT_DIFFICULTY[diffKey] ? diffKey : 'medium';
    this.thinkAccum = 0;
  }

  reset(diffKey) {
    if (diffKey && BOT_DIFFICULTY[diffKey]) this.diffKey = diffKey;
    this.thinkAccum = 0;
  }

  update(game, dt) {
    const cfg = BOT_DIFFICULTY[this.diffKey] || BOT_DIFFICULTY.medium;
    const bot = game.players[this.playerId];
    if (!bot || !bot.alive) {
      if (bot) bot.boostHeld = false;
      return;
    }

    this.thinkAccum += dt;
    // Think right before the next step lands, or on the difficulty's reaction cadence
    const aboutToStep = bot.stepAccum >= bot.stepDuration * 0.72 && bot.queue.length === 0;
    if (this.thinkAccum < cfg.thinkInterval && !aboutToStep) return;
    this.thinkAccum = 0;

    const decision = decideBotAction(game, this.playerId, this.diffKey);
    if (decision.activateBlade) {
      game.activateBlade(this.playerId);
    }
    game.setBoost(decision.boost, this.playerId);
    if (decision.dirName) {
      // Replace pending bot queue with freshest decision so the bot stays nimble
      bot.queue.length = 0;
      game.queueDirection(decision.dirName, this.playerId);
    }
  }
}
