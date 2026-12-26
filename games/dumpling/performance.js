export function displaySettings(tier, width, height, dpr) {
  const pixelBudget = [3100000, 1590000, 880000][tier];
  const limit = [1.6, 1.15, 0.85][tier];
  return {
    ratio: Math.min(
      dpr,
      limit,
      Math.sqrt(pixelBudget / Math.max(width * height, 1)),
    ),
    shadow: [2048, 1024, 768][tier],
  };
}

// Sample only frames that actually redraw the 3D scene. A slow first shader
// compile or a background tab must not lower the quality of the next minute.
export function adaptiveQuality(mode) {
  const preset = ["high", "balanced", "low"].indexOf(mode);
  let tier = Math.max(0, preset);
  let samples = [],
    fastWindows = 0;
  function reset() {
    samples = [];
    fastWindows = 0;
  }
  return {
    get tier() {
      return tier;
    },
    reset,
    sample(dt) {
      if (preset >= 0 || dt <= 0 || dt > 0.5) return false;
      samples.push(dt);
      if (samples.length < 36) return false;
      samples.sort((a, b) => a - b);
      const median = samples[18];
      samples = [];
      fastWindows = median < 0.02 ? fastWindows + 1 : 0;
      if (median > 0.038 && tier < 2) tier++;
      else if (fastWindows >= 8 && tier > 0) tier--;
      else return false;
      reset();
      return true;
    },
  };
}

// Reuse the full-resolution normals when reducing settled dumplings. Keep both
// ends of the seam and every other ring, including the rolled outer edge.
export function trayIndices(n, m) {
  const out = [];
  for (let j = 0; j < m; j += 2)
    for (let i = 0; i < n; i += 2) {
      const a = j * (n + 1) + i,
        b = a + 2 * (n + 1);
      out.push(a, b, a + 2, b, b + 2, a + 2);
    }
  return out;
}
