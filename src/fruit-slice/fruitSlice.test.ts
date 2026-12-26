import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SeededRng } from '../engine/prng';
import { FRUITS } from './catalog';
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
  });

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
