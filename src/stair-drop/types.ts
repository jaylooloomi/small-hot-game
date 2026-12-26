/** 《垃圾車等等我》共用型別。座標單位為世界單位，y 向下為正（深度）。 */

export type PlatformKind = 'normal' | 'conveyor' | 'spike' | 'crumble' | 'bounce' | 'moving' | 'flip';

export type ItemKind = 'boba' | 'bottle';

export interface Item {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
}

/** 生成後即不可變；易碎計時、道具是否已拿等可變狀態放在 SimState。 */
export interface Platform {
  id: number;
  floor: number;
  kind: PlatformKind;
  x: number;
  y: number;
  w: number;
  /** 輸送帶方向 */
  dir: -1 | 1;
  /** 移動平台：振幅、週期、相位；翻板只用週期與相位 */
  amp: number;
  period: number;
  phase: number;
  /** 主路線平台（保證可行） */
  route: boolean;
  /** 此種類第一次出現 */
  intro: boolean;
}

export interface Row {
  floor: number;
  y: number;
  platforms: Platform[];
  items: Item[];
}

export type LoseCause = 'ceiling' | 'spike' | 'pit';

export interface HitRecord {
  cause: LoseCause;
  floor: number;
}

export type SimEvent =
  | { type: 'land'; kind: PlatformKind; id: number; x: number; y: number; impact: number; fresh: boolean }
  | { type: 'bounce'; id: number; x: number; y: number }
  | { type: 'crack'; id: number }
  | { type: 'break'; id: number; x: number; y: number; w: number }
  | { type: 'hurt'; cause: 'ceiling' | 'spike'; x: number; y: number; hp: number }
  | { type: 'heal'; x: number; y: number; full: boolean; itemId: number }
  | { type: 'bottle'; x: number; y: number; itemId: number }
  | { type: 'streak'; count: number; points: number; x: number; y: number }
  | { type: 'streakEnd'; count: number }
  | { type: 'graze'; what: 'spike' | 'ceiling'; points: number; x: number; y: number }
  | { type: 'dive'; floors: number; points: number; x: number; y: number }
  | { type: 'theme'; index: number; floor: number }
  | { type: 'over'; cause: LoseCause; x: number; y: number };

export interface SimState {
  tick: number;
  time: number;
  status: 'playing' | 'over';
  camY: number;
  camSpeed: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: -1 | 1;
  /** 站立中的平台 id，-1 為空中 */
  ground: number;
  /** 被鐵捲門壓穿時暫時忽略的平台 */
  ghost: number;
  invuln: number;
  hp: number;
  floor: number;
  score: number;
  bonus: number;
  streak: number;
  bestStreak: number;
  lastFreshLand: number;
  deepestLanded: number;
  leaveFloor: number;
  nearCeiling: boolean;
  grazeCooldown: number;
  bottles: number;
  bobas: number;
  grazes: number;
  /** 易碎平台 id → 剩餘秒數；<= 0 表示已碎 */
  crumble: Map<number, number>;
  taken: Set<number>;
  hits: HitRecord[];
  cause: LoseCause | null;
  lastKind: PlatformKind;
  lastId: number;
}

export type Dir = -1 | 0 | 1;
