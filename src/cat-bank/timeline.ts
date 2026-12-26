/** 極簡關鍵影格軌道：值必定連續，循環接縫才不會跳動。 */
export type Ease = 'linear' | 'inOut' | 'in' | 'out' | 'back';

const EASE: Record<Ease, (k: number) => number> = {
  linear: (k) => k,
  inOut: (k) => k * k * (3 - 2 * k),
  in: (k) => k * k,
  out: (k) => 1 - (1 - k) * (1 - k),
  back: (k) => {
    const s = 1.4;
    const q = k - 1;
    return 1 + (s + 1) * q * q * q + s * q * q;
  },
};

interface Key {
  t: number;
  v: number;
  ease: Ease;
}

export class Track {
  private keys: Key[];

  constructor(initial: number) {
    this.keys = [{ t: 0, v: initial, ease: 'linear' }];
  }

  get last(): number {
    return this.keys[this.keys.length - 1].v;
  }

  /** 從 start 開始、花 dur 秒移到 v；start 之前維持上一個值。 */
  to(start: number, dur: number, v: number, ease: Ease = 'inOut'): void {
    const prev = this.keys[this.keys.length - 1];
    // 與上一段重疊時順延起點，避免時間倒流造成跳動
    const s = Math.max(start, prev.t);
    const e = Math.max(s + 0.02, start + dur);
    if (s > prev.t) this.keys.push({ t: s, v: prev.v, ease: 'linear' });
    this.keys.push({ t: e, v, ease });
  }

  at(t: number): number {
    const ks = this.keys;
    if (t <= ks[0].t) return ks[0].v;
    for (let i = 1; i < ks.length; i++) {
      const b = ks[i];
      if (t <= b.t) {
        const a = ks[i - 1];
        const span = b.t - a.t;
        return span <= 0 ? b.v : a.v + (b.v - a.v) * EASE[b.ease]((t - a.t) / span);
      }
    }
    return ks[ks.length - 1].v;
  }
}
