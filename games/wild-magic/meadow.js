import * as T from "three";

// Periodic turf texture, generated once so no external images or seams are needed.
export function meadowTexture() {
  const size = 512,
    bytes = new Uint8Array(size * size * 4);
  let seed = 571;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const layers = [3, 8, 18, 55, 124].map((n) => {
    const values = Array.from({ length: n * n }, random);
    const val = (i, j) => values[(i % n) + (j % n) * n];
    return (x, y) => {
      const u = (x / size) * n,
        v = (y / size) * n,
        i = Math.floor(u),
        j = Math.floor(v),
        mix = T.MathUtils.lerp;
      return mix(
        mix(val(i, j), val(i + 1, j), u - i),
        mix(val(i, j + 1), val(i + 1, j + 1), u - i),
        v - j,
      );
    };
  });
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = 4 * (y * size + x);
      const brightness =
        70 +
        layers[0](x, y) * 85 +
        layers[1](x, y) * 40 +
        layers[2](x, y) * 32 +
        layers[3](x, y) * 25 +
        layers[4](x, y) * 18 +
        random() * 36;
      bytes[k] = Math.min(255, brightness * 1.1);
      bytes[k + 1] = Math.min(255, brightness);
      bytes[k + 2] = Math.min(255, brightness * 0.88);
      bytes[k + 3] = 255;
    }
  const map = new T.DataTexture(bytes, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(7, 7);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
