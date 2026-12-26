// A filtered noise bed for the scrape of the ruler. Audio starts only on opt-in.
export class SandSound {
  private context?: AudioContext;
  private volume?: GainNode;
  private filter?: BiquadFilterNode;
  enabled = false;
  async toggle() {
    if (!this.context) {
      const context = (this.context = new AudioContext());
      const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = (Math.random() * 2 - 1) * (Math.random() < 0.01 ? 1 : 0.24);
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      this.filter = context.createBiquadFilter();
      this.filter.type = 'bandpass';
      this.filter.Q.value = 0.7;
      this.volume = context.createGain();
      this.volume.gain.value = 0;
      source.connect(this.filter).connect(this.volume).connect(context.destination);
      source.start();
    }
    this.enabled = !this.enabled;
    if (this.enabled) await this.context.resume();
    else await this.context.suspend();
    return this.enabled;
  }
  scrape(amount: number) {
    if (!this.enabled || !this.context || !this.volume || !this.filter) return;
    const now = this.context.currentTime;
    const gain = this.volume.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0.34 * Math.min(amount, 1), now, 0.012);
    gain.setTargetAtTime(0, now + 0.045, 0.038);
    this.filter.frequency.setTargetAtTime(1200 + Math.random() * 800 + amount * 550, now, 0.025);
  }
}
