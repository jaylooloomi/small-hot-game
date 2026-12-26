const TRACKS = ['apartment', 'market', 'mall', 'garage', 'spring'];
type Loop = { source: AudioBufferSourceNode; gain: GainNode };

const MUTE_KEY = 'stairdrop_muted';

export class StairDropAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private noise!: AudioBuffer;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private score?: Loop;
  private street?: Loop;
  private revision = 0;
  private playing = false;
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
  startMusic(duel = false): void {
    this.stopMusic();
    this.playing = true;
    // 雙人開場採用試聽票選最高的追逐曲。
    this.setMood(0, duel);
  }

  stopMusic(): void {
    this.playing = false;
    this.revision++;
    this.fade(this.score, 0.12);
    this.fade(this.street, 0.12);
    this.score = this.street = undefined;
  }

  setMood(theme: number, duelOpening = false): void {
    if (!this.playing || !this.ctx) return;
    const revision = ++this.revision;
    void this.swap('score', duelOpening ? 'garage' : TRACKS[theme], revision);
    if (theme < 2) {
      if (!this.street) void this.swap('street', 'alley', revision);
    } else {
      this.fade(this.street, 0.8);
      this.street = undefined;
    }
  }

  private fade(loop: Loop | undefined, seconds: number): void {
    if (!loop || !this.ctx) return;
    const now = this.ctx.currentTime;
    const volume = loop.gain.gain;
    const current = volume.value;
    volume.cancelScheduledValues(now);
    volume.setValueAtTime(current, now);
    volume.linearRampToValueAtTime(0, now + seconds);
    loop.source.stop(now + seconds);
  }

  private async swap(layer: 'score' | 'street', name: string, revision: number): Promise<void> {
    const ctx = this.ctx!;
    let pending = this.buffers.get(name);
    if (!pending) {
      pending = fetch(`${import.meta.env.BASE_URL}stair-drop/audio/${name}.mp3`)
        .then(response => {
          if (!response.ok) throw new Error(String(response.status));
          return response.arrayBuffer();
        })
        .then(data => ctx.decodeAudioData(data));
      this.buffers.set(name, pending);
    }
    let buffer: AudioBuffer;
    try {
      buffer = await pending;
    } catch {
      // 網路失敗時保留音效與上一首，下一局再試。
      if (this.buffers.get(name) === pending) this.buffers.delete(name);
      return;
    }
    if (revision !== this.revision) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = ctx.createGain();
    source.connect(gain).connect(this.music);
    const seconds = this[layer] ? 0.8 : 0.16;
    const level = layer === 'street' ? 0.07 : name === 'apartment' ? 0.48 : 0.58;
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(level, ctx.currentTime + seconds);
    this.fade(this[layer], seconds);
    this[layer] = { source, gain };
    source.start();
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
