// All effects are synthesized locally. No samples or background track.
export class Foley {
  private context?: AudioContext;
  private noise?: AudioBuffer;
  private nextRub = 0;
  private nextPop = 0;

  async toggle() {
    if (!this.context) {
      const ctx = (this.context = new AudioContext());
      this.noise = ctx.createBuffer(
        1,
        Math.ceil(ctx.sampleRate * 0.25),
        ctx.sampleRate,
      );
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    } else if (this.context.state === 'running') {
      await this.context.close();
      this.context = undefined;
      this.noise = undefined;
      this.nextRub = this.nextPop = 0;
      return false;
    }
    await this.context.resume();
    this.tap(false);
    return true;
  }

  rub(distance: number, brush: boolean) {
    const ctx = this.context;
    if (
      !ctx ||
      ctx.state !== 'running' ||
      distance < 0.2 ||
      ctx.currentTime < this.nextRub
    )
      return;
    const now = ctx.currentTime;
    this.nextRub = now + 0.045;
    const src = ctx.createBufferSource();
    src.buffer = this.noise!;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (brush ? 740 : 1840) + Math.random() * 260;
    filter.Q.value = 0.85;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(
      0.035 + Math.min(0.06, distance / 550),
      now + 0.024,
    );
    gain.gain.linearRampToValueAtTime(0, now + 0.115);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now, Math.random() * 0.1, 0.12);
  }

  tap(bubble: boolean) {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || ctx.currentTime < this.nextPop)
      return;
    const now = ctx.currentTime;
    this.nextPop = now + 0.055;
    const src = ctx.createOscillator();
    const pitch = (bubble ? 390 : 235) + Math.random() * 80;
    src.frequency.setValueAtTime(pitch, now);
    src.frequency.exponentialRampToValueAtTime(
      pitch * (bubble ? 2.2 : 0.43),
      now + 0.045,
    );
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(bubble ? 0.045 : 0.09, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    src.connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.085);
  }
}
