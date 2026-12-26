import { describe, expect, it } from 'vitest';
import {
  EngineEvent,
  HideSightEngine,
  WatcherState,
  evaluateDifficultyAt,
  replayRound,
} from './index';
import { CAT_DIFFICULTY, CAT_ENGINE_CONFIG } from '../skins/cat/tuning';
import { SNACK_ENGINE_CONFIG } from '../skins/snack/tuning';

describe('HideSightEngine — State Machine, Difficulty & Scoring', () => {
  it('progresses through full 5-state watcher cycle (work -> tell -> turning -> look -> return -> work)', () => {
    const engine = new HideSightEngine(CAT_ENGINE_CONFIG);
    engine.start(42);

    const seenTransitions: WatcherState[] = [engine.getSnapshot().watcherState];
    for (let i = 0; i < 800; i++) {
      const evs = engine.update(10);
      for (const ev of evs) {
        if (ev.type === 'watcher_state_change') {
          seenTransitions.push(ev.to);
        }
      }
      if (seenTransitions.length >= 6) break;
    }

    expect(seenTransitions.slice(0, 6)).toEqual([
      'work',
      'tell',
      'turning',
      'look',
      'return',
      'work',
    ]);
  });

  it('produces different watcher timings across seeds and ramps difficulty from Phase A to Phase C', () => {
    const collectFirstPostIntroTell = (seed: number): number[] => {
      const eng = new HideSightEngine(CAT_ENGINE_CONFIG);
      eng.start(seed);
      const tellTimes: number[] = [];
      for (let i = 0; i < 2000; i++) {
        const evs = eng.update(10);
        for (const ev of evs) {
          if (ev.type === 'watcher_state_change' && ev.to === 'tell') {
            tellTimes.push(ev.t);
          }
        }
      }
      return tellTimes;
    };

    const runA = collectFirstPostIntroTell(1001);
    const runB = collectFirstPostIntroTell(2002);
    // First turn is fixed at 3,000ms intro, subsequent turns vary randomly by seed
    expect(runA[0]).toBe(3_000);
    expect(runB[0]).toBe(3_000);
    expect(runA).not.toEqual(runB);

    const phaseA = evaluateDifficultyAt(10_000, CAT_DIFFICULTY);
    const midBlend = evaluateDifficultyAt(21_500, CAT_DIFFICULTY);
    const phaseC = evaluateDifficultyAt(50_000, CAT_DIFFICULTY);
    expect(phaseA.tellMaxMs).toBeGreaterThan(midBlend.tellMaxMs);
    expect(midBlend.tellMaxMs).toBeGreaterThan(phaseC.tellMaxMs);
    expect(phaseC.fakeoutChance).toBeGreaterThan(phaseA.fakeoutChance);
    expect(phaseC.doubleCheckChance).toBeGreaterThan(0);
  });

  it('scores fixed starter mug during safe intro and awards Close Call when releasing within 120ms grace', () => {
    const engine = new HideSightEngine(CAT_ENGINE_CONFIG);
    engine.start(77);
    expect(engine.getSnapshot().currentItem.id).toBe('mug');

    engine.setActing(true);
    let closeCalls = 0;

    // Push through intro and hold until 40ms into LOOK, then release inside 120ms grace!
    for (let i = 0; i < 600; i++) {
      const snap = engine.getSnapshot();
      if (snap.watcherState === 'look' && snap.watcherStateElapsedMs >= 40) {
        engine.setActing(false);
      }
      const evs = engine.update(10);
      for (const ev of evs) {
        if (ev.type === 'close_call') closeCalls += 1;
      }
    }

    const snap = engine.getSnapshot();
    expect(snap.status).toBe('playing');
    expect(snap.itemsCompleted).toBeGreaterThanOrEqual(1);
    expect(snap.score).toBeGreaterThanOrEqual(300);
    expect(closeCalls).toBe(1);
    expect(snap.closeCalls).toBe(1);
  });

  it('catches player holding past 120ms look grace and assigns fixed first-turn ending #1', () => {
    const engine = new HideSightEngine(CAT_ENGINE_CONFIG);
    engine.start(99);
    engine.setActing(true);

    for (let i = 0; i < 1000; i++) {
      engine.update(10);
      if (engine.getSnapshot().status === 'ended') break;
    }

    const snap = engine.getSnapshot();
    expect(snap.status).toBe('ended');
    expect(snap.endReason).toBe('caught');
    expect(snap.failEndingId).toBe('caught_red_pawed');
  });

  it('applies 1.5x perfect escape multiplier on 60s survival and matches replayRound bit-for-bit', () => {
    const seed = 20261225;
    const engine = new HideSightEngine(CAT_ENGINE_CONFIG);
    engine.start(seed);

    for (let i = 0; i < 6500; i++) {
      const snap = engine.getSnapshot();
      if (snap.status === 'ended') break;
      const safeToAct = snap.watcherState === 'work' || snap.watcherState === 'return';
      engine.setActing(safeToAct);
      engine.update(10);
    }

    const liveSnap = engine.getSnapshot();
    expect(liveSnap.status).toBe('ended');
    expect(liveSnap.endReason).toBe('timeout');
    expect(liveSnap.perfectEscapeBonusApplied).toBe(true);
    expect(liveSnap.score).toBe(Math.round(liveSnap.rawScore * 1.5));

    const replay = replayRound(seed, engine.getInputLog(), CAT_ENGINE_CONFIG);
    expect(replay.valid).toBe(true);
    expect(replay.finalScore).toBe(liveSnap.score);
    expect(replay.rawScore).toBe(liveSnap.rawScore);
    expect(replay.itemsCompleted).toBe(liveSnap.itemsCompleted);
    expect(replay.completedItemIds).toEqual(liveSnap.completedItemIds);
    expect(replay.endReason).toBe('timeout');
  });

  it('runs Snack Sneak skin config (teacher + snacks + chewing noise trigger bar) with zero engine edits', () => {
    const engine = new HideSightEngine(SNACK_ENGINE_CONFIG);
    engine.start(314159);
    expect(engine.getSnapshot().skinId).toBe('snack');
    expect(engine.getSnapshot().currentItem.id).toBe('gummy');

    const events: EngineEvent[] = [];
    for (let i = 0; i < 6500; i++) {
      const snap = engine.getSnapshot();
      if (snap.status === 'ended') break;
      // Eat only when teacher faces board and noise is below 85% (or test loud eating!)
      const safeToEat = snap.watcherState === 'work' || snap.watcherState === 'return';
      engine.setActing(safeToEat);
      events.push(...engine.update(10));
    }

    const finalSnap = engine.getSnapshot();
    expect(finalSnap.status).toBe('ended');
    expect(finalSnap.itemsCompleted).toBeGreaterThan(5);
    expect(events.some((e) => e.type === 'trigger_bar_alert')).toBe(true);

    const replay = replayRound(314159, engine.getInputLog(), SNACK_ENGINE_CONFIG);
    expect(replay.valid).toBe(true);
    expect(replay.finalScore).toBe(finalSnap.score);
  });

  it('rejects malformed or out-of-order replay payloads', () => {
    expect(replayRound(-1, [], CAT_ENGINE_CONFIG).valid).toBe(false);
    expect(
      replayRound(
        123,
        [
          { t: 800, acting: true },
          { t: 400, acting: false },
        ],
        CAT_ENGINE_CONFIG
      ).valid
    ).toBe(false);
  });
});
