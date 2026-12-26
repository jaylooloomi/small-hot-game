// A height field of sugar columns. Each transfer conserves volume.
import type { Sample } from './path';
export const SIZE = 500;
const N = SIZE;
const repose = 1.22;
export class Sand {
  height = new Float32Array(N * N);
  // Loose sugar carried against the short edge, measured in grid-column volume.
  // Zero uses the board-wide flavor. Positive indices select a flavor
  // for the exposed surface of each column in a multicolor drawing.
  tints = new Uint8Array(N * N);
  tint = 0;
  load = 0;
  // The hand stays at the right of the board. The wrist follows the local
  // stroke tangent, with damping measured by distance rather than frame count.
  angle = 0.32;
  lean = 0;
  travel = 0;
  private swept = 0;

  refill(stroke: Sample[], tint = 0) {
    this.tint = tint;
    if (tint && stroke.length) {
      const p = stroke[0];
      const radius = Math.ceil(p.r);
      for (let j = -radius; j <= radius; j++)
        for (let i = -radius; i <= radius; i++) {
          const x = Math.round(p.x) + i,
            y = Math.round(p.y) + j;
          if (x < 0 || x >= N || y < 0 || y >= N) continue;
          const k = y * N + x;
          const z = p.r - Math.hypot(i, j);
          if (z <= 0) continue;
          this.height[k] = Math.max(this.height[k], z);
          this.tints[k] = tint;
        }
    }
    this.load = stroke.reduce((sum, p) => sum + p.r * p.r, 0) * 1.22 + 400;
  }
  get mound() {
    return Math.cbrt(this.load * 0.37);
  }
  drag(p: Sample, previous: Sample) {
    const dx = p.x - previous.x,
      dy = p.y - previous.y;
    const step = Math.hypot(dx, dy);
    if (!step || !this.load) return;
    const response = 1 - Math.exp(-step / 22);
    this.angle += (0.31 + (0.39 * dy) / step - (0.12 * dx) / step - this.angle) * response;
    this.lean += ((dy * Math.cos(this.angle) - dx * Math.sin(this.angle)) / step - this.lean) * response;
    this.travel += step;
    const nx = -dy / step,
      ny = dx / step;
    // Transfer a triangular section perpendicular to travel. Surplus at
    // overlapping strokes stays on the moving blade.
    for (let u = -Math.ceil(p.r); u <= p.r; u++) {
      const offset = u + (Math.random() < 0.008 ? Math.sign(u) * Math.random() * 5 : 0);
      const x = Math.round(p.x + nx * offset),
        y = Math.round(p.y + ny * offset);
      if (x < 0 || x >= N || y < 0 || y >= N) continue;
      const k = y * N + x;
      const dose = Math.min(
        this.load,
        Math.max(0, p.r - Math.abs(u)) * step * (0.94 + Math.random() * 0.12),
        Math.max(0, p.r + 1 - this.height[k]),
      );
      this.height[k] += dose;
      if (this.tint && Math.abs(u) < p.r) this.tints[k] = this.tint;
      this.load -= dose;
    }
  }
  clear() {
    this.load = 0;
    this.angle = 0.32;
    this.lean = this.travel = this.swept = 0;
    this.height.fill(0);
    this.tint = 0;
    this.tints.fill(0);
  }
  relax() {
    const h = this.height;
    const offset = Math.floor(Math.random() * 4);
    const dirs = [1, -N, -1, N];
    for (let i = N + 1; i < h.length - N - 1; i++) {
      if (h[i] < 1.3 || i % N === 0 || i % N === N - 1) continue;
      let low = i;
      for (let j = 0; j < 4; j++) {
        const n = i + dirs[(offset + j) & 3];
        if (h[n] < h[low]) low = n;
      }
      const excess = h[i] - h[low] - repose;
      if (excess > 0) {
        if (this.tint && h[low] < excess * 0.42) this.tints[low] = this.tints[i];
        h[low] += excess * 0.42;
        h[i] -= excess * 0.42;
      }
    }
  }
  push(x: number, y: number, dx: number, dy: number) {
    const h = this.height;
    const moved: number[] = [];
    for (let j = -17; j <= 17; j++)
      for (let i = -17; i <= 17; i++) {
        const a = Math.round(x) + i,
          b = Math.round(y) + j,
          d = Math.hypot(i, j);
        if (a < 0 || a >= N || b < 0 || b >= N || d >= 17) continue;
        const k = a + b * N;
        if (!h[k]) continue;
        const clamp = (v: number) => Math.min(N - 1, Math.max(0, Math.round(v)));
        const f = (18 - d) / (d || 1);
        moved.push(clamp(a + i * f + dx) + N * clamp(b + j * f + dy), h[k]);
        h[k] = 0;
      }
    for (let i = 0; i < moved.length; i += 2) h[moved[i]] += moved[i + 1];
  }
  sweep(row: number) {
    // Collect only the strip traversed since the last step. Each column
    // spills forward until its free face reaches the angle of repose.
    const front = Math.min(N - 1, Math.max(this.swept, Math.floor(row)));
    const h = this.height;
    if (front === this.swept) return;
    for (let x = 0; x < N; x++) {
      let carried = 0,
        pigment = 0,
        tallest = 0;
      for (let y = this.swept; y < front; y++) {
        const k = y * N + x;
        if (this.tint && h[k] > tallest) {
          pigment = this.tints[k];
          tallest = h[k];
        }
        carried += h[k];
        h[k] = 0;
      }
      if (!carried) continue;
      const start = front * N + x;
      let peak = h[start] + carried;
      let width = 1;
      // Pool adjoining cells in slope-adjusted coordinates. This preserves
      // the sum without letting a thin blade compress the entire pile to a line.
      while (front + width < N) {
        const next = h[start + width * N] + width * repose;
        if (peak <= next) break;
        peak += (next - peak) / (width + 1);
        width++;
      }
      for (let j = 0; j < width; j++) {
        const k = start + j * N;
        if (this.tint && h[k] < (peak - j * repose) * 0.5) this.tints[k] = pigment;
        h[k] = peak - j * repose;
      }
    }
    this.swept = front;
  }
}
