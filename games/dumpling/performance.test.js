import { describe, it, expect } from "vitest";
import {
  adaptiveQuality,
  displaySettings,
  trayIndices,
} from "./performance.js";
import { N, M } from "./dough.js";

describe("quality adaptation", () => {
  it("responds to sustained pressure, ignoring long stalls and isolated spikes", () => {
    const mode = adaptiveQuality("auto");
    for (let i = 0; i < 36; i++) mode.sample(i < 5 ? 0.1 : 0.016);
    expect(mode.tier).toBe(0);
    for (let i = 0; i < 100; i++) mode.sample(1);
    expect(mode.tier).toBe(0);
    for (let i = 0; i < 72; i++) mode.sample(0.05);
    expect(mode.tier).toBe(2);
    for (let i = 0; i < 287; i++) mode.sample(0.016);
    expect(mode.tier).toBe(2);
    mode.sample(0.016);
    expect(mode.tier).toBe(1);
  });
  it("resets samples on resize and respects manual quality", () => {
    const mode = adaptiveQuality("auto");
    for (let i = 0; i < 35; i++) mode.sample(0.06);
    mode.reset();
    mode.sample(0.06);
    expect(mode.tier).toBe(0);
    for (const [i, name] of ["high", "balanced", "low"].entries()) {
      const fixed = adaptiveQuality(name);
      for (let n = 0; n < 300; n++) fixed.sample(0.05);
      expect(fixed.tier).toBe(i);
      const { ratio } = displaySettings(i, 3840, 2160, 2);
      expect(3840 * 2160 * ratio ** 2).toBeLessThan(3100001);
    }
  });
  it("keeps the entire tray edge and reduces triangles to one quarter", () => {
    const indices = trayIndices(N, M);
    expect(indices.length).toBe((6 * N * M) / 4);
    expect(Math.max(...indices)).toBe((N + 1) * (M + 1) - 1);
    for (let i = 0; i <= N; i += 2) expect(indices).toContain(M * (N + 1) + i);
  });
});
