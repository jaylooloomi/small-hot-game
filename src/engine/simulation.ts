import { SeededRng } from './prng';
import {
  EndReason,
  EngineConfig,
  EngineEvent,
  EngineItemSpec,
  EngineSnapshot,
  GameStatus,
  InputEvent,
  ReplayResult,
  TurnOutcome,
  WatcherState,
} from './types';
import {
  getDifficultyPhase,
  rollLookDuration,
  rollShouldDoubleCheck,
  rollTellCycle,
  rollWorkDuration,
} from './watcher';

export class HideSightEngine {
  private readonly config: EngineConfig;
  private watcherRng!: SeededRng;
  private itemRng!: SeededRng;
  private endingRng!: SeededRng;

  private status: GameStatus = 'idle';
  private seed = 1;
  private elapsedMs = 0;
  private accumulatorMs = 0;

  private watcherState: WatcherState = 'work';
  private watcherStateElapsedMs = 0;
  private watcherStateDurationMs = 3_000;
  private tellVariant = 'default';
  private turnOutcome: TurnOutcome = 'look';
  private isDoubleCheck = false;
  private pendingDoubleCheck = false;
  private turnNumber = 0;

  private acting = false;
  private actingAtLookStart = false;
  private closeCallAwardedThisTurn = false;
  private closeCalls = 0;

  private triggerLevel = 0;

  private rawScore = 0;
  private finalScore = 0;
  private perfectEscapeBonusApplied = false;
  private itemsCompleted = 0;
  private completedItemIds: string[] = [];

  private spawnIndex = 0;
  private spawnCounts = new Map<string, number>();
  private currentItem: EngineItemSpec;
  private nextItem: EngineItemSpec;
  private itemProgress = 0;
  private spawnCooldownMs = 0;

  private endReason: EndReason = null;
  private failEndingId: string | null = null;

  private inputLog: InputEvent[] = [];

  constructor(config: EngineConfig) {
    if (config.itemPool.length === 0) {
      throw new Error('EngineConfig.itemPool must contain at least one item.');
    }
    this.config = config;
    this.currentItem = config.itemPool[0];
    this.nextItem = config.itemPool[0];
    this.reset(1);
    this.status = 'idle';
  }

  /** Prepares and starts a new deterministic round with the provided seed. */
  start(seed: number): EngineEvent[] {
    this.reset(seed);
    this.status = 'playing';
    return [
      {
        type: 'item_spawned',
        t: 0,
        item: this.currentItem,
        nextItem: this.nextItem,
        spawnIndex: this.spawnIndex,
      },
    ];
  }

  /** Resets to a deterministic starting state for the given seed. */
  reset(seed: number): void {
    this.seed = (seed >>> 0) || 1;
    // Separate PRNG streams ensure watcher timeline stays independent of item spawns
    this.watcherRng = new SeededRng(this.seed);
    this.itemRng = new SeededRng((this.seed ^ 0x51f15e5) >>> 0);
    this.endingRng = new SeededRng((this.seed ^ 0x9e3779b9) >>> 0);

    this.status = 'idle';
    this.elapsedMs = 0;
    this.accumulatorMs = 0;

    this.watcherState = 'work';
    this.watcherStateElapsedMs = 0;
    this.watcherStateDurationMs = rollWorkDuration(
      this.watcherRng,
      0,
      this.config.fixedStepMs,
      this.config.difficulty,
      true
    );
    this.tellVariant = this.config.tells[0]?.id ?? 'default';
    this.turnOutcome = 'look';
    this.isDoubleCheck = false;
    this.pendingDoubleCheck = false;
    this.turnNumber = 0;

    this.acting = false;
    this.actingAtLookStart = false;
    this.closeCallAwardedThisTurn = false;
    this.closeCalls = 0;

    this.triggerLevel = 0;

    this.rawScore = 0;
    this.finalScore = 0;
    this.perfectEscapeBonusApplied = false;
    this.itemsCompleted = 0;
    this.completedItemIds = [];

    this.spawnIndex = 0;
    this.spawnCounts.clear();
    this.currentItem = this.pickNextItem(true, null);
    this.recordSpawn(this.currentItem.id);
    this.nextItem = this.pickNextItem(false, this.currentItem.id);
    this.recordSpawn(this.nextItem.id);
    this.itemProgress = 0;
    this.spawnCooldownMs = 0;

    this.endReason = null;
    this.failEndingId = null;
    this.inputLog = [];
  }

