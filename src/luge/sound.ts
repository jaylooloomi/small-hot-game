import type { Snapshot } from "./race";
const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));
type Channel = {
  filter: BiquadFilterNode;
  gain: GainNode;
  pan: StereoPannerNode;
  source: AudioBufferSourceNode;
};
export function proximity(
  listener: Snapshot,
  other: Snapshot,
  lateral: number,
) {
  const distance = Math.hypot(other.s - listener.s, lateral);
  const near = clamp(1 - distance / 14);
  return {
    pan: clamp(lateral / 4, -1, 1),
    gain: near * near * 0.22,
    frequency:
      380 + other.v * 27 + clamp((listener.s - other.s) / 5, -1, 1) * 180,
  };
}

// All voices share a single noise buffer. Independent playback rates keep them decorrelated.
export class RoadSound {
  private output: GainNode;
  private noise: AudioBuffer;
  private air: Channel;
  private road: Channel;
  private scrub: Channel;
  private rivals: Channel[];
  private lastBump = -1;
  constructor(private ctx: BaseAudioContext) {
    this.output = ctx.createGain();
    this.output.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -13;
    limiter.ratio.value = 6;
    this.output.connect(limiter).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.air = this.channel("lowpass", 0.8, 0.75);
    this.road = this.channel("bandpass", 1.8, 1);
    this.scrub = this.channel("bandpass", 4, 1.2);
    this.rivals = [
      this.channel("bandpass", 1.1, 0.87),
      this.channel("bandpass", 1.1, 1.13),
    ];
  }
  private channel(type: BiquadFilterType, q: number, rate: number): Channel {
    const source = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      gain = this.ctx.createGain(),
      pan = this.ctx.createStereoPanner();
    source.buffer = this.noise;
    source.loop = true;
    source.playbackRate.value = rate;
    filter.type = type;
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(pan).connect(this.output);
    source.start();
    return { source, filter, gain, pan };
  }
  private mix(channel: Channel, hz: number, level: number, pan = 0) {
    const now = this.ctx.currentTime;
    channel.filter.frequency.setTargetAtTime(hz, now, 0.045);
    channel.gain.gain.setTargetAtTime(level, now, 0.035);
    channel.pan.pan.setTargetAtTime(pan, now, 0.06);
  }
  silence() {
    this.output.gain.setTargetAtTime(0, this.ctx.currentTime, 0.018);
  }
  update(
    states: Snapshot[],
    id: number,
    offset: number,
    curve: number,
    braking: boolean,
    muted: boolean,
  ) {
    const now = this.ctx.currentTime;
    this.output.gain.setTargetAtTime(muted ? 0 : 0.65, now, 0.018);
    if (muted) return;
    const car = states[id],
      speed = clamp(car.v / 33);
    const load = clamp(
      Math.abs(curve * car.v ** 2) / 12 + Math.abs(car.steering) * 0.45,
    );
    this.mix(
      this.air,
      165 + speed ** 2 * 1850,
      0.09 + speed * 0.21,
      car.steering * 0.13,
    );
    this.mix(this.road, 56 + speed * 162, 0.15 + speed * 0.45);
    this.road.source.playbackRate.setTargetAtTime(
      0.4 + speed * 1.25,
      now,
      0.04,
    );
    this.mix(
      this.scrub,
      880 + speed * 1250,
      (braking ? 0.23 : 0.1 * load ** 2) * speed,
      car.steering * 0.5,
    );
    let channel = 0;
    for (const other of states) {
      if (other === car) continue;
      const dx =
        other.x - car.x + (Math.sign(other.x) - Math.sign(car.x)) * offset;
      const mix = proximity(car, other, dx);
      this.mix(this.rivals[channel++], mix.frequency, mix.gain, mix.pan);
    }
  }
  effect(delta: number) {
    const now = this.ctx.currentTime;
    if (delta < 0 && now - this.lastBump < 0.14) return;
    if (delta < 0) this.lastBump = now;
    const source = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      gain = this.ctx.createGain();
    source.buffer = this.noise;
    const up = delta > 0,
      duration = up ? 0.54 : 0.23;
    filter.type = up ? "bandpass" : "lowpass";
    filter.Q.value = up ? 1.5 : 3;
    filter.frequency.setValueAtTime(up ? 240 : 1800, now);
    filter.frequency.exponentialRampToValueAtTime(
      up ? 2700 : 70,
      now + duration,
    );
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(
      up ? 0.18 + 0.026 * delta : 0.52,
      now + (up ? 0.1 : 0.006),
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(this.output);
    source.start(now);
    source.stop(now + duration);
  }
}
