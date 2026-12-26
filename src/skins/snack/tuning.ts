import { DifficultyCurveConfig, EngineConfig, FailEndingSpec, TellSpec } from '../../engine';
import { SkinCountryBenchmark, SkinItemVisual } from '../types';

/**
 * Placeholder Skin #2: Snack Sneak (上課偷吃零食).
 * Proves the hide-sight engine swaps completely via config without editing a single engine line,
 * including enabling the optional chewing noise trigger bar!
 */
export const SNACK_DIFFICULTY: DifficultyCurveConfig = {
  introSafeMs: 3_000,
  introTellMs: 1_200,
  minTellMs: 350,
  turningDurationMs: 250,
  returnDurationMs: 300,
  doubleCheckDelayMs: 650,
  doubleCheckTellMs: 350,
  transitionBlendMs: 3_000,
  phaseABoundaryMs: 20_000,
  phaseBBoundaryMs: 40_000,
  phaseA: {
    workMinMs: 2_800,
    workMaxMs: 4_800,
    tellMinMs: 900,
    tellMaxMs: 1_300,
    lookMinMs: 1_100,
    lookMaxMs: 1_500,
    fakeoutChance: 0,
    fakeTurnChance: 0,
    doubleCheckChance: 0,
  },
  phaseB: {
    workMinMs: 2_000,
    workMaxMs: 3_600,
    tellMinMs: 550,
    tellMaxMs: 900,
    lookMinMs: 900,
    lookMaxMs: 1_400,
    fakeoutChance: 0.15,
    fakeTurnChance: 0.1,
    doubleCheckChance: 0,
  },
  phaseC: {
    workMinMs: 1_200,
    workMaxMs: 2_400,
    tellMinMs: 350,
    tellMaxMs: 580,
    lookMinMs: 750,
    lookMaxMs: 1_250,
    fakeoutChance: 0.2,
    fakeTurnChance: 0.12,
    doubleCheckChance: 0.2,
  },
};

export const SNACK_TELLS: readonly TellSpec[] = [
  { id: 'chalk_stop', phases: [1, 2, 3] },
  { id: 'cough', phases: [1, 2, 3] },
  { id: 'double_check', phases: [3], isDoubleCheckOnly: true },
];

export const SNACK_FAIL_ENDINGS: readonly FailEndingSpec[] = [
  { id: 'teacher_eats', weight: 60 },
  { id: 'called_on', weight: 40 },
];

export const SNACK_ITEMS: readonly SkinItemVisual[] = [
  {
    id: 'gummy',
    emoji: '🍬',
    value: 1,
    pushDurationMs: 750,
    tier: 'common',
    weight: 20,
    triggerRatePerSec: 0.14,
    soundKind: 'crunch',
    shardColors: [0xff6b8b, 0xffd166, 0x06d6a0],
  },
  {
    id: 'cookie',
    emoji: '🍪',
    value: 2,
    pushDurationMs: 950,
    tier: 'mid',
    weight: 14,
    triggerRatePerSec: 0.32,
    soundKind: 'crunch',
    shardColors: [0xd4a373, 0x6f4e37, 0xfaedcd],
  },
  {
    id: 'chips',
    emoji: '🥔',
    value: 3,
    pushDurationMs: 850,
    tier: 'rare',
    weight: 10,
    triggerRatePerSec: 0.56,
    soundKind: 'crunch',
    shardColors: [0xf4c430, 0xe76f51, 0xfff3b0],
  },
  {
    id: 'seaweed',
    emoji: '🍙',
    value: 5,
    pushDurationMs: 1_100,
    tier: 'jackpot',
    weight: 4,
    minElapsedMs: 15_000,
    triggerRatePerSec: 0.65,
    soundKind: 'crunch',
    shardColors: [0x1b4332, 0x40916c, 0xf4c430],
  },
];

export const SNACK_ITEM_MAP: ReadonlyMap<string, SkinItemVisual> = new Map(
  SNACK_ITEMS.map((item) => [item.id, item])
);

export const SNACK_COUNTRY_BENCHMARKS: readonly SkinCountryBenchmark[] = [
  { code: 'TW', flag: '🇹🇼', names: { 'zh-TW': '台灣', en: 'TW', ja: '台湾' }, avgScore: 20 },
  { code: 'JP', flag: '🇯🇵', names: { 'zh-TW': '日本', en: 'JP', ja: '日本' }, avgScore: 22 },
  { code: 'US', flag: '🇺🇸', names: { 'zh-TW': '美國', en: 'US', ja: '米国' }, avgScore: 18 },
];

export const SNACK_ENGINE_CONFIG: EngineConfig = {
  skinId: 'snack',
  roundDurationMs: 60_000,
  fixedStepMs: 10,
  reactionGraceMs: 120,
  spawnCooldownMs: 260,
  perfectEscapeMultiplier: 1.0,
  firstItemId: 'gummy',
  firstTurnCaughtEndingId: 'teacher_eats',
  difficulty: SNACK_DIFFICULTY,
  triggerBar: {
    enabled: true,
    decayPerSec: 0.45,
    threshold: 1.0,
  },
  tells: SNACK_TELLS,
  failEndings: SNACK_FAIL_ENDINGS,
  itemPool: SNACK_ITEMS,
};