  /** Sets whether the player is currently holding/acting, recording quantized input for replay. */
  setActing(nextActing: boolean): void {
    if (this.status !== 'playing') return;
    if (this.acting === nextActing) return;
    this.acting = nextActing;

    const last = this.inputLog[this.inputLog.length - 1];
    if (last && last.t === this.elapsedMs) {
      last.acting = nextActing;
    } else {
      this.inputLog.push({ t: this.elapsedMs, acting: nextActing });
    }
  }

  /** Advances simulation by real-time deltaMs using fixed-step ticks. */
  update(deltaMs: number): EngineEvent[] {
    if (this.status !== 'playing') return [];
    const clampedDelta = Math.max(0, Math.min(deltaMs, 100));
    this.accumulatorMs += clampedDelta;
    const events: EngineEvent[] = [];

    while (this.accumulatorMs >= this.config.fixedStepMs && this.status === 'playing') {
      this.accumulatorMs -= this.config.fixedStepMs;
      this.stepFixed(events);
    }

    return events;
  }

  /** Advances exactly one fixed simulation tick. Shared by live loop and server replay. */
  stepFixed(events: EngineEvent[]): void {
    if (this.status !== 'playing') return;

    const dt = this.config.fixedStepMs;
    this.elapsedMs += dt;
    this.watcherStateElapsedMs += dt;

    // 1. Optional trigger bar (e.g. chewing noise for Snack Sneak)
    const triggerCfg = this.config.triggerBar;
    if (triggerCfg?.enabled) {
      const dtSec = dt / 1000;
      if (this.acting && this.spawnCooldownMs === 0) {
        const rate = this.currentItem.triggerRatePerSec ?? 0.3;
        this.triggerLevel = Math.min(1, this.triggerLevel + rate * dtSec);
      } else {
        this.triggerLevel = Math.max(0, this.triggerLevel - triggerCfg.decayPerSec * dtSec);
      }

      if (this.watcherState === 'work' && this.triggerLevel >= triggerCfg.threshold) {
        this.triggerLevel = 0;
        events.push({ type: 'trigger_bar_alert', t: this.elapsedMs });
        this.enterTellState(events, false);
      }
    }

    // 2. Check watcher state transition
    if (this.watcherStateElapsedMs >= this.watcherStateDurationMs) {
      this.transitionWatcherState(events);
    }

    // 3. Look detection + 0.12s reaction grace & close call ("千鈞一髮")
    if (this.watcherState === 'look') {
      const inGrace = this.watcherStateElapsedMs <= this.config.reactionGraceMs;

      if (inGrace) {
        // Player was still holding as LOOK began, then released inside grace -> Close Call!
        if (this.actingAtLookStart && !this.acting && !this.closeCallAwardedThisTurn) {
          this.closeCallAwardedThisTurn = true;
          this.closeCalls += 1;
          events.push({
            type: 'close_call',
            t: this.elapsedMs,
            marginMs: Math.max(0, this.config.reactionGraceMs - this.watcherStateElapsedMs),
          });
        }
        // If player started pressing freshly DURING look (even in grace), busted immediately!
        if (!this.actingAtLookStart && this.acting) {
          this.finishRound('caught', events);
          return;
        }
      } else if (this.acting) {
        this.finishRound('caught', events);
        return;
      }
    }

    // 4. Advance spawn cooldown or item progress
    if (this.spawnCooldownMs > 0) {
      this.spawnCooldownMs = Math.max(0, this.spawnCooldownMs - dt);
    } else if (this.acting) {
      // Do not score an item at the exact timeout boundary
      if (this.elapsedMs < this.config.roundDurationMs) {
        this.itemProgress += dt / this.currentItem.pushDurationMs;
        if (this.itemProgress >= 1) {
          this.completeCurrentItem(events);
        }
      }
    }

    // 5. Check round timer expiration
    if (this.elapsedMs >= this.config.roundDurationMs && this.status === 'playing') {
      this.finishRound('timeout', events);
    }
  }

