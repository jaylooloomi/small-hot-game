import type { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  COUNTRY_AVERAGE_MIN_RUNS,
  type Env,
  REAL_PERCENTILE_MIN_RUNS,
  computeRealPercentile,
  handleWorkerRequest,
  sanitizeAnonId,
} from './index';
import { createSqliteD1, openTestDatabase } from './testing/sqliteD1';

const SCHEMA = readFileSync(resolve(__dirname, 'schema.sql'), 'utf8');
const ORIGIN = 'https://game.example.test';
const ANON_A = 'a1b2c3d4e5f60718293a';
const ANON_B = 'ffff0000eeee1111dddd';

function setup() {
  const db: DatabaseSync = openTestDatabase(SCHEMA);
  return { db, env: { DB: createSqliteD1(db), ALLOWED_ORIGINS: '' } };
}

/** Inserts `count` historical runs directly, so boundary tests need no per-run replay cost. */
function seedRuns(db: DatabaseSync, count: number, opts: { country?: string; score?: number; skinId?: string } = {}) {
  const stmt = db.prepare(
    `INSERT INTO runs (skin_id, seed, score, items_completed, end_reason, close_calls, country, anon_id)
     VALUES (?, 1, ?, 1, 'timeout', 0, ?, NULL)`
  );
  db.exec('BEGIN');
  for (let i = 0; i < count; i += 1) {
    stmt.run(opts.skinId ?? 'cat', opts.score ?? 0, opts.country ?? 'UNKNOWN');
  }
  db.exec('COMMIT');
}

async function postScore(
  env: Env,
  body: Record<string, unknown> = {},
  country = 'TW'
) {
  const request = new Request(`${ORIGIN}/api/score`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
    body: JSON.stringify({ skinId: 'cat', seed: 42, inputs: [], ...body }),
  });
  Object.assign(request, { cf: { country } });
  const res = await handleWorkerRequest(request, env);
  return { status: res.status, json: (await res.json()) as Record<string, any> };
}

