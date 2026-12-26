import { FIELD_W, PLAYER_H, PLAYER_HALF } from './config';
import { Simulation } from './simulation';
import type { Dir } from './types';

/** 兩人身體碰到的水平距離；略小於畫面上的寬度，擦肩而過不算撞 */
const BODY_W = 0.66;
const STOMP_VY = -7.4;
const STOMP_COOLDOWN = 0.45;
export const START_OFFSET = 1.1;

export type DuelWinner = 0 | 1 | 'draw';

export interface DuelContact {
  type: 'stomp' | 'bump';
  /** 踩人（或向右推）的一方 */
  by: 0 | 1;
  x: number;
  y: number;
}

/**
 * 雙人對戰：兩個模擬共用同一座塔、同一組易碎計時與道具，鏡頭跟著跑在前面的人。
 * 先出局的人輸；同一步同時出局則比樓層、再比分數。
 */
export class Duel {
  readonly sims: readonly [Simulation, Simulation];
  readonly contacts: DuelContact[] = [];
  readonly stomps: [number, number] = [0, 0];
  winner: DuelWinner | null = null;
  private cooldown = 0;
  private touching = false;

  constructor(readonly seed: number) {
    const a = new Simulation(seed);
    const b = new Simulation(seed, a.tower);
    b.s.crumble = a.s.crumble;
    b.s.taken = a.s.taken;
    // 共用的易碎計時只由其中一方推進；碎掉的板子會重生，落後的人才不會沒路走
    b.ownsWorld = false;
    a.regrow = b.regrow = true;
    a.s.x = -START_OFFSET;
    b.s.x = START_OFFSET;
    b.s.facing = -1;
    this.sims = [a, b];
  }

  get over(): boolean {
    return this.winner !== null;
  }

  step(d0: Dir, d1: Dir): void {
    if (this.over) return;
    const [a, b] = this.sims;
    // 兩邊用同一個領先者推算鏡頭
    a.leadY = b.leadY = Math.max(a.s.y, b.s.y);
    a.leadFloor = b.leadFloor = Math.max(a.s.floor, b.s.floor);
    a.step(d0);
    b.step(d1);
    // 各自推算時還看不到對方這一步的位移，取較深的一邊，天花板與坑底才會對兩人相同
    a.s.camY = b.s.camY = Math.max(a.s.camY, b.s.camY);
    if (this.cooldown > 0) this.cooldown -= 1 / 120;
    if (a.s.status === 'playing' && b.s.status === 'playing') this.collide();
    else this.judge();
  }

  private judge(): void {
    const [a, b] = [this.sims[0].s, this.sims[1].s];
    if (a.status === 'playing') this.winner = 0;
    else if (b.status === 'playing') this.winner = 1;
    else if (a.floor !== b.floor) this.winner = a.floor > b.floor ? 0 : 1;
    else if (a.score !== b.score) this.winner = a.score > b.score ? 0 : 1;
    else this.winner = 'draw';
  }

  private collide(): void {
    const [a, b] = [this.sims[0].s, this.sims[1].s];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (Math.abs(dx) >= BODY_W || Math.abs(dy) >= PLAYER_H) {
      this.touching = false;
      return;
    }

    // 從上方落在對方頭上：自己彈起，對方被踩穿腳下的平台
    const top: 0 | 1 = dy > 0 ? 0 : 1;
    const up = this.sims[top];
    const down = this.sims[top === 0 ? 1 : 0];
    if (Math.abs(dy) > PLAYER_H * 0.5) {
      if (this.cooldown > 0 || up.s.ground >= 0 || up.s.vy - down.s.vy < 1.5) return;
      this.cooldown = STOMP_COOLDOWN;
      up.launch(STOMP_VY);
      down.pushDown(3.5);
      this.stomps[top]++;
      this.contacts.push({ type: 'stomp', by: top, x: down.s.x, y: down.s.y - PLAYER_H });
      return;
    }

    // 並肩：把彼此推開，並交換一部分速度，跑得快的人推得動對方
    const side = dx === 0 ? 1 : Math.sign(dx);
    const push = (BODY_W - Math.abs(dx)) / 2;
    const lim = FIELD_W / 2 - PLAYER_HALF;
    a.x = Math.max(-lim, Math.min(lim, a.x - side * push));
    b.x = Math.max(-lim, Math.min(lim, b.x + side * push));
    // 一方貼牆時由另一方讓出全部空間
    const left = BODY_W - Math.abs(b.x - a.x);
    if (left > 1e-6) {
      if (Math.abs(a.x) >= lim - 1e-6) b.x += side * left;
      else a.x -= side * left;
    }
    const closing = (a.vx - b.vx) * side;
    if (closing > 0) {
      const avg = (a.vx + b.vx) / 2;
      if (!this.touching && closing > 4) {
        this.contacts.push({ type: 'bump', by: Math.abs(a.vx) > Math.abs(b.vx) ? 0 : 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 0.5 });
      }
      a.vx = avg - side * closing * 0.2;
      b.vx = avg + side * closing * 0.2;
    }
    this.touching = true;
  }
}
