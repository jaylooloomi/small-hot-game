import { FRUITS } from './catalog';

const KEY = 'fruit_slice_v1';

export interface Progress {
  /** 每種水果切過幾顆 */
  seen: Record<string, number>;
  /** 每種金色水果切過幾顆 */
  gold: Record<string, number>;
  best: number;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function counts(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (typeof value !== 'object' || value === null) return out;
  for (const { id } of FRUITS) {
    const n = (value as Record<string, unknown>)[id];
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) out[id] = Math.floor(n);
  }
  return out;
}

export function loadProgress(store: Store): Progress {
  try {
    const raw = JSON.parse(store.getItem(KEY) ?? '{}') as Partial<Progress> | null;
    const best = typeof raw?.best === 'number' && Number.isFinite(raw.best) ? raw.best : 0;
    return { seen: counts(raw?.seen), gold: counts(raw?.gold), best };
  } catch {
    return { seen: {}, gold: {}, best: 0 };
  }
}

export function saveProgress(store: Store, progress: Progress): void {
  try {
    store.setItem(KEY, JSON.stringify(progress));
  } catch {
    // 無痕模式或空間不足：不影響遊玩
  }
}

/** 記錄一顆；回傳是否為圖鑑新發現。 */
export function recordFruit(progress: Progress, id: string, golden: boolean): boolean {
  const book = golden ? progress.gold : progress.seen;
  const isNew = !book[id];
  book[id] = (book[id] ?? 0) + 1;
  if (golden) progress.seen[id] = (progress.seen[id] ?? 0) + 1;
  return isNew;
}
