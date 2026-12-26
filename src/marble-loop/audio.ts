import type { SimEvent } from './simulation';

/** G 大調五聲音階（半音數）與和弦根音 */
const SCALE = [0, 2, 4, 7, 9, 12] as const;
const CHORDS = [196, 164.8, 130.8, 146.8] as const;

/** 全程以 Web Audio 合成的木軌 ASMR：滾動聲、木頭敲擊、鋼珠互碰。 */
export class MarbleAudio {
  muted = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private rollGain: GainNode | null = null;
  private rollTone: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;
  private lastHit = 0;
  private level: number | null = null;
  private step = 0;
  private nextNote = 0;

  /** 瀏覽器要求使用者操作後才能出聲 */
  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.7;
      // 壓縮器避免敲擊、配樂與提示音疊在一起時爆音
      this.master.connect(this.ctx.createDynamicsCompressor()).connect(this.ctx.destination);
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
    this.playMusic(paused);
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

  /** 比賽配樂的緊張程度 0–1；null 停止 */
  music(level: number | null): void {
    if (level !== null && this.level === null) {
      this.step = 0;
      this.nextNote = 0;
    }
    this.level = level;
  }

  /** 木琴五聲音階：賽程越後面，節奏越快、音符越密、聲部越高 */
  private playMusic(paused: boolean): void {
    if (!this.ctx || this.level === null || paused) return;
    const now = this.ctx.currentTime;
    if (this.nextNote < now - 0.2) this.nextNote = now + 0.05;
    const lv = this.level;
    while (this.nextNote < now + 0.15) {
      const i = this.step % 16;
      const root = CHORDS[Math.floor(this.step / 16) % CHORDS.length];
      if (i % 8 === 0) this.mallet(root / 2, 0.11, 0.6);
      if (i % 4 === 2 && lv > 0.25) this.mallet(root * 1.5, 0.05, 0.25);
      const density = i % 2 === 0 ? 0.45 + lv * 0.45 : lv * 0.6;
      if (Math.random() < density) {
        const n = SCALE[Math.floor(Math.random() * SCALE.length)] + (lv > 0.7 && Math.random() < 0.4 ? 12 : 0);
        this.mallet(392 * 2 ** (n / 12), 0.045 + (i % 4 === 0 ? 0.02 : 0), 0.32);
      }
      if (lv > 0.6 && i % 2 === 1) this.hit(5200, 0.012, 0.05 * lv, 2);
      this.step += 1;
      this.nextNote += 60 / (88 + lv * 44) / 4;
    }
  }

  private mallet(freq: number, gain: number, decay: number): void {
    const ctx = this.ctx!;
    const t = Math.max(ctx.currentTime, this.nextNote);
    for (const [ratio, amp, len] of [[1, 1, 1], [3.93, 0.22, 0.3]] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = freq * ratio;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain * amp, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay * len);
      osc.connect(g).connect(this.master!);
      osc.start(t);
      osc.stop(t + decay * len + 0.02);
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
