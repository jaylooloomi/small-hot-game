/**
 * 依幀時間調整解析度倍率。
 * 降了卻沒變快，代表不是畫不動，而是系統鎖幀（例如 iPhone 低耗電模式鎖 30 fps），就還原並停手。
 */
export class QualityGovernor {
  private slow = 0;
  private frames = 0;
  private sum = 0;
  private trial: { from: number; before: number } | null = null;
  private locked = false;

  constructor(public ratio: number, private readonly min = 0.75) {}

  /** 回傳 true 代表 ratio 有變 */
  sample(dt: number): boolean {
    // 切分頁或載入造成的單次大停頓不算
    if (this.locked || dt >= 0.1) return false;
    this.sum += dt;
    if (++this.frames < 45) return false;
    const avg = this.sum / this.frames;
    this.frames = this.sum = 0;
    if (this.trial) {
      const { from, before } = this.trial;
      this.trial = null;
      if (avg > before * 0.92) {
        this.locked = true;
        this.ratio = from;
        return true;
      }
    }
    this.slow = avg > 0.024 ? this.slow + 1 : 0;
    if (this.slow < 2 || this.ratio <= this.min) return false;
    this.slow = 0;
    this.trial = { from: this.ratio, before: avg };
    this.ratio = Math.max(this.min, this.ratio - 0.4);
    return true;
  }
}
