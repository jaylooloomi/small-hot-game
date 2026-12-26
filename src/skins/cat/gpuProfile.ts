import { QualityTier } from '../types';

export interface QualityProfile {
  tier: QualityTier;
  maxDpr: number;
  usePostComposer: boolean;
  bloomStrength: number;
  composerSamples: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  shadowUpdateInterval: number;
  furShells: number;
  godRaysVisible: boolean;
  dustMotesVisible: boolean;
  extraAccentLights: boolean;
  secondaryLights: boolean;
  enableFloorPip: boolean;
  enableRapier: boolean;
  loadHeavyItemGltfs: boolean;
  maxPersistentShards: number;
  shardScale: number;
  maxAnisotropy: number;
  enableClearcoat: boolean;
  hemiBoost: number;
  sunBoost: number;
}

export const QUALITY_PROFILES: Record<QualityTier, QualityProfile> = {
  high: {
    tier: 'high',
    maxDpr: 1.5,
    usePostComposer: true,
    bloomStrength: 0.22,
    composerSamples: 2,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowUpdateInterval: 1,
    furShells: 3,
    godRaysVisible: true,
    dustMotesVisible: true,
    extraAccentLights: true,
    secondaryLights: true,
    enableFloorPip: true,
    enableRapier: true,
    loadHeavyItemGltfs: true,
    maxPersistentShards: 96,
    shardScale: 1.0,
    maxAnisotropy: 8,
    enableClearcoat: true,
    hemiBoost: 1.0,
    sunBoost: 1.0,
  },
  medium: {
    tier: 'medium',
    maxDpr: 1.25,
    usePostComposer: false,
    bloomStrength: 0,
    composerSamples: 0,
    shadowsEnabled: true,
    shadowMapSize: 512,
    shadowUpdateInterval: 2,
    furShells: 1,
    godRaysVisible: true,
    dustMotesVisible: true,
    extraAccentLights: false,
    secondaryLights: true,
    enableFloorPip: true,
    enableRapier: true,
    loadHeavyItemGltfs: true,
    maxPersistentShards: 48,
    shardScale: 0.7,
    maxAnisotropy: 4,
    enableClearcoat: false,
    hemiBoost: 1.24,
    sunBoost: 1.06,
  },
  low: {
    tier: 'low',
    maxDpr: 1.0,
    usePostComposer: false,
    bloomStrength: 0,
    composerSamples: 0,
    shadowsEnabled: false,
    shadowMapSize: 0,
    shadowUpdateInterval: 0,
    furShells: 0,
    godRaysVisible: false,
    dustMotesVisible: false,
    extraAccentLights: false,
    secondaryLights: false,
    enableFloorPip: false,
    enableRapier: false,
    loadHeavyItemGltfs: false,
    maxPersistentShards: 24,
    shardScale: 0.45,
    maxAnisotropy: 1,
    enableClearcoat: false,
    hemiBoost: 1.48,
    sunBoost: 1.12,
  },
};

export interface HardwareHints {
  rendererName?: string;
  isMobile?: boolean;
  hardwareConcurrency?: number;
  deviceMemory?: number;
}

const LOW_GPU_PATTERNS =
  /SwiftShader|llvmpipe|Software|Microsoft Basic|WARP|Mesa OffScreen|GT\s*(6\d\d|7\d\d|8\d\d|9\d\d|1030)|GeForce\s*(6\d\d|7\d\d|8\d\d|9[1-4]\dM?X?|MX1\d\d|MX2\d\d)|Intel.*(HD\s*Graphics|UHD\s*Graphics|GMA|Bay\s*Trail|Braswell|Gemini|Atom|Celeron|Pentium)|Radeon\s*(R[2-7]|HD\s*[4-8]\d\d\d|Vega\s*[3-6]\b)|Adreno\s*\(TM\)\s*[3-5]\d\d|Mali-(4\d\d|T\d\d\d|G5[127])|PowerVR/i;

const HIGH_GPU_PATTERNS =
  /RTX\s*\d|GTX\s*(10[6-9]\d|16\d\d)|Radeon\s*RX\s*(5[6-9]\d|5\d\d\d|6\d\d\d|7\d\d\d|9\d\d\d)|Apple\s*M[1-9]|Adreno\s*\(TM\)\s*7\d\d|GeForce\s*RTX|Quadro\s*RTX/i;

const MEDIUM_GPU_PATTERNS =
  /Intel.*(Iris|Arc)|Radeon\(TM\)\s*Graphics|Radeon\s*Vega|GTX\s*(75\d|9[5-8]\d|105\d)|MX[3-5]\d\d|Apple\s*GPU|Adreno\s*\(TM\)\s*6\d\d|Mali-G(6\d|7\d|8\d|9\d)/i;

/**
 * Classifies a client device / WebGL renderer string into the best default quality tier
 * so integrated, entry-level, and older GPUs run smoothly right away without manual tuning.
 */
export function detectRecommendedQualityTier(hints: HardwareHints): QualityTier {
  const name = (hints.rendererName || '').trim();
  const cores = hints.hardwareConcurrency ?? 0;
  const mem = hints.deviceMemory ?? 0;

  if (name) {
    if (LOW_GPU_PATTERNS.test(name)) return 'low';
    if (HIGH_GPU_PATTERNS.test(name)) {
      return hints.isMobile ? 'medium' : 'high';
    }
    if (MEDIUM_GPU_PATTERNS.test(name)) return 'medium';
  }

  if ((mem > 0 && mem <= 4) || (cores > 0 && cores <= 4)) {
    return 'low';
  }

  if (hints.isMobile) {
    return 'medium';
  }

  // Unknown/masked desktop GPU: start at crisp 'medium' (direct ACES, 512 shadows, zero MSAA HDR bloom overhead)
  // rather than assuming a high-end discrete GPU.
  return name ? 'medium' : cores >= 8 && mem >= 8 ? 'high' : 'medium';
}

export function stepDownQualityTier(current: QualityTier): QualityTier | null {
  if (current === 'high') return 'medium';
  if (current === 'medium') return 'low';
  return null;
}
