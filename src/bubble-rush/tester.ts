import type { LevelKind } from './levels';

export interface TestRun {
  level: number;
  seconds: number;
  score: number;
  clutches: number;
  lostTo: LevelKind | null;
  /** 開局到按下第一顆的秒數；整局沒按過為 null */
  firstPop: number | null;
  misses: Partial<Record<LevelKind, number>>;
  /** 上一局結束後隔幾秒再開；第一局為 null */
  retryAfter: number | null;
  /** 沒玩到輸就離開；這種局最能看出無聊或看不懂 */
  quit: boolean;
}

/**
 * 真人試玩記錄（網址加 ?test=1 才啟用）。
 * 只留在這個分頁的記憶體，不上傳、不含任何個人資料，由試玩者自己複製給主辦人。
 */
export class Tester {
  readonly runs: TestRun[] = [];
  private cur: TestRun | null = null;
  private startAt = 0;
  private endAt: number | null = null;

  begin(now: number): void {
    this.cur = {
      level: 1, seconds: 0, score: 0, clutches: 0, lostTo: null, firstPop: null, misses: {}, quit: false,
      retryAfter: this.endAt === null ? null : round(now - this.endAt),
    };
    this.startAt = now;
  }

  pop(now: number): void {
    if (this.cur) this.cur.firstPop ??= round(now - this.startAt);
  }

  miss(kind: LevelKind): void {
    if (this.cur) this.cur.misses[kind] = (this.cur.misses[kind] ?? 0) + 1;
  }

  end(now: number, r: Pick<TestRun, 'level' | 'score' | 'clutches' | 'lostTo'>, quit = false): void {
    if (!this.cur) return;
    this.runs.push({ ...this.cur, ...r, quit, seconds: round(now - this.startAt) });
    this.cur = null;
    this.endAt = now;
  }

  report(env: { fps: string; screen: string; touch: boolean }): string {
    return `啵啵試玩報告\n${JSON.stringify({ v: 1, ...env, runs: this.runs })}`;
  }
}

function round(ms: number): number {
  return Math.round(ms / 100) / 10;
}