  private enterTellState(events: EngineEvent[], isDoubleCheck: boolean): void {
    const prev = this.watcherState;
    this.watcherStateElapsedMs = 0;
    this.turnNumber += 1;
    const isFirstTurn = this.turnNumber === 1;

    const rolled = rollTellCycle(
      this.watcherRng,
      this.elapsedMs,
      this.config.fixedStepMs,
      this.config.difficulty,
      this.config.tells,
      isFirstTurn,
      isDoubleCheck
    );

    this.watcherState = 'tell';
    this.watcherStateDurationMs = rolled.durationMs;
    this.turnOutcome = rolled.turnOutcome;
    this.tellVariant = rolled.tellVariant;
    this.isDoubleCheck = isDoubleCheck;

    events.push({
      type: 'watcher_state_change',
      t: this.elapsedMs,
      from: prev,
      to: 'tell',
      durationMs: rolled.durationMs,
      tellVariant: rolled.tellVariant,
      turnOutcome: rolled.turnOutcome,
      isDoubleCheck,
    });
  }

  private transitionWatcherState(events: EngineEvent[]): void {
    const prev = this.watcherState;
    const stepMs = this.config.fixedStepMs;
    const curve = this.config.difficulty;
    this.watcherStateElapsedMs = 0;

    if (prev === 'work') {
      const doDouble = this.pendingDoubleCheck;
      this.pendingDoubleCheck = false;
      this.enterTellState(events, doDouble);
      return;
    }

    if (prev === 'tell') {
      if (this.turnOutcome === 'fakeout') {
        // Fakeout: tell finishes and watcher stays facing away (back to work)
        const workDuration = rollWorkDuration(
          this.watcherRng,
          this.elapsedMs,
          stepMs,
          curve,
          false
        );
        this.watcherState = 'work';
        this.watcherStateDurationMs = workDuration;
        this.isDoubleCheck = false;
        events.push({
          type: 'watcher_state_change',
          t: this.elapsedMs,
          from: prev,
          to: 'work',
          durationMs: workDuration,
          tellVariant: this.tellVariant,
          turnOutcome: 'fakeout',
          isDoubleCheck: false,
        });
        return;
      }

      // Transition into 'turning' (0.25s safe turn animation; may become 'fake_turn' or 'look')
      const turnDuration = Math.max(stepMs, Math.round(curve.turningDurationMs / stepMs) * stepMs);
      this.watcherState = 'turning';
      this.watcherStateDurationMs = turnDuration;
      events.push({
        type: 'watcher_state_change',
        t: this.elapsedMs,
        from: prev,
        to: 'turning',
        durationMs: turnDuration,
        tellVariant: this.tellVariant,
        turnOutcome: this.turnOutcome,
        isDoubleCheck: this.isDoubleCheck,
      });
      return;
    }

    if (prev === 'turning') {
      if (this.turnOutcome === 'fake_turn') {
        // Turned halfway then immediately returns (safe!)
        const retDuration = Math.max(stepMs, Math.round(curve.returnDurationMs / stepMs) * stepMs);
        this.watcherState = 'return';
        this.watcherStateDurationMs = retDuration;
        events.push({
          type: 'watcher_state_change',
          t: this.elapsedMs,
          from: prev,
          to: 'return',
          durationMs: retDuration,
          tellVariant: this.tellVariant,
          turnOutcome: 'fake_turn',
          isDoubleCheck: false,
        });
        return;
      }

      const lookDuration = rollLookDuration(this.watcherRng, this.elapsedMs, stepMs, curve);
      this.watcherState = 'look';
      this.watcherStateDurationMs = lookDuration;
      this.actingAtLookStart = this.acting;
      this.closeCallAwardedThisTurn = false;
      events.push({
        type: 'watcher_state_change',
        t: this.elapsedMs,
        from: prev,
        to: 'look',
        durationMs: lookDuration,
        tellVariant: this.tellVariant,
        turnOutcome: 'look',
        isDoubleCheck: this.isDoubleCheck,
      });
      return;
    }

    if (prev === 'look') {
      const retDuration = Math.max(stepMs, Math.round(curve.returnDurationMs / stepMs) * stepMs);
      this.watcherState = 'return';
      this.watcherStateDurationMs = retDuration;
      events.push({
        type: 'watcher_state_change',
        t: this.elapsedMs,
        from: prev,
        to: 'return',
        durationMs: retDuration,
        tellVariant: this.tellVariant,
        turnOutcome: this.turnOutcome,
        isDoubleCheck: this.isDoubleCheck,
      });
      return;
    }

    // From 'return' -> 'work' (possibly short double-check interval in phase C!)
    const shouldDouble =
      !this.isDoubleCheck &&
      this.turnOutcome === 'look' &&
      rollShouldDoubleCheck(this.watcherRng, this.elapsedMs, curve);

    this.pendingDoubleCheck = shouldDouble;
    const workDuration = shouldDouble
      ? Math.max(stepMs, Math.round(curve.doubleCheckDelayMs / stepMs) * stepMs)
      : rollWorkDuration(this.watcherRng, this.elapsedMs, stepMs, curve, false);

    this.watcherState = 'work';
    this.watcherStateDurationMs = workDuration;
    this.isDoubleCheck = false;
    this.turnOutcome = 'look';

    events.push({
      type: 'watcher_state_change',
      t: this.elapsedMs,
      from: prev,
      to: 'work',
      durationMs: workDuration,
      tellVariant: this.tellVariant,
      turnOutcome: 'look',
      isDoubleCheck: false,
    });
  }

