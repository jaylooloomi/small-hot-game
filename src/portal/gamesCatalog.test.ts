import { existsSync } from 'fs';
import { resolve } from 'path';
import { describe, expect, it } from 'vitest';
import { PORTAL_GAMES } from './gamesCatalog';

const LOCALE_KEYS = ['zh-TW', 'en', 'ja', 'ko'] as const;
const PUBLIC_DIR = resolve(__dirname, '../../public');

describe('Portal game catalog', () => {
  it('has unique ids and every cover image exists under public/', () => {
    const ids = PORTAL_GAMES.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const game of PORTAL_GAMES) {
      expect(existsSync(resolve(PUBLIC_DIR, game.coverImage)), game.coverImage).toBe(true);
      if (game.status === 'playable' && game.coverImageTall) {
        expect(existsSync(resolve(PUBLIC_DIR, game.coverImageTall)), game.coverImageTall).toBe(true);
      }
    }
  });

  it('provides non-empty zh-TW, en, and ja copy for every game', () => {
    for (const game of PORTAL_GAMES) {
      for (const locale of LOCALE_KEYS) {
        expect(game.copy[locale].title, `${game.id} title ${locale}`).toBeTruthy();
        expect(game.copy[locale].description, `${game.id} description ${locale}`).toBeTruthy();
      }
    }
  });

  it('keeps all seven real games playable with routes, play labels, and how-to steps', () => {
    const playable = PORTAL_GAMES.filter((g) => g.status === 'playable');
    expect(playable.map((g) => g.id).sort()).toEqual([
      'dumpling',
      'marble-loop',
      'mrt-dash',
      'pawty-crasher',
      'ring-sort',
      'serpent-apex',
      'snack-sneak',
    ]);

    for (const game of playable) {
      if (game.status !== 'playable') continue;
      expect(game.route.length, `${game.id} route`).toBeGreaterThan(0);
      for (const locale of LOCALE_KEYS) {
        const c = game.copy[locale];
        expect(c.playLabel, `${game.id} playLabel ${locale}`).toBeTruthy();
        expect(c.howToLabel, `${game.id} howToLabel ${locale}`).toBeTruthy();
        expect(c.howToSteps.length, `${game.id} steps ${locale}`).toBeGreaterThan(0);
        expect(c.tip, `${game.id} tip ${locale}`).toBeTruthy();
      }
    }
  });

  it('marks placeholder games as coming soon with no route, play button, or how-to data', () => {
    const soon = PORTAL_GAMES.filter((g) => g.status === 'coming-soon');
    expect(soon.length).toBeGreaterThanOrEqual(8);
    expect(soon.length).toBeLessThanOrEqual(10);

    for (const game of soon) {
      expect('route' in game).toBe(false);
      expect('bestStorageKey' in game).toBe(false);
      expect('howToSteps' in (game.copy['en'] as object)).toBe(false);
      for (const locale of LOCALE_KEYS) {
        expect(game.copy[locale].title, `${game.id} title ${locale}`).toBeTruthy();
        expect(game.copy[locale].description, `${game.id} description ${locale}`).toBeTruthy();
      }
    }
  });

  it('uses only known grid sizes and never leaves a size mismatch for the layout', () => {
    const sizes = new Set(['feature', 'half', 'third', 'quarter', 'wide']);
    for (const game of PORTAL_GAMES) {
      expect(sizes.has(game.size), `${game.id} size`).toBe(true);
    }
    // Desktop rows are built from 12 columns: 3 thirds, 4 quarters, 2 wides for the fake games.
    const soon = PORTAL_GAMES.filter((g) => g.status === 'coming-soon');
    expect(soon.filter((g) => g.size === 'third').length * 4).toBe(12);
    expect(soon.filter((g) => g.size === 'quarter').length * 3).toBe(12);
    expect(soon.filter((g) => g.size === 'wide').length * 6).toBe(12);
  });
});

it('keeps localized dumpling instructions readable after encoding changes', () => {
  const game = PORTAL_GAMES.find(entry => entry.id === 'dumpling');
  expect(game?.copy['zh-TW'].title).toBe('日日餃子');
  expect(JSON.stringify(game?.copy)).not.toMatch(/\?{2,}|\uFFFD/);
});
