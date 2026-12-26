export function parseRows(rows) {
  return rows
    .map(([date, volume, , open, high, low, close]) => {
      const [v, o, h, l, c] = [volume, open, high, low, close].map((x) =>
        Number(x.replaceAll(',', '')),
      );
      return { date, v, o, h, l, c };
    })
    .filter(
      (b) =>
        b.v > 0 &&
        b.h >= Math.max(b.o, b.c) &&
        Math.min(b.o, b.c) >= b.l &&
        b.l > 0,
    );
}
export const mean = (a) => a.reduce((s, b) => s + b.c, 0) / a.length;
// Online logistic classifier using only bars available at the forecast origin.
export function forecast(a) {
  const w = [0, 0, 0, 0];
  function features(i) {
    const b = a[i];
    return [
      1,
      Math.sign(b.c - a[i - 1].c),
      Math.sign(b.c - mean(a.slice(i - 4, i + 1))),
      Math.sign(b.v - a[i - 1].v),
    ];
  }
  const predict = (x) =>
    1 / (1 + Math.exp(-x.reduce((s, v, k) => s + v * w[k], 0)));
  for (let i = 4; i < a.length - 1; i++) {
    const x = features(i),
      err = Number(a[i + 1].c > a[i].c) - predict(x);
    x.forEach((v, k) => (w[k] += 0.18 * err * v));
  }
  return predict(features(a.length - 1));
}
export function simulate(start, style) {
  let c = start;
  const noise = () => Math.random() + Math.random() + Math.random() - 1.5;
  const tick = (x) => Math.round(x / 5) * 5;
  return Array.from({ length: 56 }, (_, i) => {
    const drift = [
      0.006,
      -0.006,
      0.014 * Math.cos(i / 3),
      i === 30 ? 0.062 : 0,
      i === 28 ? -0.065 : 0,
      i < 25 ? -0.009 : 0.009,
    ][style];
    const o = tick(c * (1 + 0.009 * noise()));
    c = tick(o * (1 + drift + 0.024 * noise()));
    return {
      date: '第' + (i + 1) + '期',
      o,
      c,
      h: Math.max(o, c) + tick(20 * Math.random()),
      l: Math.min(o, c) - tick(20 * Math.random()),
      v: Math.round(2e7 * (0.6 + Math.random() + Math.abs(c - o) / 40)),
    };
  });
}
