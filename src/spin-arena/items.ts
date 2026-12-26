/** Night-market pickups. Roll over one to use it; effects live in duel.ts. */
export type ItemId = 'spark' | 'fire' | 'tea' | 'bun' | 'ice' | 'charm' | 'bang' | 'swap';
export const ITEM_IDS: readonly ItemId[] = ['spark', 'fire', 'tea', 'bun', 'ice', 'charm', 'bang', 'swap'];

export interface ItemDrop { id: ItemId; key: number; x: number; z: number; left: number }
export interface Bomb { key: number; by: number; x: number; z: number; left: number }

export const ITEM_RADIUS = 0.42;
export const ITEM_FIRST = 4;
export const ITEM_GAP: readonly [number, number] = [4.5, 7];
export const ITEM_LIFE = 9;
export const ITEM_MAX = 2;

export const SPARK_TIME = 7;
export const SPARK_BONUS = 1.45;
/** The whole floor burns, the one who lit it included. */
export const FIRE_TIME = 3;
export const FIRE_DPS = 6;
export const TEA_SPIN = 0.12;
export const BUN_TIME = 6;
export const BUN_SCALE = 1.4;
export const BUN_MASS = 1.7;
export const ICE_TIME = 4;
export const CHARM_TIME = 10;
export const BOMB_FUSE = 1.5;
export const BOMB_RADIUS = 2.2;
