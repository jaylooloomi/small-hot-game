import { MathUtils } from "three";
const { PI, sin, cos } = Math;
const smoothStep = MathUtils.smoothstep;
export const N = 192,
  M = 42;

// Each recipe only changes at the start of a piece or a scoring event.
// Cache the two endpoints so scrubbing a fold does not rebuild its trig terms.
export function createPattern() {
  return {
    flat: new Float32Array((N + 1) * (M + 1) * 3),
    foldNoise: new Float32Array((N + 1) * (M + 1)),
    closed: new Float32Array((N + 1) * (M + 1) * 3),
  };
}

export function shape(pattern, s) {
  const { flat, closed } = pattern;
  pattern.rolled = s.rolled;
  pattern.crescent = !s.rolled && !s.round;
  for (let j = 0; j <= M; j++)
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * PI * 2,
        r = j / M,
        u = r * cos(a),
        v = r * sin(a);
      const pleat = sin(s.count * a + s.seed + 2 * r);
      let x, y, z;
      if (s.rolled) {
        const wobble =
          0.013 * sin(3 * a + s.seed) * sin(PI * r) +
          0.009 * cos(5 * a + 4 * r) * sin(PI * r);
        const radius = 0.79 * sin(PI * r) * (1 + wobble);
        x = radius * cos(a + 0.32 * r);
        z = radius * sin(a + 0.32 * r);
        y = 0.78 * (1 - cos(PI * r)) + 0.004 * sin(PI * r) ** 2 * pleat * r;
      } else if (s.round) {
        const radius =
          0.91 *
          sin(PI * r * 0.992) *
          (1 + 0.11 * pleat * r ** 1.55 + 0.025 * sin(3 * a + s.seed) * r);
        x = radius * cos(a + 0.47 * r);
        z = radius * sin(a + 0.47 * r);
        y =
          0.56 * (1 - cos(PI * r)) +
          0.11 * r ** 5 * pleat +
          0.13 * r ** 9 -
          0.16 * r ** 19;
      } else {
        // Pleats lean inward from both ends. Only the front wall gathers,
        // leaving a continuous curved back and a narrow pinched flange.
        const front = Math.max(0, sin(a));
        const phase =
          Math.abs(u) * (s.count * 1.62 + 3.2) +
          s.seed +
          5.6 * (1 - r) +
          0.26 * sin(9 * u + s.seed);
        const tuck = (0.5 + 0.5 * cos(phase)) ** 2;
        const flange = smoothStep(r, 0.8, 0.96);
        const wall = 1 - smoothStep(r, 0.64, 0.967);
        const soft = 1 - u * u;
        x =
          u * 1.37 +
          0.042 * sin(s.seed) * r * r -
          0.084 * u * tuck * front * wall;
        y =
          1.16 * r ** 2.6 * (1 - 0.69 * u * u) +
          0.022 * sin(11 * u + s.seed) * flange +
          0.015 * tuck * r ** 4;
        z =
          0.53 * u * u -
          0.185 +
          v * (0.99 * wall + 0.046 * (1 - r ** 10)) +
          0.31 * front * (0.24 - tuck) * r ** 3 * (1 - r ** 12) +
          0.068 * tuck * r ** 5 * soft +
          0.017 * sin(5 * a + s.seed) * r * (1 - r);
      }

      const idx = 3 * (j * (N + 1) + i);
      if (s.rolled) pattern.foldNoise[idx / 3] = v * sin(s.count * a + s.seed);
      flat[idx] = 1.58 * u;
      flat[idx + 1] = 0.03;
      flat[idx + 2] = 1.58 * v;
      closed[idx] = x;
      closed[idx + 1] = 0.03 + Math.max(0, y - 0.055) * (s.height ?? 1) - 0.028;
      closed[idx + 2] = z * (s.fullness ?? 1);
    }
}

// Pause at each pleat while pressing, travel between presses.
export function seamPose(f) {
  const travel = smoothStep(f, 0.47, 0.97);
  const phase = travel * 4 * PI * 2;
  return {
    u: 0.2 + 0.62 * (travel - (0.73 * sin(phase)) / (8 * PI)),
    press: 0.5 + 0.5 * cos(phase),
    weight: smoothStep(f, 0.18, 0.49),
  };
}

export function deform(pattern, output, f) {
  const { flat, closed } = pattern;
  const seam = pattern.crescent ? seamPose(f) : null;
  const seal = seam ? smoothStep(f, 0.24, 0.52) * (1 - f) : 0;
  const gather = pattern.rolled ? 0.085 * sin(PI * f) : 0;
  const pressure = sin(f * PI) * (0.5 + 0.5 * sin(f * 31));
  for (let i = 0; i < flat.length; i += 3) {
    let fold = f;
    if (seal && i >= 3 * (N + 1) * Math.ceil(0.65 * M)) {
      const radius = Math.floor(i / (3 * (N + 1))) / M;
      const u = Math.abs(flat[i]) / (1.58 * radius);
      const behind = 1 - smoothStep(u, seam.u - 0.03, seam.u + 0.27);
      fold += seal * behind * smoothStep(radius, 0.65, 0.995);
    }
    const blend = 1 - fold;
    const rim = gather ? gather * pattern.foldNoise[i / 3] : 0;
    const x = flat[i] * blend + closed[i] * fold + flat[i] * rim;
    const y = flat[i + 1] * blend + closed[i + 1] * fold;
    const z = flat[i + 2] * blend + closed[i + 2] * fold + flat[i + 2] * rim;
    // Local compression near the fingers, easing out on release.
    const influence = Math.max(0, 1 - z * z * 3) * pressure;
    output[i] = x * (1 - 0.052 * influence);
    output[i + 1] = y * (1 + 0.07 * influence);
    output[i + 2] = z;
  }
}
