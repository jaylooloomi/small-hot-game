import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SeededRng } from '../engine/prng';
import { FRUITS } from './catalog';
import { dailyId, duelUrl, makePuzzles, makeTargets, parseDuel, rankTitle, ratioText, scoreShot, shareText, SHOTS, smallerShare, verdict } from './challenge';
import { LEVELS, QualityGovernor } from './quality';
import { loadProgress, recordFruit, saveProgress } from './progress';
import { FruitBag, planRound } from './director';
import { buildFruit, soupBounds } from './fruitMesh';
import { FAMILY_GLSL } from './shaders';
import { PART_CUT, sliceSoup, soupVolume, STRIDE } from './slicer';

describe('水果目錄', () => {
  it('每種水果都有著色器、切法與唯一 id', () => {
    expect(FRUITS.length).toBe(50);
    expect(new Set(FRUITS.map((f) => f.id)).size).toBe(FRUITS.length);
    expect(new Set(FRUITS.map((f) => f.zh)).size).toBe(FRUITS.length);
    for (const f of FRUITS) {
      expect(FAMILY_GLSL[f.family], f.id).toBeTruthy();
      expect(f.styles.length, f.id).toBeGreaterThan(0);
    }
  });
});

describe('切割核心', () => {
  it('50 種水果連切三刀：體積守恆且切面封閉', () => {
    for (const kind of FRUITS) {
      const { soup } = buildFruit(kind, 4242);
      const total = soupVolume(soup);
      expect(total, `${kind.id} 體積為正（面朝外）`).toBeGreaterThan(0.2);
      let pieces = [soup];
      for (const [n, offset] of [[new Vector3(0.05, 1, 0.1), 0.07], [new Vector3(1, 0.1, 0.02), -0.05], [new Vector3(0.3, 0.2, 1), 0.04]] as const) {
        pieces = pieces.flatMap((p) => sliceSoup(p, n.clone().normalize(), offset) ?? [p]);
      }
      expect(pieces.length, kind.id).toBeGreaterThanOrEqual(6);
      const volumes = pieces.map(soupVolume);
      for (const v of volumes) expect(v, kind.id).toBeGreaterThan(0);
      expect(Math.abs(volumes.reduce((a, b) => a + b, 0) / total - 1), kind.id).toBeLessThan(0.004);
      expect(pieces.every((p) => p.some((v, i) => i % STRIDE === 9 && v === PART_CUT)), kind.id).toBe(true);
    }
  }, 20_000);

  it('平面沒碰到水果就不切', () => {
    expect(sliceSoup(buildFruit(FRUITS[0], 1).soup, new Vector3(1, 0, 0), 9)).toBeNull();
  });
});

describe('無限循環編排', () => {
  it('每 50 顆一定出齊所有種類', () => {
    const bag = new FruitBag(new SeededRng(9));
    for (let round = 0; round < 5; round++) expect(new Set(FRUITS.map(() => bag.next().id)).size).toBe(FRUITS.length);
  });

  it('排除清單內的水果不會被抽到', () => {
    const bag = new FruitBag(new SeededRng(3));
    const exclude = new Set(FRUITS.slice(0, 17).map((f) => f.id));
    for (let i = 0; i < 200; i++) expect(exclude.has(bag.next(exclude).id)).toBe(false);
  });

  it('同種子可重現、不同種子切法與外形都不同', () => {
    const kind = FRUITS[2];
    expect(planRound(kind, () => 1.7, 5)).toEqual(planRound(kind, () => 1.7, 5));
    const plans = Array.from({ length: 40 }, (_, i) => JSON.stringify(planRound(kind, () => 1.7, i + 1).steps));
    expect(new Set(plans).size).toBe(40);
    const size = (seed: number) => soupBounds(buildFruit(kind, seed).soup, new Quaternion()).max.x;
    expect(size(1)).not.toBe(size(2));
  });
});

