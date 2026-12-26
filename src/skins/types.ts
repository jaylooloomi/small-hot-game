import { EngineConfig, EngineItemSpec, EngineSnapshot } from '../engine';
import { Locale, SkinId } from '../i18n/locales';

export type SoundKind = 'ceramic' | 'glass' | 'plastic' | 'keyboard' | 'electronics' | 'gold' | 'crunch';

export interface SkinItemVisual extends EngineItemSpec {
  emoji: string;
  soundKind: SoundKind;
  shardColors: number[];
}

export interface SkinCountryBenchmark {
  code: string;
  flag: string;
  names: Record<Locale, string>;
}

export type PettingStyle = 'mochi_cheeks' | 'back_ruffle' | 'belly_huff';

export type QualityTier = 'high' | 'medium' | 'low';

export interface SceneMetrics {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  pixelRatio: number;
  qualityTier: QualityTier;
  jsHeapMB: number | null;
  ready: boolean;
}

export interface GameSceneAdapter {
  render(dtSec: number, snapshot: EngineSnapshot): void;
  launchCompletedItem(itemId: string): void;
  triggerCaughtShake(): void;
  triggerCloseCallFX?(): void;
  captureSnapshotDataUrl?(): string | null;
  triggerPetStruggle?(): { style: PettingStyle; intensity: number; struggleCount: number } | null;
  getPettingState?(): {
    style: PettingStyle;
    elapsed: number;
    active: boolean;
    intensity: number;
    struggleCount: number;
  } | null;
  clearFallingFX(): void;
  setRoomTheme?(room: 'studio' | 'girls', time: 'day' | 'sunset' | 'night'): void;
  setQualityTier?(tier: QualityTier): void;
  getQualityTier?(): QualityTier;
  onQualityChange?(cb: (tier: QualityTier, auto: boolean) => void): void;
  dispose(): void;
}

export interface GameSkinDefinition {
  id: SkinId;
  engineConfig: EngineConfig;
  items: readonly SkinItemVisual[];
  itemMap: ReadonlyMap<string, SkinItemVisual>;
  countryBenchmarks: readonly SkinCountryBenchmark[];
  medianScore: number;
  totalEndingsCount: number;
  createScene(
    container: HTMLElement,
    onCrashImpact?: (spec: SkinItemVisual) => void
  ): GameSceneAdapter;
}
