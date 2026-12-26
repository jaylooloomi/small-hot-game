import { EngineConfig, InputEvent, replayRound } from '../src/engine';
import { CAT_ENGINE_CONFIG } from '../src/skins/cat/tuning';
import { SNACK_ENGINE_CONFIG } from '../src/skins/snack/tuning';

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  run(): Promise<unknown>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

export interface Env {
  /** Cloudflare D1 database binding (see worker/schema.sql & worker/wrangler.toml). */
  DB?: D1DatabaseLike;
  /**
   * Comma-separated list of allowed Origin URLs (e.g. "https://pawty.example.com,http://localhost:5173").
   * When set, requests with a non-matching Origin header are rejected with 403.
   */
  ALLOWED_ORIGINS?: string;
}

/** Percentile is only returned once this many runs (including the current one) exist for the skin. */
export const REAL_PERCENTILE_MIN_RUNS = 1000;
/** A country average is only returned once this many runs from that country exist for the skin. */
export const COUNTRY_AVERAGE_MIN_RUNS = 20;
/** Countries that get a regional average on the result page. */
export const BENCHMARK_COUNTRIES = ['TW', 'JP', 'US'] as const;
/** Anonymous analytics events accepted by POST /api/event (no PII fields are accepted). */
export const TRACKED_EVENTS = [
  'round_start',
  'round_end',
  'share_copy',
  'share_card_download',
  'locale_change',
] as const;
export type TrackedEvent = (typeof TRACKED_EVENTS)[number];
const SHARE_EVENTS: readonly TrackedEvent[] = ['share_copy', 'share_card_download'];
/** Client-generated random ID (UUID-like). Never an account, email or IP. */
const ANON_ID_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

interface ScoreRequestBody {
  skinId?: string;
  seed?: number;
  inputs?: InputEvent[];
  anonId?: string;
}

interface EventRequestBody {
  event?: string;
  anonId?: string;
  skinId?: string;
}

const SKIN_CONFIGS: Record<string, { config: EngineConfig }> = {
  cat: { config: CAT_ENGINE_CONFIG },
  snack: { config: SNACK_ENGINE_CONFIG },
};

export function isOriginAllowed(origin: string | null, allowedOriginsEnv?: string): boolean {
  if (!allowedOriginsEnv || allowedOriginsEnv.trim() === '') return true;
  if (!origin) return false;
  const allowlist = allowedOriginsEnv
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return allowlist.includes(origin);
}

function buildHeaders(origin: string | null, allowedOriginsEnv?: string): Record<string, string> {
  const allowOrigin =
    allowedOriginsEnv && allowedOriginsEnv.trim() !== ''
      ? origin && isOriginAllowed(origin, allowedOriginsEnv)
        ? origin
        : 'null'
      : origin || '*';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
    'Content-Type': 'application/json; charset=utf-8',
  };
}

