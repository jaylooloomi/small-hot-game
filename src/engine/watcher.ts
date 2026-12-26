import { SeededRng } from './prng';
import {
  DifficultyCurveConfig,
  PhaseDifficultySpec,
  TellSpec,
  TurnOutcome,
} from './types';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function blendSpec(
  from: PhaseDifficultySpec,
  to: PhaseDifficultySpec,
  t: number
): PhaseDifficultySpec {
  const k = Math.max(0, Math.min(1, t));
  return {
    workMinMs: lerp(from.workMinMs, to.workMinMs, k),
    workMaxMs: lerp(from.workMaxMs, to.workMaxMs, k),
    tellMinMs: lerp(from.tellMinMs, to.tellMinMs, k),
    tellMaxMs: lerp(from.tellMaxMs, to.tellMaxMs, k),
    lookMinMs: lerp(from.lookMinMs, to.lookMinMs, k),
    lookMaxMs: lerp(from.lookMaxMs, to.lookMaxMs, k),
    fakeoutChance: lerp(from.fakeoutChance, to.fakeoutChance, k),
    fakeTurnChance: lerp(from.fakeTurnChance, to.fakeTurnChance, k),
    doubleCheckChance: lerp(from.doubleCheckChance, to.doubleCheckChance, k),
  };
}

export function getDifficultyPhase(
  elapsedMs: number,
  curve: DifficultyCurveConfig
): 1 | 2 | 3 {
  if (elapsedMs < curve.phaseABoundaryMs) return 1;
  if (elapsedMs < curve.phaseBBoundaryMs) return 2;
  return 3;
}

/**
 * Evaluates difficulty parameters at elapsedMs with smooth linear interpolation across
 * phase boundaries (default 3s blend window) so pacing never feels jarring.
 */
export function evaluateDifficultyAt(
  elapsedMs: number,
  curve: DifficultyCurveConfig
): PhaseDifficultySpec {
  const blend = Math.max(0, curve.transitionBlendMs);
  const aEnd = curve.phaseABoundaryMs;
  const bEnd = curve.phaseBBoundaryMs;

  if (elapsedMs < aEnd) {
    return curve.phaseA;
  }
  if (blend > 0 && elapsedMs < aEnd + blend) {
    return blendSpec(curve.phaseA, curve.phaseB, (elapsedMs - aEnd) / blend);
  }
  if (elapsedMs < bEnd) {
    return curve.phaseB;
  }
  if (blend > 0 && elapsedMs < bEnd + blend) {
    return blendSpec(curve.phaseB, curve.phaseC, (elapsedMs - bEnd) / blend);
  }
  return curve.phaseC;
}

export function rollWorkDuration(
  rng: SeededRng,
  elapsedMs: number,
  stepMs: number,
  curve: DifficultyCurveConfig,
  isFirstWindow: boolean
): number {
  if (isFirstWindow) {
    return Math.max(stepMs, Math.round(curve.introSafeMs / stepMs) * stepMs);
  }
  const spec = evaluateDifficultyAt(elapsedMs, curve);
  return rng.quantizedRange(spec.workMinMs, spec.workMaxMs, stepMs);
}

export function rollTellCycle(
  rng: SeededRng,
  elapsedMs: number,
  stepMs: number,
  curve: DifficultyCurveConfig,
  tells: readonly TellSpec[],
  isFirstTurn: boolean,
  isDoubleCheck: boolean
): { durationMs: number; turnOutcome: TurnOutcome; tellVariant: string } {
  const phase = getDifficultyPhase(elapsedMs, curve);
  const spec = evaluateDifficultyAt(elapsedMs, curve);

  // Pick tell variant for this phase
  let tellVariant = tells[0]?.id ?? 'default';
  if (isDoubleCheck) {
    const dc = tells.find((t) => t.isDoubleCheckOnly);
    if (dc) {
      tellVariant = dc.id;
    }
  } else {
    const eligible = tells.filter(
      (t) => !t.isDoubleCheckOnly && t.phases.includes(phase)
    );
    const pool = eligible.length > 0 ? eligible : tells;
    if (pool.length > 0) {
      tellVariant = pool[rng.int(0, pool.length - 1)].id;
    }
  }

  if (isFirstTurn) {
    return {
      durationMs: Math.max(curve.minTellMs, Math.round(curve.introTellMs / stepMs) * stepMs),
      turnOutcome: 'look',
      tellVariant,
    };
  }

  if (isDoubleCheck) {
    return {
      durationMs: Math.max(
        curve.minTellMs,
        Math.round(curve.doubleCheckTellMs / stepMs) * stepMs
      ),
      turnOutcome: 'look',
      tellVariant,
    };
  }

  const rawDuration = rng.quantizedRange(spec.tellMinMs, spec.tellMaxMs, stepMs);
  const durationMs = Math.max(curve.minTellMs, rawDuration);

  const roll = rng.next();
  let turnOutcome: TurnOutcome = 'look';
  if (roll < spec.fakeoutChance) {
    turnOutcome = 'fakeout';
  } else if (roll < spec.fakeoutChance + spec.fakeTurnChance) {
    turnOutcome = 'fake_turn';
  }

  return { durationMs, turnOutcome, tellVariant };
}

export function rollLookDuration(
  rng: SeededRng,
  elapsedMs: number,
  stepMs: number,
  curve: DifficultyCurveConfig
): number {
  const spec = evaluateDifficultyAt(elapsedMs, curve);
  return rng.quantizedRange(spec.lookMinMs, spec.lookMaxMs, stepMs);
}

export function rollShouldDoubleCheck(
  rng: SeededRng,
  elapsedMs: number,
  curve: DifficultyCurveConfig
): boolean {
  const spec = evaluateDifficultyAt(elapsedMs, curve);
  return spec.doubleCheckChance > 0 && rng.next() < spec.doubleCheckChance;
}
