import { describe, expect, it } from 'vitest';
import { LOCALES, formatSkinScore, getSkinTitle } from '../i18n/locales';
import { estimateGlobalPercentile } from '../ui/ranking';
import { handleWorkerRequest, isOriginAllowed } from '../../worker/index';
import { CAT_ENGINE_CONFIG, CAT_ITEMS } from './cat/tuning';
import { SNACK_ENGINE_CONFIG, SNACK_ITEMS } from './snack/tuning';
import { HideSightEngine } from '../engine';

describe('Skins, Centralized i18n, and Cloudflare Worker Verification', () => {
  it('provides complete zh-TW, en, ja copy for every Cat and Snack item and ending', () => {
    for (const locale of ['zh-TW', 'en', 'ja'] as const) {
      const catCopy = LOCALES[locale].cat;
      for (const item of CAT_ITEMS) {
        expect(catCopy.items[item.id]).toBeTruthy();
      }
      for (const ending of CAT_ENGINE_CONFIG.failEndings) {
        expect(catCopy.endings[ending.id]?.title).toBeTruthy();
      }

      const snackCopy = LOCALES[locale].snack;
      for (const item of SNACK_ITEMS) {
        expect(snackCopy.items[item.id]).toBeTruthy();
      }
      for (const ending of SNACK_ENGINE_CONFIG.failEndings) {
        expect(snackCopy.endings[ending.id]?.title).toBeTruthy();
      }
    }

    expect(formatSkinScore(45000, 'cat', 'zh-TW')).toBe('NT$45,000');
    expect(formatSkinScore(3200, 'cat', 'en')).toBe('$100');
    expect(formatSkinScore(12, 'snack', 'zh-TW')).toBe('12 片');
    expect(getSkinTitle(55000, 'cat', 'zh-TW')).toBe('喵的破壞王');
    expect(estimateGlobalPercentile(25000, 25000)).toBe(50);
  });

  it('enforces Origin allowlist and server-side replay verification in Worker', async () => {
    expect(isOriginAllowed('https://game.example.com', 'https://game.example.com')).toBe(true);
    expect(isOriginAllowed('https://evil.example.com', 'https://game.example.com')).toBe(false);

    // Run a valid short round and submit its input timeline to the Worker
    const seed = 54321;
    const engine = new HideSightEngine(CAT_ENGINE_CONFIG);
    engine.start(seed);
    engine.setActing(true);
    for (let i = 0; i < 600; i++) {
      engine.update(10);
      if (engine.getSnapshot().status === 'ended') break;
    }
    const expectedScore = engine.getSnapshot().score;

    const blockedReq = new Request('https://api.example.com/api/score', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://blocked.example.com',
      },
      body: JSON.stringify({ skinId: 'cat', seed, inputs: engine.getInputLog() }),
    });
    const blockedRes = await handleWorkerRequest(blockedReq, {
      ALLOWED_ORIGINS: 'https://game.example.com',
    });
    expect(blockedRes.status).toBe(403);

    const okReq = new Request('https://api.example.com/api/score', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://game.example.com',
      },
      body: JSON.stringify({ skinId: 'cat', seed, inputs: engine.getInputLog() }),
    });
    const okRes = await handleWorkerRequest(okReq, {
      ALLOWED_ORIGINS: 'https://game.example.com',
    });
    expect(okRes.status).toBe(200);
    const data = (await okRes.json()) as { verified: boolean; score: number };
    expect(data.verified).toBe(true);
    expect(data.score).toBe(expectedScore);
  });
});
