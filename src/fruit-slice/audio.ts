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
      this.master.gain.value = this.enabled ? 0.8 : 0;
      this.master.connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.02);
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

  /** 刀刃滑過果肉：沙沙聲加上不規則的脆裂顆粒 */
  slice(length: number): void {
    const p = 0.85 + Math.random() * 0.3;
    this.burst('bandpass', 2600 * p, 900 * p, 0.8, 0.3, length);
    this.burst('lowpass', 700 * p, 260, 0.7, 0.35, length);
    for (let i = 0; i < 7; i++) this.burst('bandpass', (1500 + Math.random() * 2600) * p, 1100, 3, 0.18 + Math.random() * 0.2, 0.025, Math.random() * length);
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
