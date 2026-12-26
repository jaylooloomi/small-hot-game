import { SoundKind } from '../skins/types';

/**
 * Zero-dependency Web Audio procedural sound engine shared across skins.
 * Provides distinct tell cues (so players can react by sound alone) and material-specific impacts.
 */
export class GameSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastTickTime = 0;
  private lastPetTickTime = 0;

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private ready(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  playActionTick(progress: number, isCrunch = false): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const minInterval = progress > 0.72 ? 0.085 : 0.135;
    if (now - this.lastTickTime < minInterval) return;
    this.lastTickTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isCrunch ? 'sawtooth' : progress > 0.72 ? 'triangle' : 'sine';
    const baseFreq = isCrunch ? 360 + Math.random() * 220 : 190 + progress * 240;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.045);

    gain.gain.setValueAtTime(isCrunch ? 0.045 : 0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playImpact(kind: SoundKind): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.2);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = kind === 'glass' || kind === 'crunch' ? 'highpass' : 'bandpass';
    filter.frequency.value =
      kind === 'glass'
        ? 2400
        : kind === 'crunch'
          ? 1800
          : kind === 'ceramic'
            ? 1400
            : kind === 'electronics'
              ? 950
              : 1100;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(kind === 'crunch' ? 0.18 : 0.24, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    const freqs =
      kind === 'gold'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : kind === 'glass'
          ? [1680, 2140, 2790, 3200]
          : kind === 'keyboard'
            ? [420, 680, 520, 890, 610]
            : kind === 'electronics'
              ? [310, 190, 860, 120]
              : kind === 'crunch'
                ? [520, 740]
                : [640, 910, 1280];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = kind === 'electronics' ? 'sawtooth' : kind === 'gold' ? 'triangle' : 'sine';
      const start = now + idx * 0.022;
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.exponentialRampToValueAtTime(f * (kind === 'gold' ? 1.02 : 0.72), start + 0.16);
      g.gain.setValueAtTime(kind === 'gold' ? 0.12 : 0.08, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + (kind === 'gold' ? 0.34 : 0.16));
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + (kind === 'gold' ? 0.36 : 0.18));
    });
  }

  /** Distinct audible cue per tell variant so players can play eyes-closed too. */
  playTell(tellVariant: string, phase: 1 | 2 | 3, isDoubleCheck: boolean): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (isDoubleCheck || tellVariant === 'double_check') {
      // Sharp urgent "Huh?!" double chirp
      [0, 0.07].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(i === 0 ? 740 : 980, now + offset);
        g.gain.setValueAtTime(0.16, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.1);
      });
      return;
    }

    if (tellVariant === 'phone_ring') {
      [0, 0.09, 0.18].forEach((offset) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1180, now + offset);
        g.gain.setValueAtTime(0.11, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.08);
      });
      return;
    }

    if (tellVariant === 'phone_down') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    const base = phase === 3 ? 660 : phase === 2 ? 580 : 520;
    [0, 0.11].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(base * (i === 0 ? 1 : 1.24), now + offset);
      g.gain.setValueAtTime(0.14, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    });
  }

  playFakeout(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.18);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playLook(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playInnocent(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.08);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playCloseCall(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  playCaught(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [330, 261.6, 185].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 0.86, t + 0.18);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });

    const meow = ctx.createOscillator();
    const mg = ctx.createGain();
    meow.type = 'triangle';
    meow.frequency.setValueAtTime(620, now + 0.04);
    meow.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    meow.frequency.exponentialRampToValueAtTime(510, now + 0.3);
    mg.gain.setValueAtTime(0.12, now + 0.04);
    mg.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    meow.connect(mg);
    mg.connect(ctx.destination);
    meow.start(now + 0.04);
    meow.stop(now + 0.34);
  }

  playPetRubTick(intensity: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const interval = Math.max(0.065, 0.145 / Math.max(0.8, intensity));
    if (now - this.lastPetTickTime < interval) return;
    this.lastPetTickTime = now;

    // Soft rapid "shhh-shhh" fur ruffling brush noise
    const dur = 0.055;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.sin((i / bufSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1250 + Math.min(800, intensity * 320) + (Math.random() - 0.5) * 240;
    filter.Q.value = 1.6;

    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.14, 0.065 * intensity), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    noise.start(now);

    // Subtle reluctant rumbling purr undertone
    const purr = ctx.createOscillator();
    const pg = ctx.createGain();
    purr.type = 'triangle';
    purr.frequency.setValueAtTime(115 + intensity * 24, now);
    pg.gain.setValueAtTime(0.028, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    purr.connect(pg);
    pg.connect(ctx.destination);
    purr.start(now);
    purr.stop(now + 0.055);
  }

  playStruggleMeow(struggleCount: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Escalating comical annoyed protest "mrrrow~!"
    const pitchBoost = Math.min(220, struggleCount * 24);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(560 + pitchBoost, now);
    osc.frequency.exponentialRampToValueAtTime(790 + pitchBoost * 1.15, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(430 + pitchBoost * 0.7, now + 0.21);

    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playVictory(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }
}
