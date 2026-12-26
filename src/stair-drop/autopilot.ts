import { SeededRng } from '../engine/prng';
import { FIELD_H, FIELD_W, LAND_TOL, PLAYER_HALF, STAND_TOL } from './config';
import { Simulation, platformX } from './simulation';
import type { Dir, Platform } from './types';

/** 一個計畫：等一下 → 從某側走出去 → 空中對準目標平台的某一點 */
export interface Plan {
  wait: number;
  exit: Dir;
  target: Platform;
  aim: number;
  /** 剛被彈起時：先移到這塊平台外側，落過它之後再對準目標 */
  clear?: Platform;
}

const ROW_LOOKAHEAD = 3;

/** 計畫的閉迴路控制：只輸出左、右、停，與玩家的操作完全相同 */
export class PlanRunner {
  private waited = 0;
  private left = false;

  constructor(readonly plan: Plan) {}

  dir(sim: Simulation): Dir {
    const s = sim.s;
    const { wait, exit, target, aim, clear } = this.plan;
    if (s.ground >= 0 && !this.left) {
      if (this.waited < wait) {
        this.waited += 1 / 120;
        return this.hold(sim);
      }
      return exit;
    }
    this.left = true;
    if (clear && s.y < clear.y + 0.02) {
      return steer(s.x, s.vx, platformX(clear, s.time) + exit * (clear.w / 2 + LAND_TOL + 0.22));
    }
    return steer(s.x, s.vx, platformX(target, s.time) + aim);
  }

  /** 等待時在輸送帶或移動平台上站穩 */
  private hold(sim: Simulation): Dir {
    const s = sim.s;
    const p = sim.platformById(s.ground, s.y);
    if (!p || p.kind !== 'conveyor') return 0;
    return steer(s.x, 0, p.x);
  }
}

/** 考慮煞車距離，朝目標點移動 */
export function steer(x: number, vx: number, tx: number): Dir {
  const d = tx - x;
  const brake = (vx * Math.abs(vx)) / (2 * 30);
  const e = d - brake;
  if (Math.abs(e) < 0.12) return 0;
  return e > 0 ? 1 : -1;
}

export interface Outcome {
  sim: Simulation;
  plan: Plan;
  hurt: boolean;
  landed: Platform | null;
}

/** 在模擬複本上執行計畫，直到踩到別的平台、受傷或逾時 */
export function rehearse(sim: Simulation, plan: Plan, maxSec = 2.6): Outcome {
  const f = sim.fork();
  const run = new PlanRunner(plan);
  const hp0 = f.s.hits.length;
  const from = f.s.ground;
  const maxTicks = Math.round(maxSec * 120);
  const startedFloor = f.s.deepestLanded;
  for (let i = 0; i < maxTicks; i++) {
    f.step(run.dir(f));
    if (f.s.status !== 'playing' || f.s.hits.length > hp0) return { sim: f, plan, hurt: true, landed: null };
    if (f.s.ground >= 0 && f.s.ground !== from) {
      return { sim: f, plan, hurt: false, landed: f.platformById(f.s.ground, f.s.y) };
    }
    // 彈跳墊不會「站住」，落點改看是否已彈起
    if (f.s.deepestLanded > startedFloor && f.s.lastKind === 'bounce' && f.s.ground < 0) {
      const row = f.tower.rows[f.s.deepestLanded];
      return { sim: f, plan, hurt: false, landed: row.platforms.find((p) => p.kind === 'bounce') ?? null };
    }
  }
  return { sim: f, plan, hurt: false, landed: null };
}

