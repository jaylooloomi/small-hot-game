import { CrowdKind } from './types';

/**
 * Pure Web Audio synthesizer for 《搶上捷運》:
 * - Iconic Taipei MRT door-closing chime ("逼—逼—逼—")
 * - Bouncy cartoon crowd bump pops (pitch varies by commuter mass!)
 * - Subtle pass-by chime, danger beep, and upbeat morning-rush chiptune BGM
 */
export class MrtSoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  public muted = false;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.22,
    delay = 0,
    endFreq?: number
  ): void {
    if (this.muted || !this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** Taipei MRT arrival / start chime ("叮咚— 列車即將關門！") */
  playMrtStartChime(): void {
    this.unlock();
    this.tone(659.25, 0.16, 'sine', 0.24, 0);
    this.tone(880.0, 0.24, 'sine', 0.26, 0.14);
    this.tone(1174.66, 0.34, 'triangle', 0.2, 0.3);
  }

  /** Iconic Taipei MRT door-closing beep ("逼—逼—逼— 碰！") */
  playDoorCloseGameOver(): void {
    this.unlock();
    this.tone(988, 0.11, 'square', 0.16, 0);
    this.tone(988, 0.11, 'square', 0.16, 0.17);
    this.tone(988, 0.13, 'square', 0.18, 0.34);
    // Heavy pneumatic sliding door slam!
    this.tone(180, 0.24, 'sawtooth', 0.28, 0.54, 52);
  }

  /** Bouncy cartoon shove SFX pitched by commuter mass */
  playBump(kind: CrowdKind): void {
    if (kind === 'luggage') {
      this.tone(155, 0.17, 'triangle', 0.36, 0, 68);
      this.tone(240, 0.09, 'square', 0.1, 0, 110);
    } else if (kind === 'backpacker') {
      this.tone(220, 0.14, 'triangle', 0.28, 0, 95);
    } else if (kind === 'phone_dasher') {
      this.tone(520, 0.12, 'sawtooth', 0.16, 0, 210);
    } else {
      this.tone(320, 0.11, 'sine', 0.24, 0, 145);
    }
  }

  playPassTick(): void {
    this.tone(740 + (this.bgmStep % 4) * 55, 0.045, 'sine', 0.055, 0);
  }

  /** Crisp cartoon whoosh when swinging a punch */
  playPunchSwing(): void {
    this.unlock();
    this.tone(420, 0.09, 'triangle', 0.16, 0, 140);
  }

  /** Juicy comic punch impact ("啪咻—咚！") with celebratory chime on multi-KO */
  playPunchHit(hitCount = 1): void {
    this.unlock();
    this.tone(190, 0.16, 'triangle', 0.42, 0, 56);
    this.tone(620, 0.075, 'sawtooth', 0.18, 0, 180);
    if (hitCount >= 2) {
      this.tone(880, 0.12, 'triangle', 0.22, 0.05, 1320);
    } else {
      this.tone(540, 0.08, 'sine', 0.16, 0.04, 780);
    }
  }

  playUiClick(): void {
    this.unlock();
    this.tone(560, 0.06, 'triangle', 0.16, 0, 740);
  }

  startBgm(): void {
    if (this.bgmTimer !== null || typeof window === 'undefined') return;
    const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 698.46];
    const bass = [130.81, 164.81, 146.83, 196.0];
    this.bgmStep = 0;
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || document.hidden) return;
      const note = melody[this.bgmStep % melody.length];
      this.tone(note, 0.13, 'triangle', 0.055, 0);
      if (this.bgmStep % 2 === 0) {
        this.tone(bass[(this.bgmStep >> 1) % bass.length], 0.22, 'sine', 0.075, 0);
      }
      this.bgmStep += 1;
    }, 215);
  }

  stopBgm(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  dispose(): void {
    this.stopBgm();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
