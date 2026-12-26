let ctx: AudioContext | undefined, motor: OscillatorNode, level: GainNode;
export function enable() {
  if (!window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    motor = ctx.createOscillator();
    motor.type = 'triangle';
    level = ctx.createGain();
    level.gain.value = 0;
    motor.connect(level).connect(ctx.destination);
    motor.start();
  }
  void ctx.resume();
}
export function hum(on: boolean, load: number) {
  if (!ctx) return;
  motor.frequency.setTargetAtTime(66 + load * 42, ctx.currentTime, 0.06);
  level.gain.setTargetAtTime(
    on ? 0.043 + load * 0.063 : 0,
    ctx.currentTime,
    0.04,
  );
}
export function impact(hz: number, duration: number, volume: number) {
  if (!ctx) return;
  const src = ctx.createBufferSource(),
    buf = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * duration),
      ctx.sampleRate,
    );
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++)
    data[i] = (Math.random() - 0.5) * Math.exp((-5 * i) / data.length);
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.frequency.value = hz;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
}