export function candidatePlans(sim: Simulation, waits: readonly number[]): Plan[] {
  const s = sim.s;
  const rows = sim.tower.rows;
  const cur = s.ground >= 0 ? sim.platformById(s.ground, s.y) : null;
  const base = sim.rowIndexAt(s.y + 0.01);
  const first = cur ? cur.floor + 1 : rows[base].y > s.y ? base : base + 1;
  const plans: Plan[] = [];
  const lim = FIELD_W / 2 - PLAYER_HALF - STAND_TOL - 0.02;
  const exits: Dir[] = cur
    ? ([-1, 1] as Dir[]).filter((d) => Math.abs(platformX(cur, s.time) + (d * cur.w) / 2) < lim || cur.amp > 0)
    : [0];
  // 還在剛彈起（或被刺彈開）的平台上方
  const under = cur ? null : sim.platformById(s.lastId, s.y);
  const clear = under && s.y <= under.y && under.id !== s.ghost ? under : null;
  const clearSides = clear
    ? ([-1, 1] as Dir[]).filter((d) => Math.abs(clear.x + d * (clear.w / 2 + LAND_TOL + 0.1)) < FIELD_W / 2 - PLAYER_HALF)
    : [];
  sim.tower.ensureFloor(first + ROW_LOOKAHEAD);
  for (let i = first; i < first + ROW_LOOKAHEAD && i < rows.length; i++) {
    for (const target of rows[i].platforms) {
      if (target.kind === 'spike' || target.id === clear?.id) continue;
      if (clear) {
        for (const exit of clearSides) {
          plans.push({ wait: 0, exit, target, aim: 0, clear });
          plans.push({ wait: 0, exit, target, aim: exit * (target.w / 2 - 0.35), clear });
        }
      }
      for (const exit of exits) {
        for (const wait of cur ? waits : [0]) {
          const side = target.w / 2 - 0.35;
          plans.push({ wait, exit, target, aim: 0 });
          if (cur) plans.push({ wait, exit, target, aim: -exit * side });
        }
      }
    }
  }
  return plans;
}

/** 分數越高越好：偏好安全、畫面中段、站得穩且兩側有路 */
export function rate(o: Outcome): number {
  if (o.hurt || !o.landed) return -1000;
  const s = o.sim.s;
  const screen = (s.y - s.camY) / FIELD_H;
  let v = 100;
  v -= Math.abs(screen - 0.55) * 90;
  if (screen > 0.86) v -= 60;
  if (screen < 0.25) v -= 60;
  if (o.landed.route) v += 14;
  if (o.landed.kind === 'crumble') v -= 8;
  if (o.landed.kind === 'flip') v -= 14;
  if (o.landed.kind === 'bounce') v -= 6;
  v -= o.plan.wait * 6;
  v += (s.hp - 3) * 10 + (s.bonus - 0) * 0.05;
  return v;
}

export interface SkillProfile {
  /** 落地到開始動作的反應秒數範圍 */
  reaction: [number, number];
  /** 瞄準誤差（世界單位） */
  aimError: number;
  /** 每次決策選到次佳解的機率：base + perFloor × 樓層 */
  mistakeBase: number;
  mistakePerFloor: number;
}

export const SKILLS: Record<'novice' | 'average' | 'expert' | 'demo', SkillProfile> = {
  novice: { reaction: [0.28, 0.75], aimError: 0.95, mistakeBase: 0.2, mistakePerFloor: 0.002 },
  average: { reaction: [0.18, 0.5], aimError: 0.7, mistakeBase: 0.12, mistakePerFloor: 0.0015 },
  expert: { reaction: [0.05, 0.16], aimError: 0.2, mistakeBase: 0.01, mistakePerFloor: 0.0002 },
  demo: { reaction: [0.12, 0.34], aimError: 0.5, mistakeBase: 0.1, mistakePerFloor: 0.003 },
};

/** 帶有人類誤差的自動玩家；展示模式與難度量測共用 */
export class Autopilot {
  private runner: PlanRunner | null = null;
  private rng: SeededRng;
  private lastGround = -2;
  private delay = 0;
  private replanIn = 0;
  private wasBounce = false;
  /** 失誤時不在空中修正，才會真的踩到尖刺或跌落，像真人一樣 */
  private committed = false;

