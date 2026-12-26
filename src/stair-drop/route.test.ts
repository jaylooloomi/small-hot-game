import { describe, expect, it } from 'vitest';
import { Autopilot, SKILLS, findCleanRoute } from './autopilot';
import { Simulation } from './simulation';

/**
 * 可行性證明：在真實模擬裡搜尋一條零傷害路線。
 * 種子數可用環境變數放大，例如 STAIR_SEEDS=1000 STAIR_OFFSET=0。
 */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const SEEDS = Number(env.STAIR_SEEDS ?? 24);
const OFFSET = Number(env.STAIR_OFFSET ?? 0);

describe('永遠有可行路線', () => {
  it(`${SEEDS} 組種子都能零傷害走到 200 樓`, () => {
    const failed: string[] = [];
    for (let i = 0; i < SEEDS; i++) {
      const seed = (i + OFFSET) * 31 + 5;
      const r = findCleanRoute(seed, 200);
      if (!r.ok) failed.push(`seed ${seed} 卡在 ${r.floor}`);
    }
    expect(failed).toEqual([]);
  }, 600_000);

  it('自動玩家只靠左右鍵就能玩，且終究會結束', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const sim = new Simulation(seed);
      sim.silent = true;
      const bot = new Autopilot(seed, SKILLS.novice);
      while (sim.s.status === 'playing' && sim.s.time < 400) sim.step(bot.dir(sim));
      expect(sim.s.floor).toBeGreaterThan(8);
      expect(sim.s.status).toBe('over');
    }
  }, 60_000);
});
