import { EngineConfig, InputEvent, replayRound } from '../src/engine';
import { CAT_ENGINE_CONFIG } from '../src/skins/cat/tuning';
import { SNACK_ENGINE_CONFIG } from '../src/skins/snack/tuning';
import { estimateGlobalPercentile } from '../src/ui/ranking';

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

interface ScoreRequestBody {
  skinId?: string;
  seed?: number;
  inputs?: InputEvent[];
}

const SKIN_CONFIGS: Record<string, { config: EngineConfig; median: number; defaults: Record<string, number> }> = {
  cat: {
    config: CAT_ENGINE_CONFIG,
    median: 25_000,
    defaults: { TW: 21_000, JP: 24_500, US: 19_200 },
  },
  snack: {
    config: SNACK_ENGINE_CONFIG,
    median: 22,
    defaults: { TW: 20, JP: 22, US: 18 },
  },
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

export async function handleWorkerRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const headers = buildHeaders(origin, env.ALLOWED_ORIGINS);

  if (request.method === 'OPTIONS') {
    if (!isOriginAllowed(origin, env.ALLOWED_ORIGINS)) {
      return new Response(JSON.stringify({ error: 'origin_not_allowed' }), { status: 403, headers });
    }
    return new Response(null, { status: 204, headers });
  }

  if (url.pathname === '/api/health' && request.method === 'GET') {
    return new Response(JSON.stringify({ ok: true, skins: Object.keys(SKIN_CONFIGS) }), {
      status: 200,
      headers,
    });
  }

  if (url.pathname !== '/api/score' || request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'not_found' }), { status: 404, headers });
  }

  if (!isOriginAllowed(origin, env.ALLOWED_ORIGINS)) {
    return new Response(JSON.stringify({ error: 'origin_not_allowed' }), { status: 403, headers });
  }

  let body: ScoreRequestBody;
  try {
    body = (await request.json()) as ScoreRequestBody;
  } catch {
    return new Response(JSON.stringify({ error: 'invalid_json' }), { status: 400, headers });
  }

  const skinId = typeof body.skinId === 'string' ? body.skinId : 'cat';
  const skinEntry = SKIN_CONFIGS[skinId];
  if (!skinEntry || typeof body.seed !== 'number' || !Array.isArray(body.inputs)) {
    return new Response(JSON.stringify({ error: 'invalid_payload' }), { status: 400, headers });
  }

  // Authoritative server-side replay verification using the shared HideSightEngine!
  const replay = replayRound(body.seed, body.inputs, skinEntry.config);
  if (!replay.valid) {
    return new Response(
      JSON.stringify({ verified: false, reason: replay.reason ?? 'invalid_replay' }),
      { status: 400, headers }
    );
  }

  const country = (request as Request & { cf?: { country?: string } }).cf?.country || 'UNKNOWN';
  let percentile = estimateGlobalPercentile(replay.finalScore, skinEntry.median);
  let percentileMode: 'estimated' | 'real' = 'estimated';
  const countryAverages: Record<string, number> = { ...skinEntry.defaults };

  if (env.DB) {
    // Check total run count: switch from estimated to real stats once >= 1,000 runs (game-spec-cat.md §0)
    const countRow = await env.DB.prepare('SELECT COUNT(*) as total FROM runs WHERE skin_id = ?')
      .bind(skinId)
      .first<{ total: number }>();
    const totalRuns = Number(countRow?.total ?? 0);

    if (totalRuns >= 1000) {
      const lowerRow = await env.DB.prepare(
        'SELECT COUNT(*) as lowerCount FROM runs WHERE skin_id = ? AND score < ?'
      )
        .bind(skinId, replay.finalScore)
        .first<{ lowerCount: number }>();
      const lower = Number(lowerRow?.lowerCount ?? 0);
      percentile = Math.max(1, Math.min(99, Math.round((lower / totalRuns) * 100)));
      percentileMode = 'real';
    }

    await env.DB.prepare(
      `INSERT INTO runs (skin_id, seed, score, items_completed, end_reason, close_calls, country, percentile_mode)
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
        percentileMode
      )
      .run();

    const avgRows = await env.DB.prepare(
      `SELECT country, AVG(score) as avgScore, COUNT(*) as cnt
       FROM runs
       WHERE skin_id = ? AND country IN ('TW', 'JP', 'US')
       GROUP BY country`
    )
      .bind(skinId)
      .all<{ country: string; avgScore: number; cnt: number }>();

    for (const row of avgRows.results) {
      if (row.cnt >= 20) {
        countryAverages[row.country] = Math.round(row.avgScore);
      }
    }
  }

  return new Response(
    JSON.stringify({
      verified: true,
      skinId,
      score: replay.finalScore,
      rawScore: replay.rawScore,
      itemsCompleted: replay.itemsCompleted,
      endReason: replay.endReason,
      closeCalls: replay.closeCalls,
      percentile,
      countryAverages,
    }),
    { status: 200, headers }
  );
}

export default {
  fetch: handleWorkerRequest,
};
