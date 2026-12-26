import type { Texture } from './catalog';

/** 全程式合成的 ASMR 音效（無外部音檔）。瀏覽器規定要先有一次點擊才能出聲。 */
export class SliceAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  enabled = true;

  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.68 : 0;
      // 多個聲音疊在一起時壓住峰值，避免破音
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      this.master.connect(limiter).connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(on ? 0.68 : 0, this.ctx.currentTime, 0.02);
  }

  private burst(type: BiquadFilterType, from: number, to: number, q: number, gain: number, length: number, delay = 0): void {
    if (!this.ctx || !this.master || !this.noise || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, length * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.4, length + 0.05);
  }

  private tone(from: number, to: number, gain: number, length: number, delay = 0): void {
    if (!this.ctx || !this.master || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  /** 刀刃滑過果肉，依質地換音色 */
  slice(length: number, texture: Texture): void {
    const p = 0.85 + Math.random() * 0.3;
    /** 不規則的細碎顆粒 */
    const grains = (n: number, low: number, high: number, q: number, gain: number, size: number) => {
      for (let i = 0; i < n; i++) {
        const f = (low + Math.random() * (high - low)) * p;
        this.burst('bandpass', f, f * 0.7, q, gain * (0.6 + Math.random() * 0.8), size, Math.random() * length);
      }
    };
    if (texture === 'crisp') {
      this.burst('highpass', 5200 * p, 3000 * p, 0.7, 0.16, length);
      grains(16, 2400, 6200, 4, 0.5, 0.016);
      this.tone(520 * p, 240, 0.12, 0.05);
    } else if (texture === 'soft') {
      this.burst('lowpass', 1100 * p, 320, 0.8, 0.5, length * 1.25);
      grains(3, 500, 1100, 2, 0.2, 0.05);
    } else if (texture === 'juicy') {
      this.burst('bandpass', 2400 * p, 800 * p, 0.8, 0.28, length);
      this.burst('lowpass', 800 * p, 260, 0.7, 0.35, length);
      grains(6, 1400, 3600, 3, 0.26, 0.025);
      // 汁液擠出的咕啾聲：短促上滑音
      for (let i = 0; i < 3; i++) this.tone((260 + Math.random() * 200) * p, (620 + Math.random() * 400) * p, 0.05, 0.05, length * 0.5 + Math.random() * 0.12);
    } else {
      this.crack();
      grains(9, 900, 2600, 5, 0.5, 0.022);
      this.burst('bandpass', 1300 * p, 600, 1, 0.3, length);
    }
  }
  /** 硬殼裂開或刀被彈開 */
  crack(): void {
    const p = 0.9 + Math.random() * 0.2;
    this.tone(330 * p, 120, 0.4, 0.07);
    this.tone(870 * p, 640, 0.13, 0.05);
    this.burst('bandpass', 2300 * p, 1200, 2.5, 0.6, 0.03);
  }
  /** 椰子水、石榴籽之類一口氣流出來 */
  gush(): void {
    this.burst('bandpass', 900, 420, 0.9, 0.3, 0.55);
    for (let i = 0; i < 9; i++) this.tone(320 + Math.random() * 380, 700 + Math.random() * 500, 0.04, 0.05, 0.04 + Math.random() * 0.45);
  }
  /** 刀碰砧板 */
  knock(): void {
    const p = 0.92 + Math.random() * 0.16;
    this.tone(210 * p, 85, 0.42, 0.09);
    this.burst('bandpass', 1500 * p, 700, 1.4, 0.32, 0.045);
  }
  /** 果肉落在砧板 */
  plop(delay = 0): void {
    this.tone(150 + Math.random() * 60, 62, 0.22, 0.12, delay);
    this.burst('lowpass', 900, 200, 0.6, 0.2, 0.09, delay);
  }
  /** 金色水果或滿分：一小串上行鈴聲 */
  chime(): void {
    [1318, 1661, 1976, 2637].forEach((f, i) => {
      this.tone(f, f * 0.998, 0.09, 0.7, i * 0.075);
      this.tone(f * 2.01, f * 2, 0.025, 0.35, i * 0.075);
    });
  }
  /** 倒數最後幾秒的滴答 */
  tick(): void {
    this.tone(1250, 1100, 0.07, 0.035);
  }
  whoosh(): void {
    this.burst('bandpass', 420, 1100, 0.7, 0.07, 0.35);
  }
}