  private completeCurrentItem(events: EngineEvent[]): void {
    const smashed = this.currentItem;
    this.rawScore += smashed.value;
    this.finalScore = this.rawScore;
    this.itemsCompleted += 1;
    this.completedItemIds.push(smashed.id);

    events.push({
      type: 'item_completed',
      t: this.elapsedMs,
      item: smashed,
      value: smashed.value,
      totalScore: this.finalScore,
      itemsCompleted: this.itemsCompleted,
    });

    this.spawnIndex += 1;
    this.currentItem = this.nextItem;
    this.nextItem = this.pickNextItem(false, this.currentItem.id);
    this.recordSpawn(this.nextItem.id);
    this.itemProgress = 0;
    this.spawnCooldownMs = this.config.spawnCooldownMs;

    events.push({
      type: 'item_spawned',
      t: this.elapsedMs,
      item: this.currentItem,
      nextItem: this.nextItem,
      spawnIndex: this.spawnIndex,
    });
  }

  private recordSpawn(itemId: string): void {
    this.spawnCounts.set(itemId, (this.spawnCounts.get(itemId) ?? 0) + 1);
  }

  private pickNextItem(isStarter: boolean, prevItemId: string | null): EngineItemSpec {
    const pool = this.config.itemPool;

    if (isStarter && this.config.firstItemId) {
      const fixed = pool.find((item) => item.id === this.config.firstItemId);
      if (fixed) return fixed;
    }

    const eligible = pool.filter((item) => {
      const minOk = (item.minElapsedMs ?? 0) <= this.elapsedMs;
      const capOk =
        item.maxPerRound === undefined ||
        (this.spawnCounts.get(item.id) ?? 0) < item.maxPerRound;
      const notSame = pool.length <= 1 || item.id !== prevItemId;
      return minOk && capOk && notSame;
    });

    const candidates =
      eligible.length > 0
        ? eligible
        : pool.filter(
            (item) =>
              item.maxPerRound === undefined ||
              (this.spawnCounts.get(item.id) ?? 0) < item.maxPerRound
          );
    const list = candidates.length > 0 ? candidates : pool;

    let totalWeight = 0;
    for (const item of list) totalWeight += item.weight;

    let roll = this.itemRng.range(0, totalWeight);
    for (const item of list) {
      roll -= item.weight;
      if (roll <= 0) return item;
    }
    return list[list.length - 1];
  }

  private pickFailEndingId(): string | null {
    const endings = this.config.failEndings;
    if (endings.length === 0) return null;

    if (this.turnNumber <= 1 && this.config.firstTurnCaughtEndingId) {
      const fixed = endings.find((e) => e.id === this.config.firstTurnCaughtEndingId);
      if (fixed) return fixed.id;
    }

    let total = 0;
    for (const e of endings) total += e.weight;
    let roll = this.endingRng.range(0, total);
    for (const e of endings) {
      roll -= e.weight;
      if (roll <= 0) return e.id;
    }
    return endings[endings.length - 1].id;
  }

  private finishRound(reason: Exclude<EndReason, null>, events: EngineEvent[]): void {
    this.status = 'ended';
    this.endReason = reason;
    this.acting = false;

    if (reason === 'timeout' && this.config.perfectEscapeMultiplier > 1) {
      this.perfectEscapeBonusApplied = true;
      this.finalScore = Math.round(this.rawScore * this.config.perfectEscapeMultiplier);
    } else {
      this.perfectEscapeBonusApplied = false;
      this.finalScore = this.rawScore;
    }

    this.failEndingId = reason === 'caught' ? this.pickFailEndingId() : null;

    events.push({
      type: 'game_ended',
      t: this.elapsedMs,
      reason,
      rawScore: this.rawScore,
      finalScore: this.finalScore,
      itemsCompleted: this.itemsCompleted,
      failEndingId: this.failEndingId,
    });
  }

