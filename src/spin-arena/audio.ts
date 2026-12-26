import { ItemId } from './items';
import { TopId } from './specs';

/** Synthesised effects: struck metal is a handful of inharmonic partials plus a noise tick. */
const VOICE: Record<TopId, { base: number; decay: number; wood: number }> = {
  ember: { base: 940, decay: 0.42, wood: 0 },
  wok: { base: 330, decay: 0.75, wood: 0 },
  lotus: { base: 1480, decay: 0.6, wood: 0 },
  heart: { base: 520, decay: 0.14, wood: 1 },
};
const PARTIALS = [1, 2.76, 5.4, 8.93];
const KEY = 'spin_arena_muted';

type Track = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export class SpinAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private noise!: AudioBuffer;
  private hums: { osc: OscillatorNode; osc2: OscillatorNode; gain: GainNode; pan: StereoPannerNode }[] = [];
  private built = false;
  private track: Track = 'A';
  private buffers = new Map<Track, Promise<AudioBuffer>>();
  private current?: { source: AudioBufferSourceNode; gain: GainNode };
  private revision = 0;
  private lastHit = 0;

  muted = false;

  constructor() {
    try { this.muted = localStorage.getItem(KEY) === '1'; } catch { /* storage blocked */ }
  }

  unlock(): void {
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return;
      this.ctx = new AudioContext();
      // Without a user gesture the context stays suspended; build the graph once it may play.
      this.ctx.onstatechange = () => { if (this.ctx?.state === 'running' && !this.built) this.build(); };
      if (this.ctx.state === 'running') this.build();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
  }

  private build(): void {
    if (!this.ctx) return;
    this.built = true;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.connect(this.ctx.destination);
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.6;
    this.master.connect(comp);
    this.music = this.ctx.createGain();
    this.music.gain.value = 0.32;
    this.music.connect(this.master);
    void this.playTrack(this.track);
    void this.load('F').then(buffer => this.loop(buffer, 0.18)).catch(() => undefined);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, len);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 2; i++) {
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner();
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 900;
      osc.type = 'sawtooth'; osc2.type = 'triangle';
      gain.gain.value = 0;
      osc.connect(lp); osc2.connect(lp); lp.connect(gain); gain.connect(pan); pan.connect(this.master);
      osc.start(); osc2.start();
      this.hums.push({ osc, osc2, gain, pan });
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* storage blocked */ }
    if (this.ctx && this.built) this.master.gain.setTargetAtTime(m ? 0 : 0.6, this.ctx.currentTime, 0.02);
  }

  suspend(on: boolean): void {
    if (!this.ctx) return;
    void (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => undefined);

  }

  private get live(): boolean {
    return !!this.ctx && this.built && !this.muted && this.ctx.state === 'running';
  }

  private tone(f: number, f2: number, dur: number, vol: number, type: OscillatorType = 'sine', at = 0, out: AudioNode = this.master): void {
    const c = this.ctx!;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private hiss(freq: number, q: number, dur: number, vol: number, at = 0, freq2 = freq, out: AudioNode = this.master): void {
    const c = this.ctx!;
    const t = c.currentTime + at;
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    s.buffer = this.noise;
    f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freq2 !== freq) f.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random() * 0.5, dur + 0.05);
  }

  hit(power: number, a: TopId, b: TopId): void {
    if (!this.live) return;
    const now = this.ctx!.currentTime;
    // Rapid grazes would smear into noise; let each strike be heard.
    if (now - this.lastHit < 0.045 && power < 6) return;
    this.lastHit = now;
    const v = Math.min(1, 0.12 + power / 15);
    for (const id of a === b ? [a] : [a, b]) {
      const m = VOICE[id];
      const f = m.base * (0.96 + Math.random() * 0.08);
      PARTIALS.forEach((p, i) => {
        if (m.wood && i > 1) return;
        this.tone(f * p, f * p * 0.995, (m.decay / (1 + i * 0.7)) * (0.5 + v), (v * 0.2) / (1 + i * 0.8), 'sine');
      });
      if (m.wood) this.tone(210, 120, 0.09, v * 0.4, 'triangle');
    }
    this.hiss(3800, 0.7, 0.05 + v * 0.05, v * 0.55);
    if (power > 6) this.tone(120, 42, 0.28, Math.min(0.8, power * 0.055), 'sine');
  }

  wall(power: number): void { if (this.live && power > 1.6) { this.hiss(1500, 1.2, 0.07, Math.min(0.4, power * 0.05)); this.tone(240, 150, 0.09, Math.min(0.25, power * 0.03), 'triangle'); } }
  drum(power: number): void { if (this.live) { this.tone(150, 62, 0.42, Math.min(0.85, 0.4 + power * 0.07)); this.hiss(700, 0.8, 0.06, 0.25); } }
  dash(): void { if (this.live) this.hiss(700, 1.1, 0.24, 0.42, 0, 2600); }
  ratchet(level: number): void { if (this.live) { this.hiss(2100 + level * 1400, 5, 0.028, 0.35); this.tone(300 + level * 340, 300 + level * 340, 0.03, 0.05, 'square'); } }
  rip(quality: number): void {
    if (!this.live) return;
    for (let i = 0; i < 9; i++) this.hiss(1500 + i * 260, 3, 0.03, 0.4, i * 0.016);
    this.hiss(500, 0.7, 0.4, 0.5, 0.1, 3000);
    if (quality === 1) [784, 1175, 1568].forEach((f, i) => this.tone(f, f, 0.35, 0.12, 'triangle', 0.1 + i * 0.05));
  }
  windup(): void { if (this.live) { this.tone(150, 620, 0.58, 0.2, 'sawtooth'); this.hiss(400, 1, 0.58, 0.25, 0, 3400); } }
  special(): void { if (this.live) { this.tone(90, 36, 0.6, 0.8); this.hiss(900, 0.5, 0.35, 0.5, 0, 200); } }
  broken(): void { if (this.live) { this.tone(900, 180, 0.3, 0.22, 'square'); this.hiss(5200, 0.8, 0.18, 0.5); } }
  ready(): void { if (this.live) [988, 1319].forEach((f, i) => this.tone(f, f, 0.22, 0.09, 'triangle', i * 0.07)); }
  tick(): void { if (this.live) this.tone(660, 660, 0.05, 0.12, 'triangle'); }
  gong(big: boolean): void {
    if (!this.live) return;
    [98, 147, 233, 311, 415, 587].forEach((f, i) => this.tone(f * 1.02, f, (big ? 2.6 : 1.3) / (1 + i * 0.25), 0.26 / (1 + i * 0.4)));
    this.hiss(2400, 0.4, big ? 0.9 : 0.4, 0.16);
  }
  itemDrop(): void { if (this.live) { this.tone(1320, 1760, 0.12, 0.08, 'triangle'); this.tone(1760, 1760, 0.18, 0.06, 'triangle', 0.09); } }
  item(id: ItemId): void {
    if (!this.live) return;
    [660, 880, 1175].forEach((f, i) => this.tone(f, f, 0.14, 0.12, 'triangle', i * 0.05));
    switch (id) {
      case 'spark': for (let i = 0; i < 7; i++) this.tone(1800 + Math.random() * 2600, 1500, 0.16, 0.08, 'triangle', i * 0.04); this.hiss(4200, 0.8, 0.4, 0.35); break;
      case 'fire':
        this.hiss(300, 0.5, 0.7, 0.8, 0, 1400);
        for (let i = 0; i < 4; i++) this.hiss(520, 0.6, 0.95, 0.28, 0.3 + i * 0.7);
        for (let i = 0; i < 22; i++) this.hiss(1800 + Math.random() * 2600, 4, 0.03, 0.3, 0.2 + Math.random() * 2.7);
        break;
      case 'tea': for (let i = 0; i < 5; i++) this.tone(240 + i * 50, 420 + i * 60, 0.08, 0.2, 'sine', 0.1 + i * 0.08); break;
      case 'bun': this.tone(90, 230, 0.5, 0.5, 'triangle', 0.05); break;
      case 'ice': for (let i = 0; i < 8; i++) this.tone(2400 + Math.random() * 1800, 2300, 0.3, 0.05, 'sine', i * 0.05); this.hiss(6000, 1, 0.6, 0.25, 0, 2500); break;
      case 'charm': [523, 784, 1047].forEach((f, i) => this.tone(f, f, 0.9, 0.1, 'sine', 0.1 + i * 0.08)); break;
      case 'bang': this.hiss(5200, 1.5, 0.95, 0.22, 0.1, 7000); this.hiss(5200, 1.5, 0.5, 0.25, 0.95, 7600); break;
      case 'swap': this.tone(300, 1500, 0.28, 0.2, 'triangle'); this.tone(1500, 300, 0.28, 0.16, 'triangle', 0.1); break;
    }
  }
  charm(): void { if (this.live) [1047, 1568, 2093].forEach((f, i) => this.tone(f, f, 0.7, 0.12, 'sine', i * 0.03)); }
  bang(): void {
    if (!this.live) return;
    for (let i = 0; i < 9; i++) { const at = i * 0.045 + Math.random() * 0.03; this.hiss(1600 + Math.random() * 1500, 0.6, 0.07, 0.7, at); this.tone(220, 70, 0.08, 0.3, 'triangle', at); }
    this.tone(120, 34, 0.5, 0.8);
  }
  shatter(): void { if (this.live) { for (let i = 0; i < 12; i++) this.tone(1200 + Math.random() * 3200, 900 + Math.random() * 900, 0.12 + Math.random() * 0.2, 0.09, 'triangle', Math.random() * 0.25); this.hiss(2600, 0.4, 0.5, 0.8); this.tone(110, 34, 0.5, 0.9); } }
  win(): void { if (this.live) [523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone(f, f, 0.42, 0.13, 'triangle', i * 0.09); this.tone(f / 2, f / 2, 0.3, 0.08, 'square', i * 0.09); }); }
  lose(): void { if (this.live) [392, 349, 294, 220].forEach((f, i) => this.tone(f, f * 0.98, 0.45, 0.13, 'triangle', i * 0.16)); }

  /** Spin is audible: pitch follows speed, and a dying top throbs with its wobble. */
  hum(i: number, spin: number, lean: number, pan: number, on: boolean): void {
    if (!this.ctx || !this.built) return;
    const h = this.hums[i];
    const t = this.ctx.currentTime;
    const throb = 1 + Math.sin(t * (6 + 10 * (1 - spin))) * Math.min(0.7, lean * 1.4);
    const f = (i ? 62 : 55) + spin * 128;
    h.osc.frequency.setTargetAtTime(f, t, 0.05);
    h.osc2.frequency.setTargetAtTime(f * 2.01, t, 0.05);
    h.gain.gain.setTargetAtTime(on ? (0.012 + 0.03 * spin) * throb : 0, t, 0.05);
    h.pan.pan.setTargetAtTime(Math.max(-0.7, Math.min(0.7, pan)), t, 0.1);
  }

  private load(track: Track): Promise<AudioBuffer> {
    const cached = this.buffers.get(track);
    if (cached) return cached;
    const pending = fetch(`${import.meta.env.BASE_URL}spin-audio/${track}.mp3`)
      .then(response => {
        if (!response.ok) throw new Error('Audio unavailable');
        return response.arrayBuffer();
      })
      .then(bytes => this.ctx!.decodeAudioData(bytes))
      .catch(error => {
        this.buffers.delete(track);
        throw error;
      });
    this.buffers.set(track, pending);
    return pending;
  }

  private loop(buffer: AudioBuffer, level: number) {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = 0;
    source.connect(gain).connect(this.music);
    gain.gain.setTargetAtTime(level, ctx.currentTime, 0.09);
    source.start();
    return { source, gain };
  }

  setMusic(track: Exclude<Track, 'F'>): void {
    if (this.track === track) return;
    this.track = track;
    if (this.built) void this.playTrack(track);
  }

  private async playTrack(track: Track): Promise<void> {
    const request = ++this.revision;
    // Keep the previous loop audible during loading. Ignore late scene changes.
    const buffer = await this.load(track).catch(() => null);
    if (!buffer || request !== this.revision) return;
    const now = this.ctx!.currentTime;
    if (this.current) {
      this.current.gain.gain.setTargetAtTime(0, now, 0.08);
      this.current.source.stop(now + 0.5);
    }
    this.current = this.loop(buffer, 1);
  }
}
