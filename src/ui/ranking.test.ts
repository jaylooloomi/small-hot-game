import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catSkin } from '../skins/cat/skin';
import { displayPercentile, submitRoundAndRank } from './ranking';
import { ANON_ID_STORAGE_KEY } from './analytics';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
}

const params = { skin: catSkin, seed: 42, inputs: [], endingKey: 'caught_red_pawed' };

describe('displayPercentile: 0 is not shown as "beats 0%"', () => {
  it('shows real values from 1 to 99 and hides null and 0', () => {
    expect(displayPercentile(null)).toBeNull();
    expect(displayPercentile(undefined)).toBeNull();
    expect(displayPercentile(0)).toBeNull();
    expect(displayPercentile(1)).toBe(1);
    expect(displayPercentile(99)).toBe(99);
  });
});

describe('submitRoundAndRank: real data only (排名只用真實資料)', () => {
  beforeEach(() => {
    // Tests must not depend on the developer's environment: pin the ranking API off explicitly.
    vi.stubEnv('VITE_RANKING_API', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('offline (no ranking API): percentile is null and no regional averages are invented', async () => {
    const res = await submitRoundAndRank(params);
    expect(res.percentile).toBeNull();
    expect(res.countryAverages).toEqual({});
    expect(res.verifiedScore).toBe(0);
  });

  it('API error: falls back to local-only result with no estimate', async () => {
    vi.stubEnv('VITE_RANKING_API', 'https://api.test');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const res = await submitRoundAndRank(params);
    expect(res.percentile).toBeNull();
    expect(res.countryAverages).toEqual({});
  });

  it('API returns null percentile (below 1,000 runs): UI gets null, not an estimate', async () => {
    vi.stubEnv('VITE_RANKING_API', 'https://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ verified: true, score: 0, percentile: null, countryAverages: {} }), {
          status: 200,
        })
      )
    );
    const res = await submitRoundAndRank(params);
    expect(res.percentile).toBeNull();
    expect(res.countryAverages).toEqual({});
  });

  it('API returns real percentile and only qualifying country averages', async () => {
    vi.stubEnv('VITE_RANKING_API', 'https://api.test');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ verified: true, score: 0, percentile: 63, countryAverages: { TW: 950 } }),
          { status: 200 }
        )
      )
    );
    const res = await submitRoundAndRank(params);
    expect(res.percentile).toBe(63);
    expect(res.countryAverages).toEqual({ TW: 950 });
  });

  it('sends a random anonymous ID with the score request and nothing identifying', async () => {
    vi.stubEnv('VITE_RANKING_API', 'https://api.test');
    const storage = memoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ verified: true, score: 0, percentile: null, countryAverages: {} }), {
        status: 200,
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await submitRoundAndRank(params);
    const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
    expect(body.anonId).toMatch(/^[0-9a-f]{32}$/);
    expect(body.anonId).toBe(storage.getItem(ANON_ID_STORAGE_KEY));
    expect(Object.keys(body).sort()).toEqual(['anonId', 'inputs', 'seed', 'skinId']);
  });
});