  getInputLog(): InputEvent[] {
    return this.inputLog.map((e) => ({ ...e }));
  }

  getSnapshot(): EngineSnapshot {
    const phase = getDifficultyPhase(this.elapsedMs, this.config.difficulty);
    const watcherStateProgress =
      this.watcherStateDurationMs > 0
        ? Math.min(1, this.watcherStateElapsedMs / this.watcherStateDurationMs)
        : 1;

    return {
      skinId: this.config.skinId,
      status: this.status,
      seed: this.seed,
      elapsedMs: this.elapsedMs,
      remainingMs: Math.max(0, this.config.roundDurationMs - this.elapsedMs),
      phase,
      turnNumber: this.turnNumber,
      watcherState: this.watcherState,
      watcherStateElapsedMs: this.watcherStateElapsedMs,
      watcherStateDurationMs: this.watcherStateDurationMs,
      watcherStateProgress,
      tellVariant: this.tellVariant,
      turnOutcome: this.turnOutcome,
      isDoubleCheck: this.isDoubleCheck,
      acting: this.acting,
      triggerLevel: this.triggerLevel,
      rawScore: this.rawScore,
      score: this.finalScore,
      perfectEscapeBonusApplied: this.perfectEscapeBonusApplied,
      itemsCompleted: this.itemsCompleted,
      completedItemIds: [...this.completedItemIds],
      closeCalls: this.closeCalls,
      currentItem: this.currentItem,
      nextItem: this.nextItem,
      itemProgress: Math.min(1, this.itemProgress),
      spawnCooldownMs: this.spawnCooldownMs,
      endReason: this.endReason,
      failEndingId: this.failEndingId,
    };
  }
}

/**
 * Pure deterministic replay verifier shared by frontend and Cloudflare Workers.
 */
export function replayRound(
  seed: number,
  inputs: readonly InputEvent[],
  config: EngineConfig
): ReplayResult {
  const invalid = (reason: string): ReplayResult => ({
    valid: false,
    reason,
    rawScore: 0,
    finalScore: 0,
    itemsCompleted: 0,
    completedItemIds: [],
    endReason: 'timeout',
    survivedMs: 0,
    closeCalls: 0,
    failEndingId: null,
  });

  if (!Number.isInteger(seed) || seed <= 0 || seed > 0xffffffff) {
    return invalid('invalid_seed');
  }
  if (inputs.length > 2000) {
    return invalid('too_many_inputs');
  }

  let prevT = -1;
  for (const ev of inputs) {
    if (
      typeof ev.t !== 'number' ||
      !Number.isFinite(ev.t) ||
      ev.t < 0 ||
      ev.t > config.roundDurationMs ||
      ev.t < prevT ||
      typeof ev.acting !== 'boolean'
    ) {
      return invalid('malformed_input_timeline');
    }
    prevT = ev.t;
  }

  const engine = new HideSightEngine(config);
  engine.start(seed);

  let inputIdx = 0;
  const maxSteps = Math.ceil(config.roundDurationMs / config.fixedStepMs) + 5;
  const events: EngineEvent[] = [];

  for (let step = 0; step < maxSteps; step++) {
    const snap = engine.getSnapshot();
    if (snap.status === 'ended') break;

    while (inputIdx < inputs.length && inputs[inputIdx].t <= snap.elapsedMs) {
      engine.setActing(inputs[inputIdx].acting);
      inputIdx += 1;
    }

    events.length = 0;
    engine.stepFixed(events);
  }

  const finalSnap = engine.getSnapshot();
  return {
    valid: true,
    rawScore: finalSnap.rawScore,
    finalScore: finalSnap.score,
    itemsCompleted: finalSnap.itemsCompleted,
    completedItemIds: finalSnap.completedItemIds,
    endReason: finalSnap.endReason ?? 'timeout',
    survivedMs: finalSnap.elapsedMs,
    closeCalls: finalSnap.closeCalls,
    failEndingId: finalSnap.failEndingId,
  };
}
