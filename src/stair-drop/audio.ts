/**
 * 全部以 Web Audio 即時合成，無外部音檔。
 * 配樂旋律：貝多芬《給愛麗絲》WoO 59（公版），節奏與編排為本專案原創。
 */
const N: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };

function hz(note: string): number {
  const oct = Number(note.slice(-1));
  return 440 * 2 ** ((N[note.slice(0, -1)] + (oct + 1) * 12 - 69) / 12);
}

const bar = (s: string) => s.split(' ');

const M1 = bar('E5 D#5 E5 B4 D5 C5');
const M2 = bar('A4 . . C4 E4 A4');
const M3 = bar('B4 . . E4 G#4 B4');
const M4 = bar('C5 . . E4 E5 D#5');
const M7 = bar('B4 . . E4 C5 B4');
const M8 = bar('A4 . . . E5 D#5');
const M8b = bar('A4 . . B4 C5 D5');
const REST = bar('. . . . . .');

/** [旋律, 低音根音, 和弦] 每小節 6 個十六分音符 */
const SONG: [string[], string, string[]][] = [
  [M1, 'E2', ['E3', 'B3']], [M2, 'A2', ['E3', 'A3']], [M3, 'E2', ['E3', 'G#3']], [M4, 'A2', ['E3', 'A3']],
  [M1, 'E2', ['E3', 'B3']], [M2, 'A2', ['E3', 'A3']], [M7, 'E2', ['E3', 'G#3']], [M8b, 'A2', ['E3', 'A3']],
  [bar('E5 . . G4 F5 E5'), 'C3', ['G3', 'C4']], [bar('D5 . . F4 E5 D5'), 'G2', ['G3', 'B3']],
  [bar('C5 . . E4 D5 C5'), 'A2', ['E3', 'A3']], [bar('B4 . . E4 E5 D#5'), 'E2', ['E3', 'G#3']],
  [M1, 'E2', ['E3', 'B3']], [M2, 'A2', ['E3', 'A3']], [M7, 'E2', ['E3', 'G#3']], [M8, 'A2', ['E3', 'A3']],
  // 間奏：只剩節奏與低音，讓耳朵休息
  [REST, 'A2', ['E3', 'C4']], [bar('. . . A5 . E5'), 'A2', ['E3', 'C4']], [REST, 'F2', ['F3', 'C4']], [bar('. . . A5 . F5'), 'F2', ['F3', 'C4']],
  [REST, 'C3', ['G3', 'E4']], [bar('. . . G5 . E5'), 'C3', ['G3', 'E4']], [REST, 'E2', ['G#3', 'D4']], [bar('. . . . E5 D#5'), 'E2', ['G#3', 'D4']],
];

const LEAD: { type: OscillatorType; cut: number; gain: number }[] = [
  { type: 'square', cut: 2400, gain: 0.075 },
  { type: 'square', cut: 3600, gain: 0.075 },
  { type: 'triangle', cut: 5000, gain: 0.15 },
  { type: 'sawtooth', cut: 1500, gain: 0.085 },
  { type: 'triangle', cut: 2600, gain: 0.16 },
];

const MUTE_KEY = 'stairdrop_muted';