async function postEvent(env: Env, body: Record<string, unknown>) {
  const res = await handleWorkerRequest(
    new Request(`${ORIGIN}/api/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
      body: JSON.stringify(body),
    }),
    env
  );
  return res;
}

async function getStats(env: Env) {
  const res = await handleWorkerRequest(new Request(`${ORIGIN}/api/stats`, { headers: { Origin: ORIGIN } }), env);
  return { status: res.status, json: (await res.json()) as Record<string, any> };
}

describe('real percentile threshold (全體滿 1,000 局才回傳真實百分比)', () => {
  it('pure rule: 999 runs gives null, 1000 runs gives a real value', () => {
    expect(REAL_PERCENTILE_MIN_RUNS).toBe(1000);
    expect(computeRealPercentile(500, 999)).toBeNull();
    expect(computeRealPercentile(500, 1000)).toBe(50);
  });

  it('endpoint: 999 total runs (998 history + this one) returns no percentile', async () => {
    const { db, env } = setup();
    seedRuns(db, 998);
    const { status, json } = await postScore(env);
    expect(status).toBe(200);
    expect(json.percentile).toBeNull();
    expect(json.percentileMode).toBe('none');
  });

  it('endpoint: 1000 total runs (999 history + this one) returns a real percentile', async () => {
    const { db, env } = setup();
    seedRuns(db, 999);
    const { json } = await postScore(env);
    expect(typeof json.percentile).toBe('number');
    expect(json.percentile).toBeGreaterThanOrEqual(1);
    expect(json.percentile).toBeLessThanOrEqual(99);
    expect(json.percentileMode).toBe('real');
  });

  it('a fresh database never returns an estimated percentile or default country averages', async () => {
    const { env } = setup();
    const { json } = await postScore(env);
    expect(json.percentile).toBeNull();
    expect(json.countryAverages).toEqual({});
  });

  it('percentile counts only same-skin runs', async () => {
    const { db, env } = setup();
    seedRuns(db, 999, { skinId: 'snack' });
    const { json } = await postScore(env);
    expect(json.percentile).toBeNull();
  });
});

describe('real country average threshold (單一國家滿 20 局才回傳該國平均)', () => {
  it('19 TW runs (18 history + this one) returns no TW average', async () => {
    const { db, env } = setup();
    seedRuns(db, 18, { country: 'TW', score: 1000 });
    const { json } = await postScore(env, {}, 'TW');
    expect(COUNTRY_AVERAGE_MIN_RUNS).toBe(20);
    expect(json.countryAverages.TW).toBeUndefined();
    expect(json.countryAverages).toEqual({});
  });

  it('20 TW runs (19 history + this one) returns the real TW average, rounded', async () => {
    const { db, env } = setup();
    seedRuns(db, 19, { country: 'TW', score: 1000 });
    const { json } = await postScore(env, {}, 'TW');
    // 19 runs at 1000 plus this run at score 0 => 19000 / 20 = 950
    expect(json.countryAverages.TW).toBe(950);
    expect(json.countryAverages.JP).toBeUndefined();
    expect(json.countryAverages.US).toBeUndefined();
  });

  it('a country below threshold does not leak in while another country qualifies', async () => {
    const { db, env } = setup();
    seedRuns(db, 19, { country: 'JP', score: 500 });
    seedRuns(db, 5, { country: 'US', score: 500 });
    const { json } = await postScore(env, {}, 'US');
    expect(json.countryAverages.US).toBeUndefined();
    expect(json.countryAverages.JP).toBeUndefined();
  });
});

describe('anonymous events and stats (匿名統計)', () => {
  it('accepts a tracked event with a random anon ID and returns 204', async () => {
    const { env } = setup();
    const res = await postEvent(env, { event: 'share_copy', anonId: ANON_A, skinId: 'cat' });
    expect(res.status).toBe(204);
  });

  it('rejects unknown event names, bad anon IDs and PII-looking IDs with 400', async () => {
    const { env } = setup();
    expect((await postEvent(env, { event: 'login', anonId: ANON_A })).status).toBe(400);
    expect((await postEvent(env, { event: 'share_copy', anonId: 'short' })).status).toBe(400);
    expect((await postEvent(env, { event: 'share_copy', anonId: 'me@example.com' })).status).toBe(400);
    expect((await postEvent(env, { event: 'share_copy' })).status).toBe(400);
  });

  it('events table holds only name, anon ID, skin ID and timestamp', () => {
    const { db } = setup();
    const columns = (db.prepare('PRAGMA table_info(events)').all() as Array<{ name: string }>).map((c) => c.name);
    expect(columns).toEqual(['id', 'name', 'anon_id', 'skin_id', 'created_at']);
    const runColumns = (db.prepare('PRAGMA table_info(runs)').all() as Array<{ name: string }>).map((c) => c.name);
    expect(runColumns).not.toEqual(expect.arrayContaining(['email', 'ip', 'user_agent', 'account']));
  });

  it('invalid anon IDs are dropped from score submissions (never stored)', async () => {
    const { env } = setup();
    await postScore(env, { anonId: 'me@example.com' });
    const stats = await getStats(env);
    expect(stats.json.players).toBe(0);
    expect(stats.json.totalRounds).toBe(1);
  });

  it('stats: total rounds, players, average rounds per player and share counts', async () => {
    const { env } = setup();
    await postScore(env, { anonId: ANON_A });
    await postScore(env, { anonId: ANON_A });
    await postScore(env, { anonId: ANON_B });
    await postEvent(env, { event: 'share_copy', anonId: ANON_A });
    await postEvent(env, { event: 'share_copy', anonId: ANON_B });
    await postEvent(env, { event: 'share_card_download', anonId: ANON_B });
    await postEvent(env, { event: 'locale_change', anonId: ANON_B });

    const { status, json } = await getStats(env);
    expect(status).toBe(200);
    expect(json.totalRounds).toBe(3);
    expect(json.players).toBe(2);
    expect(json.avgRoundsPerPlayer).toBe(1.5);
    expect(json.shares).toEqual({ copy: 2, cardDownload: 1, total: 3 });
  });

  it('stats return zeros on an empty database', async () => {
    const { env } = setup();
    const { json } = await getStats(env);
    expect(json).toEqual({
      totalRounds: 0,
      players: 0,
      avgRoundsPerPlayer: 0,
      shares: { copy: 0, cardDownload: 0, total: 0 },
    });
  });

  it('without a database, events and stats report 503 instead of failing silently', async () => {
    const env = { ALLOWED_ORIGINS: '' };
    expect((await postEvent(env, { event: 'share_copy', anonId: ANON_A })).status).toBe(503);
    expect((await getStats(env)).status).toBe(503);
  });

  it('origin allowlist also guards the event endpoint', async () => {
    const { env } = setup();
    const res = await handleWorkerRequest(
      new Request(`${ORIGIN}/api/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
        body: JSON.stringify({ event: 'share_copy', anonId: ANON_A }),
      }),
      { ...env, ALLOWED_ORIGINS: ORIGIN }
    );
    expect(res.status).toBe(403);
  });
});

describe('sanitizeAnonId', () => {
  it('accepts UUID-like random IDs and rejects everything else', () => {
    expect(sanitizeAnonId(ANON_A)).toBe(ANON_A);
    expect(sanitizeAnonId('123e4567-e89b-42d3-a456-426614174000')).not.toBeNull();
    expect(sanitizeAnonId('short')).toBeNull();
    expect(sanitizeAnonId('user@example.com')).toBeNull();
    expect(sanitizeAnonId(undefined)).toBeNull();
    expect(sanitizeAnonId(123)).toBeNull();
  });
});
