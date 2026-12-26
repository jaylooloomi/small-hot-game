import { describe, expect, it } from 'vitest';
import {
  QUALITY_PROFILES,
  detectRecommendedQualityTier,
  stepDownQualityTier,
} from './gpuProfile';

describe('gpuProfile hardware detection & quality tiers', () => {
  it('routes weak / integrated / software GPUs directly to low tier', () => {
    expect(
      detectRecommendedQualityTier({
        rendererName: 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0)',
      })
    ).toBe('low');
    expect(
      detectRecommendedQualityTier({
        rendererName: 'ANGLE (NVIDIA, NVIDIA GeForce GT 710 Direct3D11)',
      })
    ).toBe('low');
    expect(
      detectRecommendedQualityTier({
        rendererName: 'Google SwiftShader',
      })
    ).toBe('low');
    expect(
      detectRecommendedQualityTier({
        rendererName: 'ANGLE (NVIDIA, NVIDIA GeForce MX150 Direct3D11)',
      })
    ).toBe('low');
  });

  it('routes Iris / APU / entry GTX GPUs to medium tier', () => {
    expect(
      detectRecommendedQualityTier({
        rendererName: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)',
      })
    ).toBe('medium');
    expect(
      detectRecommendedQualityTier({
        rendererName: 'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)',
      })
    ).toBe('medium');
    expect(
      detectRecommendedQualityTier({
        rendererName: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Direct3D11)',
      })
    ).toBe('medium');
  });

  it('routes modern discrete GPUs and Apple Silicon to high tier on desktop', () => {
    expect(
      detectRecommendedQualityTier({
        rendererName: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)',
      })
    ).toBe('high');
    expect(
      detectRecommendedQualityTier({
        rendererName: 'Apple M2',
      })
    ).toBe('high');
    expect(
      detectRecommendedQualityTier({
        rendererName: 'ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11)',
      })
    ).toBe('high');
  });

  it('uses low-cost non-composer direct rendering for medium and low tiers', () => {
    expect(QUALITY_PROFILES.high.usePostComposer).toBe(true);
    expect(QUALITY_PROFILES.medium.usePostComposer).toBe(false);
    expect(QUALITY_PROFILES.low.usePostComposer).toBe(false);
    expect(QUALITY_PROFILES.low.shadowsEnabled).toBe(false);
    expect(QUALITY_PROFILES.low.furShells).toBe(0);
    expect(QUALITY_PROFILES.low.enableFloorPip).toBe(false);
    expect(QUALITY_PROFILES.low.enableRapier).toBe(false);
  });

  it('steps down quality tiers cleanly', () => {
    expect(stepDownQualityTier('high')).toBe('medium');
    expect(stepDownQualityTier('medium')).toBe('low');
    expect(stepDownQualityTier('low')).toBeNull();
  });
});
