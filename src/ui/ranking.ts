import { InputEvent, replayRound } from '../engine';
import { SkinId } from '../i18n/locales';
import { GameSkinDefinition } from '../skins/types';
import { getAnonId } from './analytics';

/**
 * The percentile to DISPLAY. Real values below 1 (0 = nobody scored lower yet) are not shown as
 * "beats 0%"; callers fall back to the personal best instead. Returns null when nothing should be shown.
 */
export function displayPercentile(percentile: number | null | undefined): number | null {
  return typeof percentile === 'number' && percentile >= 1 ? percentile : null;
}

export interface RankingResponse {
  verified: boolean;
  verifiedScore: number;
  /**
   * Real global percentile. `null` until the skin has at least 1,000 runs, so the UI
   * falls back to showing the personal best. An estimate is never returned.
   */
  percentile: number | null;
  /**
   * Real regional averages only: country code -> average score. A country is present only
   * after it has at least 20 runs. Missing keys mean "not enough data yet".
   */
  countryAverages: Partial<Record<string, number>>;
  isNewBest: boolean;
  isNewEnding: boolean;
  personalBest: number;
  totalRoundsPlayed: number;
  collectedEndings: string[];
}

/**
 * Legacy log-normal curve kept only for offline comparison tests. It is NOT used for any
 * displayed value (see docs/status.md: 排名只用真實資料).
 */
export function estimateGlobalPercentile(score: number, medianScore = 25_000): number {
  if (score <= 0) return 1;
  const safeMedian = Math.max(1, medianScore);
  const ratio = score / safeMedian;
  const z = Math.log(ratio) / 1.05;
  // Standard logistic approximation to normal CDF
  const cdf = 1 / (1 + Math.exp(-1.7 * z));
  return Math.max(1, Math.min(99, Math.round(cdf * 100)));
}

function storageKeys(skinId: SkinId) {
  return {
    best: `dlb_${skinId}_best_score`,
    rounds: `dlb_${skinId}_rounds_played`,
    endings: `dlb_${skinId}_collected_endings`,
  };
}

export function getPersonalBest(skinId: SkinId): number {
  if (typeof window === 'undefined') return 0;
  return Number(window.localStorage.getItem(storageKeys(skinId).best) || '0') || 0;
}

export function getCollectedEndings(skinId: SkinId): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKeys(skinId).endings) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function recordLocalStats(
  skinId: SkinId,
  score: number,
  endingKey: string | null
): {
  isNewBest: boolean;
  isNewEnding: boolean;
  personalBest: number;
  totalRoundsPlayed: number;
  collectedEndings: string[];
} {
  if (typeof window === 'undefined') {
    return {
      isNewBest: false,
      isNewEnding: Boolean(endingKey),
      personalBest: score,
      totalRoundsPlayed: 1,
      collectedEndings: endingKey ? [endingKey] : [],
    };
  }

  const keys = storageKeys(skinId);
  const prevBest = getPersonalBest(skinId);
  const isNewBest = score > prevBest && score > 0;
  const personalBest = Math.max(prevBest, score);
  window.localStorage.setItem(keys.best, String(personalBest));

  const rounds = (Number(window.localStorage.getItem(keys.rounds) || '0') || 0) + 1;
  window.localStorage.setItem(keys.rounds, String(rounds));

  const endings = getCollectedEndings(skinId);
  let isNewEnding = false;
  if (endingKey && !endings.includes(endingKey)) {
    endings.push(endingKey);
    isNewEnding = true;
    window.localStorage.setItem(keys.endings, JSON.stringify(endings));
  }

  return {
    isNewBest,
    isNewEnding,
    personalBest,
    totalRoundsPlayed: rounds,
    collectedEndings: endings,
  };
}

/**
 * Verifies the round via shared deterministic replayRound(), submits it (with the anonymous
 * random ID) to the ranking API when one is configured, and falls back to local-only results
 * without any percentile or regional average when the API is unavailable.
 */
export async function submitRoundAndRank(params: {
  skin: GameSkinDefinition;
  seed: number;
  inputs: InputEvent[];
  endingKey: string | null;
}): Promise<RankingResponse> {
  const { skin, seed, inputs, endingKey } = params;
  const localReplay = replayRound(seed, inputs, skin.engineConfig);
  const authoritativeScore = localReplay.valid ? localReplay.finalScore : 0;
  const localStats = recordLocalStats(skin.id, authoritativeScore, endingKey);

  const apiBase = (import.meta.env?.VITE_RANKING_API as string | undefined) || '';
  if (apiBase) {
    try {
      const res = await fetch(`${apiBase.replace(/\/$/, '')}/api/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skinId: skin.id,
          seed,
          inputs,
          anonId: getAnonId(),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          verified: boolean;
          score: number;
          percentile?: number | null;
          countryAverages?: Record<string, number>;
        };
        return {
          verified: data.verified,
          verifiedScore: data.score,
          percentile: typeof data.percentile === 'number' ? data.percentile : null,
          countryAverages: data.countryAverages ?? {},
          ...localStats,
        };
      }
    } catch {
      // Offline / local dev fallback
    }
  }

  return {
    verified: localReplay.valid,
    verifiedScore: authoritativeScore,
    percentile: null,
    countryAverages: {},
    ...localStats,
  };
}
