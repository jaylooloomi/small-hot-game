export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.volume = 0.7;
    this.ambientStarted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      const len = this.ctx.sampleRate * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.04);
  }

  setVolume(v) {
    this.volume = v;
    if (this.master && !this.muted) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04);
  }

  startAmbient() {
    if (!this.ctx || this.ambientStarted) return;
    this.ambientStarted = true;
    const t = this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.085, t + 2.2);
    g.connect(this.master);
    this.ambientGain = g;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 2.2;
    filter.connect(g);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    for (const [freq, detune, type] of [[55, 0, 'sawtooth'], [82.41, 6, 'triangle'], [110, -8, 'sine']]) {
      const o = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = detune;
      og.gain.value = type === 'sawtooth' ? 0.22 : 0.35;
      o.connect(og);
      og.connect(filter);
      o.start();
    }
  }

  env(node, t, attack, decay, peak) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(peak, t + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  out(pan) {
    if (!pan || !this.ctx.createStereoPanner) return this.master;
    const p = this.ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.master);
    return p;
  }

  tone(freq, t, dur, type, gain, endFreq, pan = 0) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    this.env(g, t, Math.min(0.012, dur * 0.15), dur, gain);
    o.connect(g);
    g.connect(this.out(pan));
    o.start(t);
    o.stop(t + dur + 0.03);
    return o;
  }

  noise(t, dur, gain, filterFreq, filterType = 'bandpass', sweepTo, pan = 0) {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(filterFreq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t + dur);
    f.Q.value = 1.6;
    const g = this.ctx.createGain();
    this.env(g, t, 0.006, dur, gain);
    src.connect(f);
    f.connect(g);
    g.connect(this.out(pan));
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  playEat(combo, type, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const step = Math.min(combo - 1, 12);
    const base = (pan > 0 ? 350 : 420) * Math.pow(2, step / 12);
    this.tone(base, t, 0.22, 'sine', 0.18, base * 1.5, pan);
    this.tone(base * 2, t + 0.015, 0.18, 'triangle', 0.09, base * 2.6, pan);
    this.tone(base * 0.5, t, 0.16, 'sine', 0.14, base * 0.38, pan);
    this.noise(t, 0.09, 0.05, 2600, 'highpass', 6200, pan);
    if (type === 'surge' || type === 'prism') {
      this.tone(base * 1.25, t + 0.06, 0.3, 'sine', 0.12, base * 1.9, pan);
      this.tone(base * 1.5, t + 0.12, 0.35, 'triangle', 0.1, base * 2.3, pan);
    }
  }

  playTurn() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(180, t, 0.055, 'triangle', 0.05, 240);
    this.noise(t, 0.035, 0.022, 1400, 'bandpass');
  }

  playBoostStart() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.34, 0.13, 350, 'bandpass', 2200);
    this.tone(110, t, 0.3, 'sawtooth', 0.06, 260);
  }

  playBoostEnd() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.2, 0.045, 1800, 'bandpass', 400);
  }

  playSpawn() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(880, t, 0.18, 'sine', 0.045, 1320);
  }

  playHazard() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(140, t, 0.35, 'sawtooth', 0.07, 95);
    this.noise(t, 0.25, 0.05, 600, 'lowpass');
  }

  playDeath() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(160, t, 0.7, 'sawtooth', 0.24, 32);
    this.tone(90, t, 0.9, 'sine', 0.3, 28);
    this.noise(t, 0.65, 0.22, 1800, 'lowpass', 160);
    this.tone(520, t + 0.05, 0.35, 'triangle', 0.08, 120);
  }

  playUI() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(640, t, 0.07, 'sine', 0.06, 920);
  }

  /** Metallic unsheathe ring when activating Energy Blade */
  playBladeActivate(pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(740, t, 0.36, 'triangle', 0.16, 1680, pan);
    this.tone(1480, t + 0.03, 0.42, 'sine', 0.12, 2240, pan);
    this.noise(t, 0.24, 0.11, 2800, 'highpass', 7200, pan);
  }

  /** Crisp high-impact cleave when severing rival's tail or head */
  playBladeSlash(pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.18, 0.24, 4200, 'bandpass', 900, pan);
    this.tone(980, t, 0.18, 'sawtooth', 0.18, 220, pan);
    this.tone(1760, t + 0.02, 0.32, 'sine', 0.13, 1320, pan);
    this.tone(120, t, 0.26, 'sine', 0.22, 48, pan);
  }

  /** Twin blade clang when both snakes clash head-on with active blades */
  playBladeClash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(1180, t, 0.48, 'triangle', 0.18, 860, 0);
    this.tone(1790, t + 0.01, 0.45, 'sine', 0.14, 1520, 0);
    this.noise(t, 0.22, 0.18, 3600, 'highpass', 1800, 0);
  }

  /** Dramatic swirling synth whoosh when the whole table rotates 90°/180°/270° */
  playTableSpin(deg = 90) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dur = deg === 180 ? 0.92 : 0.72;
    this.noise(t, dur, 0.14, 420, 'bandpass', 2400);
    this.tone(240, t, dur * 0.75, 'triangle', 0.13, 680);
    this.tone(480, t + 0.08, dur * 0.7, 'sine', 0.1, 960);
  }

  /** Crisp double-chime signaling the 0.5s reaction window after spin completes */
  playSpinReady() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(880, t, 0.14, 'sine', 0.11, 1180);
    this.tone(1320, t + 0.08, 0.18, 'triangle', 0.09, 1560);
  }
}
