import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANON_ID_STORAGE_KEY, getAnonId, trackEvent } from './analytics';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
  };
}

describe('anonymous analytics (匿名統計)', () => {
  beforeEach(() => {
    // Pin both endpoint variables off so results do not depend on the developer's .env or shell.
    vi.stubEnv('VITE_RANKING_API', '');
    vi.stubEnv('VITE_ANALYTICS_ENDPOINT', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('creates a random 32-hex ID once and reuses it', () => {
    const storage = memoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    const first = getAnonId();
    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(getAnonId()).toBe(first);
    expect(storage.getItem(ANON_ID_STORAGE_KEY)).toBe(first);
  });

  it('replaces a malformed stored value with a new random ID', () => {
    vi.stubGlobal('window', { localStorage: memoryStorage({ [ANON_ID_STORAGE_KEY]: 'me@example.com' }) });
    expect(getAnonId()).toMatch(/^[0-9a-f]{32}$/);
  });

  it('sends only event name, anon ID and skin ID to the event endpoint', () => {
    vi.stubEnv('VITE_RANKING_API', 'https://api.test/');
    vi.stubGlobal('window', { localStorage: memoryStorage() });
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    trackEvent('share_copy', { skin: 'cat', score: 1234, locale: 'zh-TW', percentile: 'none' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.test/api/event');
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body as string);
    expect(body).toEqual({ event: 'share_copy', anonId: expect.stringMatching(/^[0-9a-f]{32}$/), skinId: 'cat' });
  });

  it('does nothing when no endpoint is configured', () => {
    vi.stubGlobal('window', { localStorage: memoryStorage() });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    trackEvent('round_start');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('a failing or throwing statistics endpoint never throws into the game', async () => {
    vi.stubEnv('VITE_RANKING_API', 'https://api.test');
    vi.stubGlobal('window', { localStorage: memoryStorage() });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    expect(() => trackEvent('round_end', { skin: 'cat' })).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));

    vi.stubGlobal('fetch', vi.fn(() => {
      throw new Error('sync failure');
    }));
    expect(() => trackEvent('round_start', { skin: 'cat' })).not.toThrow();
  });
});