export class StairDropAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private noise!: AudioBuffer;
  private timer: number | null = null;
  private step = 0;
  private nextAt = 0;
  private theme = 0;
  private tempo = 1;
  muted = false;
  /** 遊戲暫停中：只有 resume() 能解除，其他按鈕的 unlock() 不行 */
  private held = false;

  constructor() {
    try {
      this.muted = window.localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      // 忽略
    }
  }

  /** 需在使用者操作中呼叫；展示模式則盡量嘗試，瀏覽器不允許就保持安靜 */
  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext;
      if (!AC) return;
      const c = new AC();
      this.ctx = c;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.connect(c.destination);
      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      this.master.connect(comp);
      this.music = c.createGain();
      this.music.gain.value = 0.62;
      this.music.connect(this.master);
      this.sfx = c.createGain();
      this.sfx.connect(this.master);
      this.noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    this.apply();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    try {
      window.localStorage.setItem(MUTE_KEY, m ? '1' : '0');
    } catch {
      // 忽略
    }
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.015);
  }

  /** 目前輸出增益（自動測試用來確認靜音真的生效） */
  get level(): number {
    return this.ctx ? this.master.gain.value : 0;
  }

  private get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  private tone(f: number, dur: number, type: OscillatorType, gain: number, at = 0, to?: number, out: AudioNode = this.sfx, cut = 0): void {
    const c = this.ctx as AudioContext;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (cut) {
      const fl = c.createBiquadFilter();
      fl.type = 'lowpass';
      fl.frequency.value = cut;
      o.connect(fl).connect(g);
    } else o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  private hit(dur: number, gain: number, freq: number, q = 0.8, at = 0, type: BiquadFilterType = 'bandpass', out: AudioNode = this.sfx): void {
    const c = this.ctx as AudioContext;
    const t = c.currentTime + at;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 0.2);
    s.stop(t + dur + 0.02);
  }

  // ---------- 音效 ----------
  land(impact: number, kind: string): void {
    if (!this.ready) return;
    const v = Math.min(1, 0.35 + impact / 12);
    if (kind === 'conveyor' || kind === 'moving' || kind === 'flip') {
      this.tone(240, 0.1, 'square', 0.05 * v, 0, 120);
      this.hit(0.07, 0.22 * v, 1700, 2);
    } else if (kind === 'crumble') this.hit(0.13, 0.32 * v, 900, 1);
    else this.hit(0.08, 0.2 * v, 520, 0.8);
    this.tone(170, 0.11, 'sine', 0.3 * v, 0, 68);
    // 藍白拖「啪」
    this.hit(0.03, 0.18 * v, 2600, 1.2, 0.005);
  }

  bump(): void {
    if (!this.ready) return;
    this.hit(0.07, 0.24, 700, 1);
    this.tone(260, 0.1, 'triangle', 0.14, 0, 150);
  }

  bounce(): void {
    if (!this.ready) return;
    this.tone(190, 0.3, 'sine', 0.32, 0, 640);
    this.tone(380, 0.26, 'triangle', 0.12, 0.03, 1150);
  }

  crack(): void {
    if (this.ready) for (let i = 0; i < 3; i++) this.hit(0.04, 0.2, 1500 + i * 500, 3, i * 0.07);
  }

  break(): void {
    if (!this.ready) return;
    this.hit(0.3, 0.38, 650, 0.6);
    this.tone(140, 0.2, 'triangle', 0.18, 0, 55);
  }

  hurt(cause: string): void {
    if (!this.ready) return;
    if (cause === 'ceiling') {
      this.hit(0.3, 0.5, 380, 0.7);
      this.tone(120, 0.3, 'sawtooth', 0.18, 0, 48);
      for (let i = 0; i < 3; i++) this.hit(0.05, 0.22, 3200, 5, 0.04 + i * 0.05);
    } else this.hit(0.12, 0.32, 2600, 1.4);
    this.tone(720, 0.24, 'square', 0.09, 0.02, 250);
  }

  heal(): void {
    if (this.ready) [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.16, i * 0.055));
  }

  bottle(): void {
    if (!this.ready) return;
    this.tone(1320, 0.1, 'sine', 0.16);
    this.tone(1980, 0.16, 'sine', 0.13, 0.05);
  }

  graze(): void {
    if (!this.ready) return;
    this.hit(0.16, 0.2, 4200, 1.6);
    this.tone(1180, 0.13, 'triangle', 0.13, 0.02, 1760);
  }

  /** 連擊越高音越高（五聲音階，不會難聽） */
  streak(n: number): void {
    if (!this.ready) return;
    const scale = [0, 2, 4, 7, 9];
    const k = Math.min(14, n - 2);
    this.tone(523 * 2 ** ((scale[k % 5] + 12 * Math.floor(k / 5)) / 12), 0.13, 'triangle', 0.13);
  }

  dive(): void {
    if (!this.ready) return;
    this.tone(95, 0.32, 'sine', 0.42, 0, 42);
    [660, 880, 1320].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.13, 0.04 + i * 0.05));
  }

  themeUp(): void {
    if (this.ready) [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.26, 'triangle', 0.12, i * 0.08));
  }

  ui(): void {
    if (this.ready) this.tone(740, 0.08, 'triangle', 0.14, 0, 990);
  }

  tick(): void {
    if (this.ready) this.tone(880, 0.07, 'square', 0.06);
  }

  over(cause: string): void {
    if (!this.ready) return;
    [659, 622, 587, 554].forEach((f, i) => this.tone(f, i === 3 ? 0.6 : 0.17, 'triangle', 0.18, 0.12 + i * 0.16, i === 3 ? 415 : undefined));
    if (cause === 'pit') {
      this.hit(0.5, 0.45, 260, 0.6);
      for (let i = 0; i < 5; i++) this.hit(0.08, 0.28, 420 + (i % 2) * 260, 2, 0.1 + i * 0.1);
    }
  }

  record(): void {
    if (this.ready) [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.2, 'square', 0.07, 0.85 + i * 0.1));
  }

  // ---------- 配樂 ----------
  startMusic(): void {
    this.stopMusic();
    this.step = 0;
    this.nextAt = 0;
    this.timer = window.setInterval(() => this.schedule(), 40);
  }

  stopMusic(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  setMood(theme: number, tempo: number): void {
    this.theme = theme;
    this.tempo = tempo;
  }

  private schedule(): void {
    if (!this.ready) return;
    const now = (this.ctx as AudioContext).currentTime;
    if (this.nextAt < now) this.nextAt = now + 0.05;
    while (this.nextAt < now + 0.14) {
      this.playStep(this.nextAt - now);
      this.nextAt += 0.132 / this.tempo;
      this.step = (this.step + 1) % (SONG.length * 6);
    }
  }

  private playStep(at: number): void {
    const [mel, bass, chord] = SONG[Math.floor(this.step / 6)];
    const k = this.step % 6;
    const lead = LEAD[this.theme];
    const n = mel[k];
    if (n !== '.') {
      this.tone(hz(n) * 2, 0.24, lead.type, lead.gain, at, undefined, this.music, lead.cut);
      this.tone(hz(n) * 2.005, 0.2, 'sine', 0.05, at, undefined, this.music);
    }
    if (k === 0) {
      this.tone(hz(bass), 0.26, 'triangle', 0.26, at, undefined, this.music);
      this.tone(130, 0.12, 'sine', 0.34, at, 45, this.music);
    }
    if (k === 4) this.tone(hz(bass) * 1.5, 0.14, 'triangle', 0.16, at, undefined, this.music);
    if (k === 3) {
      this.hit(0.1, 0.15, 1900, 0.7, at, 'bandpass', this.music);
      for (const c of chord) this.tone(hz(c), 0.13, 'square', 0.028, at, undefined, this.music, 1600);
    }
    if (k % 2 === 0) this.hit(0.03, 0.07, 7500, 0.8, at, 'highpass', this.music);
  }

  suspend(): void {
    this.held = true;
    this.apply();
  }

  resume(): void {
    this.held = false;
    this.apply();
  }

  /** 狀態切換是非同步的，不先看目前狀態，讓最後一次要求生效 */
  private apply(): void {
    if (!this.ctx) return;
    void (this.held ? this.ctx.suspend() : this.ctx.resume()).catch(() => undefined);
  }
}
