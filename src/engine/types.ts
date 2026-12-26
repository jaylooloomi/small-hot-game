export type WatcherState = 'work' | 'tell' | 'turning' | 'look' | 'return';

export type TurnOutcome = 'look' | 'fakeout' | 'fake_turn';

export type GameStatus = 'idle' | 'playing' | 'ended';

export type EndReason = 'caught' | 'timeout' | null;

export type ItemTier = 'common' | 'mid' | 'rare' | 'jackpot';

export interface EngineItemSpec {
  id: string;
  value: number;
  /** Time in milliseconds of continuous action required to complete this item. */
  pushDurationMs: number;
  tier: ItemTier;
  /** Relative spawn weight among eligible items. */
  weight: number;
  /** Optional cap on how many times this item can spawn in a single round. */
  maxPerRound?: number;
  /** Earliest elapsed round time (ms) at which this item can appear. */
  minElapsedMs?: number;
  /** Optional trigger bar accumulation rate (0..1 per second) while acting (e.g. chewing noise). */
  triggerRatePerSec?: number;
}

export interface TellSpec {
  id: string;
  phases: ReadonlyArray<1 | 2 | 3>;
  isDoubleCheckOnly?: boolean;
}

export interface FailEndingSpec {
  id: string;
  weight: number;
}

export interface PhaseDifficultySpec {
  workMinMs: number;
  workMaxMs: number;
  tellMinMs: number;
  tellMaxMs: number;
  lookMinMs: number;
  lookMaxMs: number;
  fakeoutChance: number;
  fakeTurnChance: number;
  doubleCheckChance: number;
}

export interface DifficultyCurveConfig {
  introSafeMs: number;
  introTellMs: number;
  minTellMs: number;
  turningDurationMs: number;
  returnDurationMs: number;
  doubleCheckDelayMs: number;
  doubleCheckTellMs: number;
  transitionBlendMs: number;
  phaseABoundaryMs: number;
  phaseBBoundaryMs: number;
  phaseA: PhaseDifficultySpec;
  phaseB: PhaseDifficultySpec;
  phaseC: PhaseDifficultySpec;
}

export interface TriggerBarConfig {
  enabled: boolean;
  /** Decay per second (0..1) while not acting. */
  decayPerSec: number;
  /** Value at which watcher immediately starts a warning tell (typically 1.0). */
  threshold: number;
}

export interface InputEvent {
  /** Quantized simulation time in milliseconds from round start. */
  t: number;
  /** True while holding/acting, false when releasing/acting innocent. */
  acting: boolean;
}

export interface EngineConfig {
  skinId: string;
  roundDurationMs: number;
  fixedStepMs: number;
  /** Forgiveness window at the start of 'look' where releasing counts as Close Call instead of Caught. */
  reactionGraceMs: number;
  /** Cooldown between completing an item and being able to act on the next item. */
  spawnCooldownMs: number;
  /** Multiplier applied to total score when surviving the full round (e.g. 1.5 for Cat, 1.0 for Snack). */
  perfectEscapeMultiplier: number;
  /** Optional fixed starter item ID. */
  firstItemId?: string;
  /** Optional fixed ending ID when caught on the very first turn. */
  firstTurnCaughtEndingId?: string;
  difficulty: DifficultyCurveConfig;
  triggerBar?: TriggerBarConfig;
  tells: readonly TellSpec[];
  failEndings: readonly FailEndingSpec[];
  itemPool: readonly EngineItemSpec[];
}

export type EngineEvent =
  | {
      type: 'watcher_state_change';
      t: number;
      from: WatcherState;
      to: WatcherState;
      durationMs: number;
      tellVariant: string;
      turnOutcome: TurnOutcome;
      isDoubleCheck: boolean;
    }
  | {
      type: 'trigger_bar_alert';
      t: number;
    }
  | {
      type: 'item_spawned';
      t: number;
      item: EngineItemSpec;
      nextItem: EngineItemSpec;
      spawnIndex: number;
    }
  | {
      type: 'item_completed';
      t: number;
      item: EngineItemSpec;
      value: number;
      totalScore: number;
      itemsCompleted: number;
    }
  | {
      type: 'close_call';
      t: number;
      marginMs: number;
    }
  | {
      type: 'game_ended';
      t: number;
      reason: Exclude<EndReason, null>;
      rawScore: number;
      finalScore: number;
      itemsCompleted: number;
      failEndingId: string | null;
    };

export interface EngineSnapshot {
  skinId: string;
  status: GameStatus;
  seed: number;
  elapsedMs: number;
  remainingMs: number;
  phase: 1 | 2 | 3;
  turnNumber: number;
  watcherState: WatcherState;
  watcherStateElapsedMs: number;
  watcherStateDurationMs: number;
  /** 0..1 progress through the current watcher state. */
  watcherStateProgress: number;
  tellVariant: string;
  turnOutcome: TurnOutcome;
  isDoubleCheck: boolean;
  acting: boolean;
  /** Optional trigger bar level (0..1), used by skins such as Snack Sneak chewing noise. */
  triggerLevel: number;
  rawScore: number;
  score: number;
  perfectEscapeBonusApplied: boolean;
  itemsCompleted: number;
  completedItemIds: string[];
  closeCalls: number;
  currentItem: EngineItemSpec;
  nextItem: EngineItemSpec;
  /** 0..1 progress on current item. */
  itemProgress: number;
  spawnCooldownMs: number;
  endReason: EndReason;
  failEndingId: string | null;
}

export interface ReplayPayload {
  skinId: string;
  seed: number;
  inputs: InputEvent[];
}

export interface ReplayResult {
  valid: boolean;
  reason?: string;
  rawScore: number;
  finalScore: number;
  itemsCompleted: number;
  completedItemIds: string[];
  endReason: Exclude<EndReason, null>;
  survivedMs: number;
  closeCalls: number;
  failEndingId: string | null;
}
