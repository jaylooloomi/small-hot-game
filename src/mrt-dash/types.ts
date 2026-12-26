export type MrtGameStatus = 'title' | 'playing' | 'paused' | 'over';

export type CrowdKind = 'commuter' | 'backpacker' | 'luggage' | 'phone_dasher';

export interface CrowdSpec {
  kind: CrowdKind;
  name: string;
  culpritLabel: string;
  causeText: string;
  radius: number;
  mass: number;
  speedMin: number;
  speedMax: number;
  pushPower: number;
}

export const CROWD_SPECS: Record<CrowdKind, CrowdSpec> = {
  commuter: {
    kind: 'commuter',
    name: '趕時間上班族',
    culpritLabel: '剛才撞飛你的上班族',
    causeText: '被趕著打卡的上班族聯手擠出黃線',
    radius: 0.44,
    mass: 1.0,
    speedMin: 3.1,
    speedMax: 4.2,
    pushPower: 1.0,
  },
  backpacker: {
    kind: 'backpacker',
    name: '巨型後背包客',
    culpritLabel: '剛才頂飛你的大背包客',
    causeText: '被沒背前面的巨型後背包狠狠頂出月台',
    radius: 0.64,
    mass: 1.9,
    speedMin: 2.65,
    speedMax: 3.45,
    pushPower: 1.45,
  },
  luggage: {
    kind: 'luggage',
    name: '巨無霸行李箱旅客',
    culpritLabel: '剛才鏟飛你的行李箱旅客',
    causeText: '被 29 吋巨無霸行李箱當推土機鏟出黃線',
    radius: 0.88,
    mass: 3.2,
    speedMin: 2.25,
    speedMax: 2.95,
    pushPower: 2.15,
  },
  phone_dasher: {
    kind: 'phone_dasher',
    name: '滑手機暴衝族',
    culpritLabel: '剛才撞飛你的低頭暴衝族',
    causeText: '被只盯著手機螢幕的暴衝族正面撞飛',
    radius: 0.5,
    mass: 1.45,
    speedMin: 4.8,
    speedMax: 5.9,
    pushPower: 1.55,
  },
};

export interface CommuterRank {
  minSec: number;
  title: string;
  comment: string;
}

export const COMMUTER_RANKS: readonly CommuterRank[] = [
  {
    minSec: 0,
    title: '佛系目送車尾型',
    comment: '「沒關係，下一班三分鐘後就來…」',
  },
  {
    minSec: 12,
    title: '黃線邊緣求生型',
    comment: '腳尖永遠踩在月台警戒線上跳華爾滋',
  },
  {
    minSec: 25,
    title: '公事包先塞型',
    comment: '堅信只要包包塞進車門，人就一定進得去',
  },
  {
    minSec: 40,
    title: '板南線老司機',
    comment: '總能精準從兩個大背包之間無傷鑽過',
  },
  {
    minSec: 60,
    title: '忠孝復興戰神',
    comment: '尖峰時刻逆流而上，站務員看了都點頭',
  },
  {
    minSec: 85,
    title: '傳說級滑門王者',
    comment: '逼逼聲響完最後 0.01 秒依然優雅進車廂！',
  },
];

export interface CrowdEntity {
  id: number;
  kind: CrowdKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  mass: number;
  baseSpeed: number;
  swayPhase: number;
  swayAmp: number;
  shirtColorIdx: number;
  falling: boolean;
  punched: boolean;
  stunTimer: number;
  hp: number;
  fallY: number;
  fallVy: number;
  fallRot: number;
  counted: boolean;
  hitFlash: number;
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  facingAngle: number;
  stumbleTimer: number;
  hitCooldown: number;
  punchTimer: number;
  punchCooldown: number;
  punchCooldownMax: number;
  punchHand: -1 | 1;
  squash: number;
  falling: boolean;
  fallY: number;
  fallVy: number;
  fallRot: number;
  stepPhase: number;
}

export interface MrtInputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  /** Optional analog horizontal velocity bias (-1..1) from touch/mouse drag */
  dragDx: number;
  /** Optional analog vertical velocity bias (-1..1) from touch/mouse drag */
  dragDz: number;
}

export interface MrtEvent {
  type: 'bump' | 'passed' | 'wave' | 'danger' | 'gameover' | 'punch_swing' | 'punch_hit';
  kind?: CrowdKind;
  intensity?: number;
  hitCount?: number;
  koCount?: number;
  x?: number;
  z?: number;
}

export interface MrtSnapshot {
  status: MrtGameStatus;
  elapsed: number;
  dodgedCount: number;
  punchedCount: number;
  dangerRatio: number; // 0 (safe) -> 1 (about to fall off bottom edge)
  inDangerZone: boolean;
  player: PlayerState;
  crowds: readonly CrowdEntity[];
  culpritKind: CrowdKind;
  culpritShirtIdx: number;
  rank: CommuterRank;
  nextRank: { title: string; remainingSec: number } | null;
  commuteClockText: string;
  waveLevel: number;
}
