import type { Dir } from './types';

export type PlayerIndex = 0 | 1;
export interface PadRect { left: number; width: number }

export const KEY_DIR: Record<string, Dir> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

/** 雙人四個方向鍵的水平位置：[1P 左, 1P 右, 2P 左, 2P 右] */
export function duelPads(w: number, portrait: boolean): PadRect[] {
  const width = portrait ? w / 4 - 11 : 80;
  const [a, b] = portrait ? [9, w / 4 + 2] : [14, 102];
  return [a, b, w - b - width, w - a - width].map((left) => ({ left, width }));
}

/**
 * 手指位置對應到哪位玩家、哪個方向。雙人以自己那兩個按鍵的正中間為界，
 * 看得到的按鍵按下去一定走向它標示的方向；已按住的手指固定屬於 owner。
 */
export function touchTarget(x: number, w: number, two: boolean, portrait: boolean, owner?: PlayerIndex): { player: PlayerIndex; dir: Dir } {
  if (!two) return { player: owner ?? 0, dir: x < w / 2 ? -1 : 1 };
  const player = owner ?? (x >= w / 2 ? 1 : 0);
  const [l, r] = duelPads(w, portrait).slice(player * 2, player * 2 + 2);
  return { player, dir: x < (l.left + l.width + r.left) / 2 ? -1 : 1 };
}

interface Hold {
  id: string | number;
  /** 觸控固定屬於一位玩家；鍵盤為 null，依單人或雙人決定歸誰 */
  player: PlayerIndex | null;
  dir: Dir;
}

/** 鍵盤與觸控共用同一份「按住中」清單，最後按下的排最後；放開後自然回到前一個 */
export class HeldInput {
  private holds: Hold[] = [];

  keyDown(code: string, repeat = false): void {
    // 切回視窗後只會收到重複事件，沒記錄到的按鍵也要補上
    if (repeat && this.holds.some((h) => h.id === code)) return;
    this.press({ id: code, player: null, dir: KEY_DIR[code] });
  }

  keyUp(code: string): void {
    this.release(code);
  }

  pointerDown(id: number, player: PlayerIndex, dir: Dir): void {
    this.press({ id, player, dir });
  }

  pointerOwner(id: number): PlayerIndex | null {
    return this.holds.find((h) => h.id === id)?.player ?? null;
  }

  pointerMove(id: number, dir: Dir): void {
    const h = this.holds.find((o) => o.id === id);
    if (h) h.dir = dir;
  }

  pointerUp(id: number): void {
    this.release(id);
  }

  clear(): void {
    this.holds = [];
  }

  /** 單人時兩組按鍵都能用；雙人時 A D 歸 1P、方向鍵歸 2P */
  dir(player: PlayerIndex, two: boolean): Dir {
    for (let i = this.holds.length - 1; i >= 0; i--) {
      const h = this.holds[i];
      const owner = h.player ?? (two && String(h.id).startsWith('Arrow') ? 1 : 0);
      if (owner === player) return h.dir;
    }
    return 0;
  }

  private press(h: Hold): void {
    this.release(h.id);
    this.holds.push(h);
  }

  private release(id: string | number): void {
    this.holds = this.holds.filter((h) => h.id !== id);
  }
}
