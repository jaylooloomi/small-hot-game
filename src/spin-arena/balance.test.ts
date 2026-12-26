import { build } from 'esbuild';
import { Worker } from 'worker_threads';
import { describe, expect, it } from 'vitest';
import { ARENA_IDS } from './arenas';
import { TOP_IDS } from './specs';

// Over a thousand full rounds: bundled once and split across a few threads so `npm test` stays quick.
// scripts/spin-arena-balance.ts runs the large version of the same statistics.
type Round = [arena: string, a: string, b: string, skillA: string, skillB: string, seed: number];
const bundle = await build({ entryPoints: ['src/spin-arena/autoplay.ts'], bundle: true, format: 'cjs', write: false, logLevel: 'error' });
const code = `${bundle.outputFiles[0].text}
const { parentPort, workerData } = require('worker_threads');
parentPort.postMessage(workerData.map(([r, a, b, x, y, s]) => module.exports.autoDuel(r, [a, b], [x, y], s).winner));`;

async function winners(rounds: Round[], threads = 4): Promise<number[]> {
  const size = Math.ceil(rounds.length / threads);
  const parts = await Promise.all(Array.from({ length: threads }, (_, i) => new Promise<number[]>((done, fail) => {
    const w = new Worker(code, { eval: true, workerData: rounds.slice(i * size, (i + 1) * size) });
    w.once('message', done);
    w.once('error', fail);
  })));
  return parts.flat();
}

describe.concurrent('balance', () => {
  it('keeps every top between 40% and 60% overall', async () => {
    const rounds: Round[] = [];
    for (const arena of ARENA_IDS) for (const a of TOP_IDS) for (const b of TOP_IDS) if (a !== b) for (let i = 0; i < 40; i++) rounds.push([arena, a, b, 'hard', 'hard', 50_000 + rounds.length]);
    const w = await winners(rounds);
    expect(w).toHaveLength(rounds.length);
    for (const id of TOP_IDS) {
      const rate = w.filter((x, i) => rounds[i][1 + x] === id).length / (rounds.length / 2);
      expect(rate, id).toBeGreaterThan(0.4);
      expect(rate, id).toBeLessThan(0.6);
    }
  }, 60_000);

  it('orders the difficulty levels, and a first-timer can beat easy', async () => {
    const pairs = [['hard', 'easy'], ['novice', 'easy'], ['novice', 'hard']] as const;
    const rounds = pairs.flatMap(([x, y]) => Array.from({ length: 160 }, (_, i): Round => [ARENA_IDS[i % 3], TOP_IDS[i % 4], TOP_IDS[(i >> 2) % 4], x, y, 900 + i]));
    const w = await winners(rounds, 3);
    const rate = (k: number) => w.slice(k * 160, (k + 1) * 160).filter((x) => x === 0).length / 160;
    expect(rate(0)).toBeGreaterThan(0.8);
    expect(rate(1)).toBeGreaterThan(0.5);
    expect(rate(2)).toBeLessThan(0.35);
  }, 60_000);
});