describe('平分挑戰', () => {
  it('對稱水果從正中央切開，量到的就是一半', () => {
    const { soup } = buildFruit(FRUITS.find((f) => f.id === 'orange')!, 7);
    const bounds = soupBounds(soup, new Quaternion());
    const [a, b] = sliceSoup(soup, new Vector3(1, 0, 0), (bounds.min.x + bounds.max.x) / 2)!;
    expect(smallerShare(soupVolume(a), soupVolume(b))).toBeGreaterThan(48.5);
  });

  it('計分：誤差 0.5 內滿分、越偏越低、逾時 0 分', () => {
    expect(scoreShot(50, 49.6)).toBe(100);
    expect(scoreShot(50, 45)).toBe(80);
    expect(scoreShot(30, 35)).toBe(scoreShot(30, 25));
    expect(scoreShot(50, 2)).toBe(0);
    expect(scoreShot(50, null)).toBe(0);
  });

  it('題目固定五題，頭尾都是對半', () => {
    for (let seed = 1; seed < 40; seed++) {
      const targets = makeTargets(new SeededRng(seed));
      expect(targets).toHaveLength(SHOTS);
      expect([targets[0], targets[SHOTS - 1]]).toEqual([50, 50]);
      for (const t of targets) expect(t > 0 && t <= 50).toBe(true);
    }
  });

  it('同題號在任何地方都是同一組題目，不同題號不一樣', () => {
    const key = (id: number) => JSON.stringify(makePuzzles(id).map((p) => [p.kind.id, p.seed, p.yaw, p.target]));
    expect(key(20261226)).toBe(key(20261226));
    expect(key(20261226)).not.toBe(key(20261227));
    expect(new Set(makePuzzles(7).map((p) => p.kind.id)).size).toBe(SHOTS);
  });

  it('每日題號以台灣時間換日', () => {
    expect(dailyId(Date.parse('2026-12-26T15:59:59Z'))).toBe(20261226);
    expect(dailyId(Date.parse('2026-12-26T16:00:00Z'))).toBe(20261227);
  });

  it('戰帖連結能還原，被亂改的連結一律忽略', () => {
    const duel = { id: 20261226, score: 370 };
    expect(parseDuel(new URL(duelUrl('https://example.test/', duel)).searchParams)).toEqual(duel);
    for (const bad of ['', 'duel=5', 'duel=0&score=10', 'duel=5&score=501', 'duel=-5&score=1', 'duel=5&score=<b>', 'duel=1e5&score=3'])
      expect(parseDuel(new URLSearchParams(bad))).toBeNull();
  });

  it('比例文字兩邊加起來一定是 100', () => {
    expect(ratioText(30)).toBe('30 : 70');
    expect(ratioText(49.95, 1)).toMatch(/^(49\.9|50\.0) : 50\.[01]$/);
  });

  it('戰績文字含總分、每題結果與網址', () => {
    const shot = { kind: FRUITS[0], target: 50, actual: 49.8, score: 100 };
    const text = shareText([shot, { ...shot, actual: null, score: 0 }], 'https://example.test/');
    expect(text).toContain('100/500');
    expect(text).toContain('49.8 : 50.2');
    expect(text).toContain('沒切');
    expect(text).toContain('https://example.test/');
    expect(verdict(shot)).toBeTruthy();
    expect(rankTitle(500)).not.toBe(rankTitle(0));
  });
});

describe('圖鑑存檔', () => {
  it('能存取、辨認新發現，壞資料會重置而不是當掉', () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    const p = loadProgress(store);
    expect(recordFruit(p, 'orange', false)).toBe(true);
    expect(recordFruit(p, 'orange', false)).toBe(false);
    expect(recordFruit(p, 'orange', true)).toBe(true);
    saveProgress(store, p);
    expect(loadProgress(store)).toEqual({ seen: { orange: 3 }, gold: { orange: 1 }, best: 0, daily: { id: 0, score: 0 } });
    for (const bad of ['{', 'null', '[]', '{"seen":{"orange":"x","__proto__":5},"best":"9"}']) {
      data.set('fruit_slice_v1', bad);
      expect(loadProgress(store)).toEqual({ seen: {}, gold: {}, best: 0, daily: { id: 0, score: 0 } });
    }
  });
});

describe('自動畫質', () => {
  /** frame(level) 模擬裝置在該畫質下的每幀毫秒數 */
  const run = (frame: (level: number) => number, frames = 3000) => {
    const g = new QualityGovernor();
    const changes: number[] = [];
    for (let i = 0; i < frames; i++) {
      const next = g.sample(frame(g.level));
      if (next !== null) changes.push(next);
    }
    return changes;
  };
  it('順的裝置不動；慢的裝置逐級降到夠順為止', () => {
    expect(run(() => 16.7)).toEqual([]);
    expect(run((l) => [32, 18, 14][l])).toEqual([1]);
    expect(run((l) => [60, 40, 28][l])).toEqual([1, LEVELS.length - 1]);
  });
  it('鎖 30 FPS 的裝置：降了沒用就還原，不再反覆切換', () => {
    expect(run(() => 33.3)).toEqual([1, 0]);
  });
  it('偶發卡頓與切換分頁不會觸發降級', () => {
    let i = 0;
    expect(run(() => (++i % 20 === 0 ? 200 : 16.7))).toEqual([]);
    expect(run(() => 5000)).toEqual([]);
  });
});
