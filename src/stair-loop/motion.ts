const clamp = (t: number) => Math.min(1, Math.max(0, t));
export function smooth(t: number) {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
}
// Keep both endpoints fixed. Even opposite offsets leave at least 1.12
// steps of phase separation in a full queue.
export function travelTime(
  phase: number,
  seed: number,
  variation: number,
  id: number,
  count: number,
) {
  const envelope = variation * Math.sin((Math.PI * phase) / 10);
  if (phase >= 10) return phase + 0.14 * envelope * Math.sin(seed);
  const room = Math.min(0.42, (20 / count - 1.12) / 2);
  const rhythm = (id % 2 ? -0.55 : 0.55) + 0.45 * Math.sin(seed + phase * 0.65);
  return phase + room * envelope * rhythm;
}

export function climb(t: number, seed: number, variation: number) {
  const step = Math.floor(t);
  const f = t - step;
  // Hold the feet through compression. Let the toes clear the riser
  // before the body crosses the front edge.
  const planted = 0.24;
  const flight = clamp((f - planted) / (1 - planted));
  const swing = 4 * flight * (1 - flight);
  const side = step % 2 === 0 ? 1 : -1;
  const squash = f < planted ? Math.sin((Math.PI * f) / planted) ** 2 : 0;
  // A delayed rebound at the hat, followed by a smaller counter-swing.
  const flutter = Math.sin(4 * Math.PI * f) * (1 - f) ** 2;
  return {
    x: -4 + 0.8 * (step + smooth((flight - 0.16) / 0.84)),
    y:
      0.32 * (step + flight) +
      swing * (0.39 + 0.055 * variation * Math.sin(seed + step)),
    z: -1.5 + 0.062 * side * swing * variation * Math.cos(seed + step),
    swing,
    side,
    squash,
    flight,
    flutter,
  };
}
export const tricks = ["旋風轉", "海豚跳", "飛行秀"] as const;
export type Trick = 0 | 1 | 2;
export function stunt(t: number, trick: Trick, intensity: number) {
  const f = clamp((t - 12) / 3.6);
  const arc = Math.sin(Math.PI * f) ** 2 * intensity;
  const spin = trick === 0 && intensity > 0 ? 2 * Math.PI * smooth(f) : 0;
  return {
    lift: arc * [0.77, 1.03, 0.49][trick],
    yaw: spin,
    pitch: trick === 1 ? -arc * Math.sin(f * Math.PI * 2) * 1.1 : 0,
    roll: trick === 2 ? arc * 0.65 * Math.sin(f * 4 * Math.PI) : 0,
    flap: trick === 2 ? arc * 0.48 * Math.sin(f * 8 * Math.PI) : 0,
  };
}
export function chooseTrick(id: number, seed: number): Trick {
  return (seed < 0.8 ? (id + 1) % 3 : id % 3) as Trick;
}
