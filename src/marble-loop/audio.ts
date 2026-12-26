import type { SimEvent } from './simulation';

/** 全程以 Web Audio 合成的木軌 ASMR：滾動聲、木頭敲擊、鋼珠互碰。 */
export class MarbleAudio {
  muted = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private rollGain: GainNode | null = null;
  private rollTone: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;
  private lastHit = 0;

  /** 瀏覽器要求使用者操作後才能出聲 */
  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.7;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      this.rollTone = this.ctx.createBiquadFilter();
      this.rollTone.type = 'bandpass';
      this.rollTone.frequency.value = 300;
      this.rollTone.Q.value = 0.8;
      this.rollGain = this.ctx.createGain();
      this.rollGain.gain.value = 0;
      src.connect(this.rollTone).connect(this.rollGain).connect(this.master);
      src.start();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.03);
  }

  update(speeds: readonly number[], events: readonly SimEvent[], paused: boolean): void {
    if (!this.ctx || !this.rollGain || !this.rollTone) return;
    const now = this.ctx.currentTime;
    const energy = paused ? 0 : Math.sqrt(speeds.reduce((s, v) => s + v * v, 0));
    this.rollGain.gain.setTargetAtTime(Math.min(0.16, energy * 0.017), now, 0.08);
    this.rollTone.frequency.setTargetAtTime(210 + Math.min(700, energy * 55), now, 0.1);
    for (const e of events) {
      if (now - this.lastHit < 0.012) continue;
      this.lastHit = now;
      if (e.type === 'click') this.hit(2600 + Math.random() * 1500, 0.035, 0.22 * e.strength, 9);
      else {
        this.hit(420 + Math.random() * 260, 0.07, 0.6 * e.strength, 5);
        this.hit(1300 + Math.random() * 400, 0.025, 0.2 * e.strength, 4);
      }
    }
  }

  /** 倒數、起跑與衝線的提示音 */
  chime(kind: 'tick' | 'go' | 'lead' | 'win'): void {
    if (!this.ctx || !this.master) return;
    const notes = { tick: [440], go: [880], lead: [660, 880], win: [523, 659, 784, 1047] }[kind];
    notes.forEach((freq, i) => {
      const t = this.ctx!.currentTime + i * 0.11;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(kind === 'lead' ? 0.05 : 0.14, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'tick' ? 0.18 : 0.5));
      osc.connect(g).connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  private hit(freq: number, decay: number, gain: number, q: number): void {
    if (!this.ctx || !this.master || gain < 0.005) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain * 2.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay * 3);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + decay * 3 + 0.02);
  }
}
