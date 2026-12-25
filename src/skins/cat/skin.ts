import { GameSkinDefinition } from '../types';
import { CatGameScene } from './scene';
import {
  CAT_COUNTRY_BENCHMARKS,
  CAT_ENGINE_CONFIG,
  CAT_FAIL_ENDINGS,
  CAT_ITEM_MAP,
  CAT_ITEMS,
} from './tuning';

export const catSkin: GameSkinDefinition = {
  id: 'cat',
  engineConfig: CAT_ENGINE_CONFIG,
  items: CAT_ITEMS,
  itemMap: CAT_ITEM_MAP,
  countryBenchmarks: CAT_COUNTRY_BENCHMARKS,
  medianScore: 25_000,
  totalEndingsCount: CAT_FAIL_ENDINGS.length + 1, // 6 fail endings + 1 perfect crime ending
  createScene(container, onCrashImpact) {
    return new CatGameScene(container, onCrashImpact);
  },
};
