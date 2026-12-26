import { SeededRng } from '../engine/prng';
import type { FruitKind } from './catalog';
import { FruitBag } from './director';

/** 平分挑戰：一刀把水果切成指定比例，依真實體積計分。 */
export const SHOTS = 5;
export const TIME_LIMIT = 12;
export const MAX_SCORE = SHOTS * 100;

export interface Shot {
  kind: FruitKind;
  /** 目標：較小那塊的百分比 */
  target: number;
  /** 實際較小那塊的百分比；逾時為 null */
  actual: number | null;
  score: number;
}

/** 第一顆固定對半讓人秒懂，之後混入不對稱比例。 */
export function makeTargets(rng: SeededRng): number[] {
  const pool = [50, 40, 30, 25];
  return Array.from({ length: SHOTS }, (_, i) => (i === 0 || i === SHOTS - 1 ? 50 : pool[rng.int(0, pool.length - 1)]));
}

export interface Puzzle {
  kind: FruitKind;
  /** 水果外形種子 */
  seed: number;
  /** 擺放角度 */
  yaw: number;
  target: number;
}

/** 題號決定五顆水果、外形、角度與比例：同題號在任何裝置都是同一份考題。 */
export function makePuzzles(id: number): Puzzle[] {
  const rng = new SeededRng(id);
  const bag = new FruitBag(rng);
  return makeTargets(rng).map((target) => ({ kind: bag.next(), seed: rng.int(1, 0x7ffffffe), yaw: rng.range(-1.1, 1.1), target }));
}

/** 每日題號：以台灣時間換日，例如 20261226 */
export function dailyId(now: number): number {
  return Number(new Date(now + 8 * 3600_000).toISOString().slice(0, 10).replaceAll('-', ''));
}

export interface Duel {
  id: number;
  score: number;
}

/** 解析戰帖連結；格式不對就當作沒有戰帖。 */
export function parseDuel(params: URLSearchParams): Duel | null {
  const [id, score] = [params.get('duel') ?? '', params.get('score') ?? ''];
  if (!/^\d{1,9}$/.test(id) || !/^\d{1,3}$/.test(score)) return null;
  const duel = { id: Number(id), score: Number(score) };
  return duel.id > 0 && duel.score <= MAX_SCORE ? duel : null;
}

export function duelUrl(base: string, { id, score }: Duel): string {
  return `${base}?duel=${id}&score=${score}`;
}

export function smallerShare(a: number, b: number): number {
  return (Math.min(a, b) / (a + b)) * 100;
}

/** 誤差每 1 個百分點扣 4 分，0.5 以內算滿分。 */
export function scoreShot(target: number, actual: number | null): number {
  if (actual === null) return 0;
  const error = Math.abs(target - actual);
  return error <= 0.5 ? 100 : Math.max(0, Math.round(100 - error * 4));
}

export function verdict(shot: Shot): string {
  if (shot.actual === null) return '水果都放到壞了';
  if (shot.score === 100) return '神之一刀！';
  if (shot.score >= 92) return '幾乎完美';
  if (shot.score >= 80) return '有練過';
  if (shot.score >= 60) return '還算公平';
  if (shot.score >= 30) return '分到小塊的人要生氣了';
  return '這叫獨吞';
}

export function ratioText(small: number, digits = 0): string {
  // 只對小塊四捨五入，大塊用減的，兩邊加起來必為 100
  const s = Number(small.toFixed(digits));
  return `${s.toFixed(digits)} : ${(100 - s).toFixed(digits)}`;
}

export function rankTitle(total: number): string {
  if (total >= 485) return '人體電子秤';
  if (total >= 440) return '水果行老闆';
  if (total >= 370) return '公平的好爸媽';
  if (total >= 270) return '隨便切切派';
  if (total >= 120) return '大塊永遠是我的';
  return '建議用買切好的';
}

export function shareText(shots: readonly Shot[], url: string): string {
  const total = shots.reduce((sum, s) => sum + s.score, 0);
  const lines = shots.map((s) => `${s.kind.zh}　目標 ${ratioText(s.target)}　→ ${s.actual === null ? '沒切' : ratioText(s.actual, 1)}`);
  return [`平分挑戰 ${total}/${MAX_SCORE}「${rankTitle(total)}」`, ...lines, `同一組題目，換你切：${url}`].join('\n');
}