function jsonResponse(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

/** Returns a valid anonymous ID or null (anything else is dropped rather than stored). */
export function sanitizeAnonId(value: unknown): string | null {
  return typeof value === 'string' && ANON_ID_PATTERN.test(value) ? value : null;
}

/**
 * Real percentile: share of runs (among all runs of the skin, this one included) with a
 * strictly lower score, rounded DOWN to a whole percent. Returns null until
 * REAL_PERCENTILE_MIN_RUNS runs exist, so no estimate is ever published.
 *
 * - Not clamped to 1..99: 0 means "no run scored lower" (lowest or tied-lowest), shown honestly.
 * - Rounded down with integer math, so the value never claims more than the data supports
 *   and 100 can never appear (a tie with everyone is 0, not 100).
 */
export function computeRealPercentile(lowerCount: number, totalRuns: number): number | null {
  if (totalRuns < REAL_PERCENTILE_MIN_RUNS) return null;
  const lower = Math.min(Math.max(0, Math.floor(lowerCount)), totalRuns - 1);
  return Math.floor((lower * 100) / totalRuns);
}

export async function handleWorkerRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const headers = buildHeaders(origin, env.ALLOWED_ORIGINS);

  if (request.method === 'OPTIONS') {
    if (!isOriginAllowed(origin, env.ALLOWED_ORIGINS)) {
      return jsonResponse({ error: 'origin_not_allowed' }, 403, headers);
    }
    return new Response(null, { status: 204, headers });
  }

  if (url.pathname === '/api/health' && request.method === 'GET') {
    return jsonResponse({ ok: true, skins: Object.keys(SKIN_CONFIGS) }, 200, headers);
  }

  if (url.pathname === '/api/stats' && request.method === 'GET') {
    if (!isOriginAllowed(origin, env.ALLOWED_ORIGINS)) {
      return jsonResponse({ error: 'origin_not_allowed' }, 403, headers);
    }
    return handleStats(env, headers);
  }

  if (url.pathname === '/api/event' && request.method === 'POST') {
    if (!isOriginAllowed(origin, env.ALLOWED_ORIGINS)) {
      return jsonResponse({ error: 'origin_not_allowed' }, 403, headers);
    }
    return handleEvent(request, env, headers);
  }

  if (url.pathname !== '/api/score' || request.method !== 'POST') {
    return jsonResponse({ error: 'not_found' }, 404, headers);
  }

  if (!isOriginAllowed(origin, env.ALLOWED_ORIGINS)) {
    return jsonResponse({ error: 'origin_not_allowed' }, 403, headers);
  }

  let body: ScoreRequestBody;
  try {
    body = (await request.json()) as ScoreRequestBody;
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400, headers);
  }

  const skinId = typeof body.skinId === 'string' ? body.skinId : 'cat';
  const skinEntry = SKIN_CONFIGS[skinId];
  if (!skinEntry || typeof body.seed !== 'number' || !Array.isArray(body.inputs)) {
    return jsonResponse({ error: 'invalid_payload' }, 400, headers);
  }

  // Authoritative server-side replay verification using the shared HideSightEngine.
  const replay = replayRound(body.seed, body.inputs, skinEntry.config);
  if (!replay.valid) {
    return jsonResponse({ verified: false, reason: replay.reason ?? 'invalid_replay' }, 400, headers);
  }

  const country = (request as Request & { cf?: { country?: string } }).cf?.country || 'UNKNOWN';
  const anonId = sanitizeAnonId(body.anonId);
  let percentile: number | null = null;
  let countryAverages: Record<string, number> = {};

  if (env.DB) {
    // Store first so the thresholds count the current run too (1,000th run unlocks the percentile).
    await env.DB.prepare(
      `INSERT INTO runs (skin_id, seed, score, items_completed, end_reason, close_calls, country, anon_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        skinId,
        body.seed,
        replay.finalScore,
        replay.itemsCompleted,
        replay.endReason,
        replay.closeCalls,
        country,
        anonId
      )
      .run();

    const countRow = await env.DB.prepare('SELECT COUNT(*) AS total FROM runs WHERE skin_id = ?')
      .bind(skinId)
      .first<{ total: number }>();
    const totalRuns = Number(countRow?.total ?? 0);

    if (totalRuns >= REAL_PERCENTILE_MIN_RUNS) {
      const lowerRow = await env.DB.prepare(
        'SELECT COUNT(*) AS lowerCount FROM runs WHERE skin_id = ? AND score < ?'
      )
        .bind(skinId, replay.finalScore)
        .first<{ lowerCount: number }>();
      percentile = computeRealPercentile(Number(lowerRow?.lowerCount ?? 0), totalRuns);
    }

    const avgRows = await env.DB.prepare(
      `SELECT country, AVG(score) AS avgScore, COUNT(*) AS cnt
       FROM runs
       WHERE skin_id = ? AND country IN ('TW', 'JP', 'US')
       GROUP BY country`
    )
      .bind(skinId)
      .all<{ country: string; avgScore: number; cnt: number }>();

    countryAverages = {};
    for (const row of avgRows.results) {
      if (Number(row.cnt) >= COUNTRY_AVERAGE_MIN_RUNS) {
        countryAverages[row.country] = Math.round(Number(row.avgScore));
      }
    }
  }

  return jsonResponse(
    {
      verified: true,
      skinId,
      score: replay.finalScore,
      rawScore: replay.rawScore,
      itemsCompleted: replay.itemsCompleted,
      endReason: replay.endReason,
      closeCalls: replay.closeCalls,
      percentile,
      percentileMode: percentile === null ? 'none' : 'real',
      countryAverages,
    },
    200,
    headers
  );
}

async function handleEvent(request: Request, env: Env, headers: Record<string, string>): Promise<Response> {
  let body: EventRequestBody;
  try {
    body = (await request.json()) as EventRequestBody;
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400, headers);
  }

  const name = (TRACKED_EVENTS as readonly string[]).includes(body.event ?? '') ? body.event : null;
  const anonId = sanitizeAnonId(body.anonId);
  if (!name || !anonId) {
    return jsonResponse({ error: 'invalid_event' }, 400, headers);
  }
  const skinId = typeof body.skinId === 'string' && SKIN_CONFIGS[body.skinId] ? body.skinId : null;

  if (!env.DB) {
    return jsonResponse({ error: 'stats_unavailable' }, 503, headers);
  }
  await env.DB.prepare('INSERT INTO events (name, anon_id, skin_id) VALUES (?, ?, ?)')
    .bind(name, anonId, skinId)
    .run();
  return new Response(null, { status: 204, headers });
}

async function handleStats(env: Env, headers: Record<string, string>): Promise<Response> {
  if (!env.DB) {
    return jsonResponse({ error: 'stats_unavailable' }, 503, headers);
  }

  const runRow = await env.DB.prepare(
    `SELECT COUNT(*) AS totalRounds,
            SUM(CASE WHEN anon_id IS NOT NULL THEN 1 ELSE 0 END) AS linkedRounds,
            COUNT(DISTINCT anon_id) AS players
     FROM runs`
  ).first<{ totalRounds: number; linkedRounds: number; players: number }>();
  const totalRounds = Number(runRow?.totalRounds ?? 0);
  const linkedRounds = Number(runRow?.linkedRounds ?? 0);
  const players = Number(runRow?.players ?? 0);

  const shareRows = await env.DB.prepare(
    `SELECT name, COUNT(*) AS cnt FROM events WHERE name IN (?, ?) GROUP BY name`
  )
    .bind(...SHARE_EVENTS)
    .all<{ name: string; cnt: number }>();
  const shareCounts: Record<string, number> = {};
  for (const row of shareRows.results) shareCounts[row.name] = Number(row.cnt);
  const copy = shareCounts.share_copy ?? 0;
  const cardDownload = shareCounts.share_card_download ?? 0;

  return jsonResponse(
    {
      totalRounds,
      players,
      avgRoundsPerPlayer: players > 0 ? Math.round((linkedRounds / players) * 100) / 100 : 0,
      shares: { copy, cardDownload, total: copy + cardDownload },
    },
    200,
    headers
  );
}

export default {
  fetch: handleWorkerRequest,
};
