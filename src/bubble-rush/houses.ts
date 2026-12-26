import { rngFor } from './levels';
import { Mood, ShellDesign, designShell, fromBag } from './shells';

export type HouseId = 'taiwan' | 'japan' | 'candy' | 'cabin' | 'space' | 'beach' | 'castle' | 'haunted';

export interface HouseDesign {
  id: HouseId;
  name: string;
  /** [牆面, 牆面第二色, 窗框／木作, 桌面] */
  colors: readonly [string, string, string, string];
  /** 有些房子只適合特定時段（鬼屋一定是晚上） */
  mood?: Mood;
}

interface HouseKind {
  id: HouseId;
  name: string;
  mood?: Mood;
  variants: readonly (readonly [string, string, string, string])[];
}

const HOUSES: readonly HouseKind[] = [
  { id: 'taiwan', name: '台灣老厝', variants: [['#b5553c', '#d9c3a8', '#2f7f73', '#7fa08e'], ['#c26a4a', '#e6d6bd', '#2c5f8f', '#b9a98f'], ['#9c4634', '#cdb497', '#b8862b', '#8b9da3']] },
  { id: 'japan', name: '京都和室', variants: [['#e9dcc0', '#d8c7a3', '#5a3a26', '#c79a66'], ['#c3cfb4', '#aebd9c', '#4a3526', '#b98b5b'], ['#d9b9a6', '#c9a48f', '#3f2b22', '#c2935f']] },
  { id: 'candy', name: '糖果屋', variants: [['#ffb3cf', '#ffffff', '#b5e8d8', '#fff0dc'], ['#b9e6ff', '#ffffff', '#ff9fc2', '#ffe9f2'], ['#fff0a3', '#ffffff', '#c7a6f2', '#e4f7ee']] },
  { id: 'cabin', name: '森林木屋', variants: [['#a56c3e', '#7f4d29', '#4b2e1c', '#8a5a34'], ['#8a5a3c', '#66402a', '#c9b08a', '#6e4629'], ['#b98a5a', '#946a42', '#3c5a3f', '#a0703f']] },
  { id: 'space', name: '太空艙', variants: [['#c9d2dc', '#8d9bab', '#ff8a3d', '#566070'], ['#5f6b86', '#434d66', '#4fe0d2', '#39425a'], ['#e6e2da', '#b5aea2', '#d8443c', '#6f6a64']] },
  { id: 'beach', name: '海邊小屋', variants: [['#8fcbe0', '#ffffff', '#ffffff', '#e2cda6'], ['#ffd29b', '#fff7ea', '#3b8fb0', '#d9c09a'], ['#a4dcc6', '#ffffff', '#f0785a', '#e6d3b1']] },
  { id: 'castle', name: '公主城堡', variants: [['#b9a7cf', '#9c89b6', '#e3b94f', '#6d4a3a'], ['#a9b3c6', '#8a96ac', '#c43d52', '#5c4033'], ['#d9b4bd', '#bf959f', '#5a77b8', '#7a5443']] },
  { id: 'haunted', name: '南瓜鬼屋', mood: 'night', variants: [['#6a4a8c', '#4c3269', '#2c2230', '#4a3340'], ['#3f6b5c', '#2b4d43', '#33251d', '#54402f'], ['#8a4550', '#63303a', '#261d26', '#43333c']] },
];

/** 每幾台機器搬一次家（每次進場也一定會換）。 */
const SHELLS_PER_HOUSE = 3;

export function designHouse(seed: number, shellIndex: number): HouseDesign {
  const index = Math.floor(shellIndex / SHELLS_PER_HOUSE);
  const { variants, ...h } = fromBag(HOUSES, seed, 5, index);
  const colors = variants[rngFor(seed, 6, index).int(0, variants.length - 1)];
  return { ...h, colors };
}

export interface Look {
  shell: ShellDesign;
  house: HouseDesign;
}

export function designLook(seed: number, shellIndex: number): Look {
  const house = designHouse(seed, shellIndex);
  const shell = designShell(seed, shellIndex);
  return { house, shell: house.mood ? { ...shell, mood: house.mood } : shell };
}

/** 一次進場的外觀指紋：房子｜機型｜機色。 */
export function lookKey(seed: number): string {
  const { house, shell } = designLook(seed, 0);
  return `${house.id}|${shell.shape}|${shell.body}`;
}

/** 重抽 seed 直到房子、機型、機色三樣都跟上次進場不同。 */
export function freshSeed(roll: () => number, lastKey: string): number {
  const last = lastKey.split('|');
  for (let i = 0; ; i++) {
    const seed = roll();
    if (i > 200 || lookKey(seed).split('|').every((part, k) => part !== last[k])) return seed;
  }
}
