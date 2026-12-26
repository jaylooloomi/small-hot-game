import { describe, expect, it } from 'vitest';
import { Autopilot, SKILLS, findCleanRoute } from './autopilot';
import { Simulation } from './simulation';

/**
 * 可行性證明：在真實模擬裡搜尋一條零傷害路線。
 * 種子數可用環境變數放大，例如 STAIR_SEEDS=1000 STAIR_OFFSET=0。
 */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const SEEDS = Number(env.STAIR_SEEDS ?? 12);
const OFFSET = Number(env.STAIR_OFFSET ?? 0);

describe('永遠有可行路線', () => {
  // 一組種子一個測試，並先讓出執行緒，避免長迴圈卡住 vitest 的回報
  it.each(Array.from({ length: SEEDS }, (_, i) => (i + OFFSET) * 31 + 5))(
    '種子 %i 能零傷害走到 200 樓',
    async (seed) => {
      await new Promise((r) => setTimeout(r, 0));
      const r = findCleanRoute(seed, 200);
      expect(r.ok, `卡在 ${r.floor}`).toBe(true);
    },
    60_000
  );

  it('自動玩家只靠左右鍵就能玩，且終究會結束', async () => {
    for (let seed = 1; seed <= 4; seed++) {
      await new Promise((r) => setTimeout(r, 0));
      const sim = new Simulation(seed);
      sim.silent = true;
      const bot = new Autopilot(seed, SKILLS.novice);
      while (sim.s.status === 'playing' && sim.s.time < 400) sim.step(bot.dir(sim));
      expect(sim.s.floor).toBeGreaterThan(8);
      expect(sim.s.status).toBe('over');
    }
  }, 60_000);
});