  constructor(
    seed: number,
    private skill: SkillProfile = SKILLS.demo
  ) {
    this.rng = new SeededRng(seed ^ 0x5bd1e995);
  }

  dir(sim: Simulation): Dir {
    const s = sim.s;
    if (s.status !== 'playing') return 0;
    const bounced = s.ground < 0 && s.vy < -4;
    const landed = s.ground >= 0 && s.ground !== this.lastGround;
    if (landed || (bounced && !this.wasBounce)) {
      this.runner = null;
      this.committed = false;
      this.delay = this.rng.range(this.skill.reaction[0], this.skill.reaction[1]);
      this.replanIn = 0;
    }
    this.wasBounce = bounced;
    if (s.ground >= 0) this.lastGround = s.ground;
    else if (bounced) this.lastGround = -2;

    if (this.delay > 0) {
      this.delay -= 1 / 120;
      return 0;
    }
    this.replanIn -= 1 / 120;
    if (!this.runner || (this.replanIn <= 0 && !this.committed)) this.replan(sim);
    return this.runner ? this.runner.dir(sim) : 0;
  }

  private replan(sim: Simulation): void {
    const s = sim.s;
    const grounded = s.ground >= 0;
    // 站在平台上時計畫定案後執行到底；空中則定期修正
    if (this.runner && grounded) return;
    this.replanIn = 0.22;
    const scored = candidatePlans(sim, [0, 0.35, 0.8])
      .map((p) => rehearse(sim, p))
      .map((o) => ({ o, v: rate(o) }))
      .sort((a, b) => b.v - a.v);
    if (scored.length === 0) return;
    const pMistake = this.skill.mistakeBase + this.skill.mistakePerFloor * s.floor;
    const slip = grounded && this.rng.next() < pMistake;
    this.committed = slip;
    const pick =
      slip
        ? scored[Math.min(scored.length - 1, this.rng.int(1, scored.length - 1) || 0)]
        : scored[0];
    if (!pick || (!grounded && pick.v <= -1000 && this.runner)) return;
    const err = (this.rng.next() + this.rng.next() - 1) * this.skill.aimError * (grounded ? 1 : 0.5);
    this.runner = new PlanRunner({ ...pick.o.plan, aim: pick.o.plan.aim + err });
  }
}

/**
 * 搜尋器：在真實模擬裡找出零傷害走到 goalFloor 的操作。
 * 深度優先＋回溯；找得到就證明該種子到該樓層確實可行。
 */
export function findCleanRoute(seed: number, goalFloor: number, budget = 30000): { ok: boolean; floor: number; nodes: number } {
  const root = new Simulation(seed);
  root.silent = true;
  while (root.s.ground < 0) root.step(0);
  let nodes = 0;
  let deepest = 0;
  // 先試「不等待」的走法；都走不通時才回頭展開「等一下再走」
  const stack: { sim: Simulation; waits: readonly number[] }[] = [{ sim: root, waits: [0] }];
  while (stack.length > 0 && nodes < budget) {
    const { sim, waits } = stack.pop() as { sim: Simulation; waits: readonly number[] };
    deepest = Math.max(deepest, sim.s.floor);
    if (sim.s.floor >= goalFloor) return { ok: true, floor: sim.s.floor, nodes };
    if (waits.length === 1 && sim.s.ground >= 0) stack.push({ sim, waits: [0.35, 0.8] });
    const next: { sim: Simulation; v: number }[] = [];
    for (const plan of candidatePlans(sim, waits)) {
      nodes++;
      const o = rehearse(sim, plan);
      const v = rate(o);
      if (v > -1000) next.push({ sim: o.sim, v });
    }
    next.sort((x, y) => x.v - y.v);
    // 分數最高者最後推入、最先展開；保留數個備案供回溯
    for (const n of next.slice(-6)) stack.push({ sim: n.sim, waits: [0] });
  }
  return { ok: false, floor: deepest, nodes };
}
