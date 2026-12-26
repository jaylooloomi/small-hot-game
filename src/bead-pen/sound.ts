// Short impacts with two inharmonic resonances and a plastic body transient.
export class BeadSound {
  private context = new AudioContext();
  private output = this.context.createDynamicsCompressor();
  private samples = [this.impact(false), this.impact(true)];
  private last = -1;
  constructor() {
    this.output.threshold.value = -16;
    this.output.connect(this.context.destination);
  }
  resume() {
    void this.context.resume();
  }
  private impact(up: boolean) {
    const rate = this.context.sampleRate;
    const buffer = this.context.createBuffer(1, Math.ceil(rate * 0.085), rate);
    const data = buffer.getChannelData(0);
    const tau = Math.PI * 2;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const body = Math.sin(tau * (up ? 510 : 345) * t) * Math.exp(-t * 165);
      const ping =
        Math.sin(tau * (up ? 3280 : 1780) * t) * Math.exp(-t * (up ? 82 : 140));
      const ring = Math.sin(tau * (up ? 5180 : 2810) * t) * Math.exp(-t * 185);
      const hit = (Math.random() * 2 - 1) * Math.exp(-t * 740);
      data[i] = 0.12 * body + 0.067 * ping + 0.05 * ring + 0.18 * hit;
    }
    return buffer;
  }
  click(up: boolean, x: number) {
    const t = this.context.currentTime;
    if (t - this.last < 0.009) return;
    this.last = t;
    const src = this.context.createBufferSource();
    src.buffer = this.samples[Number(up)];
    src.playbackRate.value = 0.95 + Math.random() * 0.1;
    const pan = this.context.createStereoPanner();
    pan.pan.value = x / 32;
    src.connect(pan).connect(this.output);
    src.start();
  }
}
