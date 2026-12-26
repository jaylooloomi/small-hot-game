// A height field of sugar columns. Each transfer conserves volume.
const N = 500;
export class Sand {
  height = new Float32Array(N * N);
  clear() {
    this.height.fill(0);
  }
  pour(x: number, y: number, r: number) {
    const h = this.height;
    const cx = Math.round(x),
      cy = Math.round(y),
      reach = Math.ceil(r + 3);
    for (let j = -reach; j <= reach; j++)
      for (let i = -reach; i <= reach; i++) {
        const k = (cy + j) * N + cx + i;
        const depth = r - Math.sqrt(i * i + j * j);
        if (depth > 0) h[k] = Math.max(h[k], depth + Math.random() * 0.85);
        else if (Math.random() < 0.006) h[k] += 0.55;
      }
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
