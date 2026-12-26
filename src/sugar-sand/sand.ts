// A height field of sugar columns. Each transfer conserves volume.
import type { Sample } from './path';
export const SIZE = 500;
const N = SIZE;
export class Sand {
  height = new Float32Array(N * N);
  // Loose sugar carried against the short edge, measured in grid-column volume.
  load = 0;
  refill(stroke: Sample[]) {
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
      this.load -= dose;
    }
  }
  clear() {
    this.load = 0;
    this.height.fill(0);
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
      const excess = h[i] - h[low] - 1.22;
      if (excess > 0) {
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
    const h = this.height;
    for (let i = 0; i < row * N; i++) {
      if (h[i] && i + N < h.length) {
        h[i + N] += h[i];
        h[i] = 0;
      }
    }
  }
}
