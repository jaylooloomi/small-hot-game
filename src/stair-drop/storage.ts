import { INTRO_FLOOR } from './config';
import type { PlatformKind } from './types';

export interface Best {
  floor: number;
  score: number;
}
export type Seen = Partial<Record<PlatformKind, number>>;

const count = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

/** 只接受純物件；null、陣列、數字或壞掉的 JSON 都當成沒有資料 */
function parseObject(raw: string | null): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? '');
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function parseBest(raw: string | null): Best {
  const { floor, score } = parseObject(raw);
  return count(floor) && count(score) ? { floor, score } : { floor: 0, score: 0 };
}

/** 各種平台提示看過的次數；不認得的種類與不合理的次數略過 */
export function parseSeen(raw: string | null): Seen {
  const v = parseObject(raw);
  const out: Seen = {};
  for (const k of Object.keys(INTRO_FLOOR) as PlatformKind[]) {
    const n = v[k];
    if (count(n)) out[k] = n;
  }
  return out;
}
