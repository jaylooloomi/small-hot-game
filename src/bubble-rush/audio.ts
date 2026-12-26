import { rngFor } from './levels';

const SCALE = [0, 2, 4, 7, 9];
const hz = (semi: number): number => 261.63 * 2 ** (semi / 12);
const CHORDS: readonly (readonly number[])[] = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14], [2, 5, 9], [4, 7, 11]];

/** 全部用 Web Audio 即時合成：矽膠啵聲、玩具嗶聲、隨機和弦節奏。 */
export class BubbleAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  /** 音樂獨立一條音量，啵聲永遠要在音樂前面 */
  private music!: GainNode;
  private noise!: AudioBuffer;
  private timer: number | null = null;
  private nextT = 0;
  private step = 0;
  private prog: readonly (readonly number[])[] = CHORDS.slice(0, 4);
  private bpm = 104;
  private heat = 0;
  private danger = false;
  private boss = false;
  muted = false;

  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(this.ctx.destination);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0.34;
      this.music.connect(this.master);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.25, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  private tone(f: number, dur: number, type: OscillatorType, vol: number, delay = 0, endF = f, at?: number): void {
    if (!this.ctx) return;
    const t = (at ?? this.ctx.currentTime) + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (endF !== f) o.frequency.exponentialRampToValueAtTime(endF, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    // 只衰減到 4% 再收尾：直接降到趨近零的話，聽起來只剩一聲「喀」
    g.gain.exponentialRampToValueAtTime(vol * 0.04, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.015);
    o.connect(g).connect(at === undefined ? this.master : this.music);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(dur: number, freq: number, vol: number, at?: number): void {
    if (!this.ctx) return;
    const t = at ?? this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    s.buffer = this.noise;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 1.1;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(vol * 0.03, t + dur);
    s.connect(f).connect(g).connect(at === undefined ? this.master : this.music);
    s.start(t, 0, dur);
  }

  /** 「啵」：低頻快速上滑＋一點橡膠摩擦聲，連擊越高音階越高。 */
  pop(combo: number): void {
    const k = Math.min(combo - 1, 19);
    const f = hz(SCALE[k % 5] + 12 * Math.floor(k / 5));
    const wobble = 0.94 + Math.random() * 0.12;
    this.tone(170 * wobble, 0.075, 'sine', 0.95, 0, 620 * wobble);
    this.hiss(0.028, 2300 * wobble, 0.5);
    this.tone(f, 0.17, 'triangle', 0.13, 0.018);
  }

  dud(): void { this.tone(150, 0.12, 'square', 0.2, 0, 85); this.hiss(0.05, 500, 0.3); }
  trap(): void { this.tone(330, 0.3, 'sawtooth', 0.22, 0, 60); this.hiss(0.2, 900, 0.5); }
  go(): void { this.tone(880, 0.09, 'square', 0.12); this.tone(1320, 0.12, 'square', 0.12, 0.08); }
  wave(): void { this.tone(988, 0.09, 'square', 0.24); }
  tick(): void { this.tone(1250, 0.06, 'square', 0.38); }
  ui(): void { this.tone(520, 0.06, 'triangle', 0.2, 0, 760); }
  flip(): void { this.tone(210, 0.42, 'sine', 0.2, 0, 900); this.tone(130, 0.14, 'sine', 0.6, 0.98, 60); }
  tier(m: number): void { for (let i = 0; i < 4; i++) this.tone(hz(12 + i * 4 + m), 0.12, 'square', 0.07, i * 0.05); }
  clear(big: boolean): void {
    const notes = big ? [0, 4, 7, 12, 16, 19, 24] : [7, 12, 16];
    notes.forEach((n, i) => this.tone(hz(n + 12), 0.2, 'triangle', 0.2, i * 0.065));
  }
  timeout(): void { [400, 320, 200].forEach((f, i) => this.tone(f, 0.22, 'sawtooth', 0.14, i * 0.17, f * 0.85)); }
  over(): void { [12, 9, 5, 0].forEach((n, i) => this.tone(hz(n), 0.36, 'triangle', 0.24, i * 0.2)); }

  /** 每台機器一組新的和弦進行；關卡越高節奏越快。 */
  setGroove(seed: number, shell: number, level: number): void {
    const rng = rngFor(seed, 9, shell);
    this.prog = [CHORDS[0], ...Array.from({ length: 3 }, () => CHORDS[rng.int(1, CHORDS.length - 1)])];
    this.bpm = Math.min(150, 102 + level * 1.4);
  }

  /** 魔王登場：低吼加兩下重擊。 */
  bossIntro(): void {
    this.tone(62, 0.9, 'sawtooth', 0.26, 0, 41);
    this.tone(66, 0.9, 'sawtooth', 0.2, 0, 43);
    [0.45, 0.72].forEach((d) => this.tone(120, 0.24, 'sine', 0.7, d, 38));
  }

  bossHit(): void {
    this.tone(190, 0.2, 'square', 0.16, 0, 55);
    this.tone(95, 0.22, 'sine', 0.6, 0, 40);
    this.hiss(0.12, 1400, 0.4);
  }

  clutch(): void {
    this.tone(70, 0.7, 'sine', 0.8, 0, 38);
    [0, 7, 12, 19, 24].forEach((n, i) => this.tone(hz(n + 12), 0.32, 'triangle', 0.2, 0.22 + i * 0.07));
  }

  record(): void { [12, 16, 19, 24, 19, 24].forEach((n, i) => this.tone(hz(n + 7), 0.18, 'square', 0.08, i * 0.08)); }

  /** 音樂跟著場上狀況疊層：連擊越高越熱鬧，快沒時間時加速並拿掉旋律。 */
  setIntensity(heat: number, danger: boolean, boss: boolean): void {
    this.boss = boss;
    this.heat = heat;
    this.danger = danger;
  }

  startMusic(): void {
    if (this.timer !== null || !this.ctx) return;
    this.nextT = this.ctx.currentTime + 0.05;
    this.timer = window.setInterval(() => this.schedule(), 40);
  }

  stopMusic(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    if (!this.ctx) return;
    // 分頁被節流後直接跳到現在，避免一次補播一大串
    if (this.nextT < this.ctx.currentTime - 0.2) this.nextT = this.ctx.currentTime;
    while (this.nextT < this.ctx.currentTime + 0.12) {
      const s = this.step++ % 32;
      const chord = this.prog[Math.floor(s / 8)];
      const t = this.nextT;
      if (s % 4 === 0) this.tone(115, 0.13, 'sine', 0.3, 0, 45, t);
      if (s % 4 === 2) this.hiss(0.03, 7000, 0.09, t);
      if (s % 8 === 0 || s % 8 === 3) this.tone(hz(chord[0] - 24), 0.2, 'triangle', 0.17, 0, undefined, t);
      if (this.heat > 0.3 && s % 2 === 0) this.hiss(0.02, 9500, 0.07, t);
      if (this.heat > 0.3 && s % 8 === 4) this.hiss(0.11, 1900, 0.28, t);
      if (this.heat > 0.6 && !this.danger) this.tone(hz(chord[(s * 5) % 3] + 24), 0.09, 'square', 0.028, 0, undefined, t);
      if (this.boss) this.tone(hz(chord[0] - 24 + (s % 4 === 3 ? 1 : 0)), 0.1, 'sawtooth', 0.075, 0, undefined, t);
      if (this.danger && s % 2 === 0) this.tone(hz(chord[0] + 12), 0.07, 'square', 0.05, 0, undefined, t);
      if (!this.danger && s % 2 === 1) this.tone(hz(chord[(s >> 1) % 3]), 0.1, 'triangle', 0.045, 0, undefined, t);
      this.nextT += 30 / (this.bpm * (this.danger ? 1.3 : 1 + this.heat * 0.08));
    }
  }
}
