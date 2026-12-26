/** 畫質等級：0 最高。scale 為解析度倍率，grass 為草的比例，shadow 為陰影倍率。 */
export const LEVELS = [
  { scale: 1, grass: 1, shadow: 1 },
  { scale: 0.75, grass: 0.7, shadow: 1 },
  { scale: 0.55, grass: 0.45, shadow: 0.5 },
] as const;

const WINDOW = 90;
/** 每幀超過這個毫秒數（低於約 42 FPS）算吃力 */
const SLOW = 24;

/**
 * 依最近的幀時間決定畫質。連續兩個區段都慢才降級；
 * 降了卻沒變快，代表瓶頸不在畫質（例如省電模式鎖 30 FPS），還原並停止調整。
 */
export class QualityGovernor {
  level = 0;
  private samples: number[] = [];
  private slowWindows = 0;
  private before: number | null = null;
  private locked = false;

  /** 回傳新等級；不用改變時回傳 null。 */
  sample(ms: number): number | null {
    // 切到別的分頁或剛回來的長間隔不算
    if (this.locked || !(ms > 0) || ms > 1000) return null;
    this.samples.push(ms);
    if (this.samples.length < WINDOW) return null;
    const median = this.samples.sort((a, b) => a - b)[WINDOW >> 1];
    this.samples = [];
    if (this.before !== null) {
      const helped = median < this.before * 0.88;
      this.before = null;
      if (!helped) {
        this.locked = true;
        return --this.level;
      }
    }
    this.slowWindows = median > SLOW ? this.slowWindows + 1 : 0;
    if (this.slowWindows < 2 || this.level === LEVELS.length - 1) return null;
    this.slowWindows = 0;
    this.before = median;
    return ++this.level;
  }
}
