/**
 * 陀螺擂台勝率統計（多執行緒）
 * 用法：node scripts/spin-arena-balance.ts [每組場次=200] [難度=hard] [執行緒=10]
 */
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { pathToFileURL } from 'url';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';

type Job = { arena: string; a: string; b: string; sa: string; sb: string; hold: boolean; n: number; seed: number };
type Row = Job & { wins: number; reasons: Record<string, number>; times: number[]; hits: number };

if (!isMainThread) {
  const { autoDuel } = await import(workerData.bundle);
  parentPort!.on('message', (job: Job) => {
    const row: Row = { ...job, wins: 0, reasons: {}, times: [], hits: 0 };
    for (let i = 0; i < job.n; i++) {
      const d = autoDuel(job.arena, [job.a, job.b], [job.sa, job.sb], job.seed + i, { holdSpecial: [false, job.hold] });
      if (d.winner === 0) row.wins++;
      row.reasons[d.reason] = (row.reasons[d.reason] ?? 0) + 1;
      row.times.push(d.time);
      row.hits += d.tops[0].hits;
    }
    parentPort!.postMessage(row);
  });
} else {
  const n = Number(process.argv[2] ?? 200);
  const skill = process.argv[3] ?? 'hard';
  const threads = Number(process.argv[4] ?? 10);
  const { build } = await import('esbuild');
  const dir = mkdtempSync(join(tmpdir(), 'spin-balance-'));
  const out = join(dir, 'sim.mjs');
  await build({ entryPoints: [resolve('src/spin-arena/autoplay.ts')], bundle: true, format: 'esm', outfile: out, logLevel: 'error' });

  const TOPS = ['ember', 'wok', 'lotus', 'heart'];
  const ARENAS = ['bowl', 'gates', 'drums'];
  const jobs: Job[] = [];
  let seed = 1;
  const push = (j: Omit<Job, 'seed'>) => { jobs.push({ ...j, seed }); seed += j.n; };
  for (const arena of ARENAS) {
    for (const a of TOPS) for (const b of TOPS) if (a !== b) push({ arena, a, b, sa: skill, sb: skill, hold: false, n });
    for (const a of TOPS) push({ arena, a, b: a, sa: skill, sb: skill, hold: true, n });
    for (const [sa, sb] of [['hard', 'easy'], ['hard', 'normal'], ['normal', 'easy'], ['novice', 'easy'], ['novice', 'normal'], ['novice', 'hard']])
      for (const a of TOPS) for (const b of TOPS) push({ arena, a, b, sa, sb, hold: false, n: Math.ceil(n / 5) });
  }
  const t0 = performance.now();
  const rows: Row[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: threads }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { bundle: pathToFileURL(out).href } });
    const feed = () => { if (next < jobs.length) w.postMessage(jobs[next++]); else void w.terminate().then(() => done()); };
    w.on('message', (r: Row) => { rows.push(r); feed(); });
    w.on('error', fail);
    feed();
  })));
  rmSync(dir, { recursive: true, force: true });

  const rate = (list: Row[], flip?: (r: Row) => boolean) => {
    let w = 0; let t = 0;
    for (const r of list) { w += flip?.(r) ? r.n - r.wins : r.wins; t += r.n; }
    return `${((100 * w) / Math.max(1, t)).toFixed(1).padStart(5)}%`;
  };
  const main = rows.filter((r) => r.sa === skill && r.sb === skill && !r.hold && r.n === n && r.a !== r.b);
  const of = (id: string, list = main) => rate(list.filter((r) => r.a === id || r.b === id), (r) => r.b === id);
  console.log(`主統計 ${main.reduce((s, r) => s + r.n, 0)} 局（${skill} AI 互打），全部 ${rows.reduce((s, r) => s + r.n, 0)} 局，${((performance.now() - t0) / 1000).toFixed(1)} 秒`);
  console.log(`\n總勝率 | ${ARENAS.join('  ')} || 對 ${TOPS.join('  ')}`);
  for (const a of TOPS) {
    console.log(a.padEnd(6), of(a), '|', ARENAS.map((s) => of(a, main.filter((r) => r.arena === s))).join(' '), '||',
      TOPS.map((b) => (a === b ? '   -  ' : rate(main.filter((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a)), (r) => r.b === a))).join(' '));
  }
  console.log('左側勝率', rate(main));
  for (const s of ARENAS) {
    const list = main.filter((r) => r.arena === s);
    const t = list.flatMap((r) => r.times).sort((x, y) => x - y);
    const why: Record<string, number> = {};
    for (const r of list) for (const k in r.reasons) why[k] = (why[k] ?? 0) + r.reasons[k];
    const parts = Object.entries(why).map(([k, v]) => `${k} ${((100 * v) / t.length).toFixed(0)}%`).join('、');
    console.log(s.padEnd(6), parts, `｜秒數 10%/中位/90%/最長 ${[0.1, 0.5, 0.9, 1].map((p) => t[Math.min(t.length - 1, Math.floor(p * t.length))].toFixed(1)).join(' / ')}｜平均互撞 ${(list.reduce((x, r) => x + r.hits, 0) / t.length).toFixed(0)}`);
  }
  for (const [sa, sb] of [['hard', 'easy'], ['hard', 'normal'], ['normal', 'easy'], ['novice', 'easy'], ['novice', 'normal'], ['novice', 'hard']]) { const l = rows.filter((r) => r.sa === sa && r.sb === sb); console.log(`${sa} 對 ${sb}`, rate(l), TOPS.map((x) => `${x} ${rate(l.filter((r) => r.a === x))}`).join(' ')); }
  console.log('會用必殺 對 不用：', TOPS.map((a) => `${a} ${rate(rows.filter((r) => r.hold && r.a === a))}`).join('  '));
}
