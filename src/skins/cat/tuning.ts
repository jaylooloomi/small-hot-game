import { DifficultyCurveConfig, EngineConfig, FailEndingSpec, TellSpec } from '../../engine';
import { SkinCountryBenchmark, SkinItemVisual } from '../types';

/**
 * Tuning parameters for Game #1: Paw-ty Crasher (喵的破壞王 / 貓的復仇).
 * Follows docs/game-spec-cat.md §4, §5, §6, §8 in a single easy-to-tune file.
 */
export const CAT_DIFFICULTY: DifficultyCurveConfig = {
  introSafeMs: 3_000,
  introTellMs: 1_500,
  minTellMs: 350,
  turningDurationMs: 250,
  returnDurationMs: 300,
  doubleCheckDelayMs: 600,
  doubleCheckTellMs: 350,
  transitionBlendMs: 3_000,
  phaseABoundaryMs: 20_000,
  phaseBBoundaryMs: 40_000,
  phaseA: {
    workMinMs: 2_500,
    workMaxMs: 4_500,
    tellMinMs: 1_000,
    tellMaxMs: 1_400,
    lookMinMs: 1_200,
    lookMaxMs: 1_600,
    fakeoutChance: 0,
    fakeTurnChance: 0,
    doubleCheckChance: 0,
  },
  phaseB: {
    workMinMs: 1_800,
    workMaxMs: 3_500,
    tellMinMs: 600,
    tellMaxMs: 1_000,
    lookMinMs: 900,
    lookMaxMs: 1_400,
    fakeoutChance: 0.15,
    fakeTurnChance: 0.1,
    doubleCheckChance: 0,
  },
  phaseC: {
    workMinMs: 1_000,
    workMaxMs: 2_500,
    tellMinMs: 350,
    tellMaxMs: 600,
    lookMinMs: 700,
    lookMaxMs: 1_200,
    fakeoutChance: 0.2,
    fakeTurnChance: 0.15,
    doubleCheckChance: 0.25,
  },
};

export const CAT_TELLS: readonly TellSpec[] = [
  { id: 'ear_twitch', phases: [1, 2, 3] },
  { id: 'phone_down', phases: [1, 2, 3] },
  { id: 'stretch', phases: [1, 2, 3] },
  { id: 'sneeze', phases: [2, 3] },
  { id: 'phone_ring', phases: [2, 3] },
  { id: 'double_check', phases: [3], isDoubleCheckOnly: true },
];

export const CAT_FAIL_ENDINGS: readonly FailEndingSpec[] = [
  { id: 'caught_red_pawed', weight: 30 },
  { id: 'viral_star', weight: 20 },
  { id: 'empty_desk', weight: 20 },
  { id: 'balcony_timeout', weight: 15 },
  { id: 'revenge_can', weight: 12 },
  { id: 'secret_cat', weight: 3 },
];

export const CAT_ITEMS: readonly SkinItemVisual[] = [
  {
    id: 'eraser',
    emoji: '🧽',
    value: 20,
    pushDurationMs: 350,
    tier: 'common',
    weight: 14,
    soundKind: 'plastic',
    shardColors: [0xfefefe, 0x3b82f6, 0x1e293b],
  },
  {
    id: 'pen',
    emoji: '🖊️',
    value: 50,
    pushDurationMs: 420,
    tier: 'common',
    weight: 14,
    soundKind: 'plastic',
    shardColors: [0x2563eb, 0xe2e8f0, 0x1e293b],
  },
  {
    id: 'mug',
    emoji: '☕',
    value: 300,
    pushDurationMs: 800,
    tier: 'common',
    weight: 18,
    soundKind: 'ceramic',
    shardColors: [0xfff8ee, 0xe86f52, 0x4a2c2a],
  },
  {
    id: 'succulent',
    emoji: '🌿',
    value: 800,
    pushDurationMs: 1_200,
    tier: 'common',
    weight: 12,
    soundKind: 'ceramic',
    shardColors: [0xc96d46, 0x5d8c52, 0x4b3621],
  },
  {
    id: 'remote',
    emoji: '📺',
    value: 1_200,
    pushDurationMs: 1_000,
    tier: 'mid',
    weight: 10,
    soundKind: 'keyboard',
    shardColors: [0x2d323e, 0xef4444, 0x94a3b8],
  },
  {
    id: 'gamepad',
    emoji: '🎮',
    value: 2_000,
    pushDurationMs: 1_200,
    tier: 'mid',
    weight: 9,
    soundKind: 'plastic',
    shardColors: [0x272a30, 0xff4b4b, 0x2ec4ff],
  },
  {
    id: 'vase',
    emoji: '🏺',
    value: 3_000,
    pushDurationMs: 1_800,
    tier: 'mid',
    weight: 8,
    soundKind: 'ceramic',
    shardColors: [0xf4f7fb, 0x3b6cb7, 0x7aa5e8],
  },
  {
    id: 'glasses',
    emoji: '👓',
    value: 3_500,
    pushDurationMs: 1_000,
    tier: 'mid',
    weight: 7,
    soundKind: 'glass',
    shardColors: [0xd9f4ff, 0x3b2c26, 0xffffff],
  },
  {
    id: 'phone',
    emoji: '📱',
    value: 25_000,
    pushDurationMs: 2_200,
    tier: 'rare',
    weight: 4,
    minElapsedMs: 10_000,
    soundKind: 'electronics',
    shardColors: [0x1e293b, 0x62d4ff, 0xe2e8f0],
  },
  {
    id: 'laptop',
    emoji: '💻',
    value: 45_000,
    pushDurationMs: 3_000,
    tier: 'jackpot',
    weight: 3,
    maxPerRound: 1,
    minElapsedMs: 15_000,
    soundKind: 'electronics',
    shardColors: [0xcfd4dc, 0x2c303a, 0x62d4ff, 0xffd166],
  },
  {
    id: 'figure',
    emoji: '🤖',
    value: 68_000,
    pushDurationMs: 2_500,
    tier: 'jackpot',
    weight: 1,
    maxPerRound: 1,
    minElapsedMs: 20_000,
    soundKind: 'gold',
    shardColors: [0xffd700, 0x3a86ff, 0xe63946, 0xffffff],
  },
];

export const CAT_ITEM_MAP: ReadonlyMap<string, SkinItemVisual> = new Map(
  CAT_ITEMS.map((item) => [item.id, item])
);

export const CAT_COUNTRY_BENCHMARKS: readonly SkinCountryBenchmark[] = [
  { code: 'TW', flag: '🇹🇼', names: { 'zh-TW': '台灣', en: 'TW', ja: '台湾' }, avgScore: 21000 },
  { code: 'JP', flag: '🇯🇵', names: { 'zh-TW': '日本', en: 'JP', ja: '日本' }, avgScore: 24500 },
  { code: 'US', flag: '🇺🇸', names: { 'zh-TW': '美國', en: 'US', ja: '米国' }, avgScore: 19200 },
];

export const CAT_ENGINE_CONFIG: EngineConfig = {
  skinId: 'cat',
  roundDurationMs: 60_000,
  fixedStepMs: 10,
  reactionGraceMs: 120,
  spawnCooldownMs: 300,
  perfectEscapeMultiplier: 1.5,
  firstItemId: 'mug',
  firstTurnCaughtEndingId: 'caught_red_pawed',
  difficulty: CAT_DIFFICULTY,
  tells: CAT_TELLS,
  failEndings: CAT_FAIL_ENDINGS,
  itemPool: CAT_ITEMS,
};
