type Rgb = [number, number, number];

const toLinear = (hex: number): Rgb =>
  [16, 8, 0].map((s) => {
    const v = ((hex >> s) & 255) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as Rgb;

/** Viénot 1999 紅綠色盲（deuteranopia）近似模擬，輸入輸出為線性 RGB。 */
const deuteranopia = ([r, g, b]: Rgb): Rgb => {
  const rg = 0.29275 * r + 0.70725 * g;
  return [rg, rg, Math.min(1, Math.max(0, -0.02234 * r + 0.02234 * g + b))];
};

const oklab = ([r, g, b]: Rgb): Rgb => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

/** OKLab 感知色差；約 0.1 以下在小螢幕上容易看錯。 */
export function colorDistance(a: number, b: number, colorBlind = false): number {
  const [x, y] = [a, b].map((h) => oklab(colorBlind ? deuteranopia(toLinear(h)) : toLinear(h)));
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}
