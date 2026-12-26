import { SkinId } from '../i18n/locales';
import { catSkin } from './cat/skin';
import { snackSkin } from './snack/skin';
import { GameSkinDefinition } from './types';

export const SKIN_REGISTRY: Record<SkinId, GameSkinDefinition> = {
  cat: catSkin,
  snack: snackSkin,
};

export function resolveSkinFromQuery(): GameSkinDefinition {
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('skin');
    if (param === 'snack') return SKIN_REGISTRY.snack;
    if (param === 'cat') return SKIN_REGISTRY.cat;
    const bodyDefault = document.body?.dataset?.defaultSkin;
    if (bodyDefault === 'snack') return SKIN_REGISTRY.snack;
  }
  return SKIN_REGISTRY.cat;
}
