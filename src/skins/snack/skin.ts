import { GameSkinDefinition } from '../types';
import { SnackGameScene } from './scene';
import {
  SNACK_COUNTRY_BENCHMARKS,
  SNACK_ENGINE_CONFIG,
  SNACK_FAIL_ENDINGS,
  SNACK_ITEM_MAP,
  SNACK_ITEMS,
} from './tuning';

export const snackSkin: GameSkinDefinition = {
  id: 'snack',
  engineConfig: SNACK_ENGINE_CONFIG,
  items: SNACK_ITEMS,
  itemMap: SNACK_ITEM_MAP,
  countryBenchmarks: SNACK_COUNTRY_BENCHMARKS,
  medianScore: 22,
  totalEndingsCount: SNACK_FAIL_ENDINGS.length + 1,
  createScene(container, onCrashImpact) {
    return new SnackGameScene(container, onCrashImpact);
  },
};
