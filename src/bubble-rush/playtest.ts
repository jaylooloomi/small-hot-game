import { SeededRng } from '../engine/prng';
import { BubbleSimulation } from './simulation';

/** 模擬玩家：反應時間、連按間隔、失誤率。數值是假設，不是真人數據。 */
export interface BotSkill {
  name: string;
  react: number;
  gap: number;
  jitter: number;
  miss: number;
  recall: number;
}

export const BOTS: readonly BotSkill[] = [
  { name: '新手', react: 620, gap: 480, jitter: 0.35, miss: 0.06, recall: 0.82 },
  { name: '一般', react: 430, gap: 300, jitter: 0.3, miss: 0.035, recall: 0.93 },
  { name: '高手', react: 300, gap: 185, jitter: 0.22, miss: 0.015, recall: 0.985 },
];

export interface RunReport {
  level: number;
  seconds: number;
  score: number;
  deaths: string[];
  /** 每關剩餘時間比例，用來看張力 */
  slack: number[];
  /** 不能操作的時間占比（過場） */
  idle: number;
}

export function playRun(seed: number, bot: BotSkill, maxSeconds = 900): RunReport {
  const sim = new BubbleSimulation();
  const rng = new SeededRng(seed ^ 0x1234567);
  sim.start('challenge', seed);
  const STEP = 1000 / 60;
  const r: RunReport = { level: 1, seconds: 0, score: 0, deaths: [], slack: [], idle: 0 };
  let wait = 0;
  let idle = 0;
  let t = 0;
  const jitter = (): number => 1 + rng.range(-bot.jitter, bot.jitter);
  while (sim.phase !== 'over' && t < maxSeconds * 1000) {
    sim.update(STEP);
    t += STEP;
    if (sim.phase !== 'play') idle += STEP;
    for (const e of sim.drain()) {
      if (e.type === 'go' || e.type === 'wave') wait = bot.react * jitter();
      else if (e.type === 'timeout') r.deaths.push(sim.spec.kind);
      else if (e.type === 'clear') r.slack.push(sim.timeLeft / sim.spec.timeMs);
    }
    if (sim.phase !== 'play') continue;
    wait -= STEP;
    if (wait > 0) continue;
    const good = sim.need.flatMap((n, i) => (n > 0 ? [i] : []));
    const bad = sim.need.flatMap((n, i) => (n > 0 ? [] : [i]));
    const slip = rng.next() < (sim.spec.kind === 'memory' ? 1 - bot.recall : bot.miss);
    sim.press(slip && bad.length ? bad[rng.int(0, bad.length - 1)] : good[rng.int(0, good.length - 1)]);
    wait = bot.gap * jitter();
  }
  return { ...r, level: sim.level, seconds: t / 1000, score: sim.score, idle: idle / t };
}
