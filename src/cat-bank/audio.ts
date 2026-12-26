import type { BankEvent } from './choreography';

/** 全程以 Web Audio 即時合成，不載入音檔；音高帶亂數，循環聽久不膩。 */
export class BankSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  muted = false;

  /** 瀏覽器規定要有使用者手勢才能出聲 */
  unlock(): void {
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return;
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, len);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  private tone(f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'sine', delay = 0): void {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(freq: number, dur: number, gain: number, q = 1, delay = 0): void {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    s.buffer = this.noise;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master!);
    s.start(t, Math.random() * 0.5, dur + 0.02);
  }

  private metal(base: number, gain: number, dur: number, delay = 0): void {
    // 硬幣的非諧波泛音
    for (const [r, a] of [[1, 1], [1.52, 0.6], [2.31, 0.45], [3.17, 0.25]]) {
      this.tone(base * r, base * r * 0.995, dur / Math.sqrt(r), gain * a, 'sine', delay);
    }
  }

  private meow(question: boolean): void {
    const c = this.ctx!;
    const t = c.currentTime;
    const k = 0.92 + Math.random() * 0.2;
    const dur = question ? 0.5 : 0.36;
    const o = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520 * k, t);
    o.frequency.linearRampToValueAtTime(760 * k, t + dur * 0.35);
    o.frequency.linearRampToValueAtTime((question ? 860 : 430) * k, t + dur);
    f.type = 'bandpass';
    f.Q.value = 3.2;
    f.frequency.setValueAtTime(800, t);
    f.frequency.linearRampToValueAtTime(1900, t + dur * 0.4);
    f.frequency.linearRampToValueAtTime(900, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.2, t + dur * 0.2);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private get ready(): boolean {
    return !!this.ctx && !this.muted && this.ctx.state === 'running';
  }

  /** 連擊越高、音階越往上爬（五聲音階，怎麼接都好聽） */
  streak(n: number): void {
    if (!this.ready) return;
    const scale = [0, 2, 4, 7, 9];
    const i = Math.min(n - 1, 14);
    const f = 523 * 2 ** ((scale[i % 5] + 12 * Math.floor(i / 5)) / 12);
    this.tone(f, f, 0.22, 0.13, 'triangle');
    this.tone(f * 2, f * 2, 0.14, 0.05, 'sine', 0.03);
  }

  perfect(): void {
    if (!this.ready) return;
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, f, 0.22, 0.12, 'triangle', i * 0.055));
  }

  pinch(): void {
    if (!this.ready) return;
    this.hiss(300, 0.12, 0.9, 1.5);
    this.tone(220, 60, 0.18, 0.4, 'square');
    this.meow(true);
  }

  tick(): void {
    if (this.ready) this.tone(1250, 1150, 0.05, 0.12, 'triangle');
  }

  finish(best: boolean): void {
    if (!this.ready) return;
    const notes = best ? [523, 659, 784, 1047, 1319] : [784, 659, 523];
    notes.forEach((f, i) => this.tone(f, f, 0.35, 0.16, 'triangle', i * 0.13));
  }

  play(e: BankEvent): void {
    if (!this.ready) return;
    const r = 0.94 + Math.random() * 0.12;
    switch (e) {
      case 'pick': this.metal(2900 * r, 0.05, 0.16); break;
      case 'drop': this.metal(2300 * r, 0.09, 0.3); this.hiss(900, 0.05, 0.25); break;
      case 'whirr':
        for (let i = 0; i < 16; i++) this.hiss(1500 + (i % 2) * 500, 0.022, 0.13, 5, i * 0.05);
        break;
      case 'doorOpen': this.hiss(700, 0.07, 0.4); this.tone(260 * r, 170, 0.1, 0.16, 'triangle'); break;
      case 'tap':
      case 'pat': this.tone(190 * r, 90, 0.08, 0.3); this.metal(2700 * r, 0.02, 0.1); break;
      case 'drag': this.hiss(3200, 0.36, 0.13, 2); break;
      case 'jam':
      case 'tug':
        this.hiss(420, 0.1, 0.5, 2);
        this.metal(1500 * r, 0.05, 0.12);
        for (let i = 0; i < 4; i++) this.hiss(2100, 0.02, 0.2, 6, 0.04 + i * 0.035);
        break;
      case 'confused': this.meow(true); break;
      case 'poke': this.tone(150 * r, 80, 0.07, 0.35); this.metal(1900 * r, 0.04, 0.12); break;
      case 'pop': this.tone(330 * r, 880 * r, 0.09, 0.22, 'triangle'); break;
      case 'clink': [0, 0.07, 0.12].forEach((d, i) => this.metal((2500 + i * 320) * r, 0.08 / (i + 1), 0.4, d)); break;
      case 'doorClose': this.hiss(520, 0.08, 0.55); this.tone(170 * r, 90, 0.1, 0.25, 'triangle'); break;
      case 'purr': if (Math.random() < 0.6) this.meow(false); break;
    }
  }
}
