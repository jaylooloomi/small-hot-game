import type { SeededRng } from '../engine/prng';
import {
  BUTTON_Z,
  COIN_BUTTON_Y,
  COIN_DECK_Y,
  COIN_H,
  COIN_R,
  DECK_Y,
  DOOR_X,
  SLOT_Z,
} from './layout';
import { Ease, Track } from './timeline';

export type CoinKind = 'silver' | 'gold' | 'copper' | 'lucky';

export interface CoinRest {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  kind: CoinKind;
}

export type BankEvent =
  | 'pick'
  | 'drop'
  | 'whirr'
  | 'doorOpen'
  | 'tap'
  | 'drag'
  | 'jam'
  | 'tug'
  | 'confused'
  | 'poke'
  | 'pop'
  | 'clink'
  | 'pat'
  | 'doorClose'
  | 'purr';

/** 每一輪的亂數劇本：同一套流程，細節每次不同。 */
export interface CyclePlan {
  coins: 1 | 2;
  /** 整體節奏倍率 */
  tempo: number;
  landX: number;
  landZ: number;
  landSpin: number;
  /** 放下前手在空中猶豫的次數 */
  hesitate: number;
  /** 貓用左掌（-1，畫面左）或右掌（1） */
  pawSide: -1 | 1;
  /** 抓之前先試探拍幾下 */
  taps: number;
  /** 先探頭看多久才伸手 */
  stare: number;
  /** 頭探出多少（0 = 躲在暗處、1 = 整顆頭出來） */
  headOut: number;
  headTilt: number;
  look: number;
  pullDur: number;
  handYaw: number;
  handPitch: number;
  /** 兩枚硬幣並排卡住，或疊歪卡住 */
  jamStyle: 'side' | 'stacked';
  tugs: number;
  /** 要戳幾下才會通 */
  pokes: number;
  /** 通了之後貓會不會拍一下手指 */
  patsFinger: boolean;
  /** 挑戰模式：手先就位，等玩家抓門打開的時機才戳 */
  skill: boolean;
}

export function createPlan(rng: SeededRng, coins: 1 | 2, skill = false): CyclePlan {
  const plan: CyclePlan = {
    coins,
    tempo: rng.range(0.88, 1.14),
    landX: rng.range(-0.1, 0.1),
    landZ: rng.range(-0.06, 0.08),
    landSpin: rng.range(-1.4, 1.4),
    hesitate: rng.next() < 0.3 ? 1 : 0,
    pawSide: rng.next() < 0.5 ? -1 : 1,
    taps: rng.int(0, 3),
    stare: rng.range(0.15, 0.95),
    headOut: rng.range(0.62, 1),
    headTilt: rng.range(-0.28, 0.28),
    look: rng.range(-0.5, 0.5),
    pullDur: rng.range(0.34, 0.68),
    handYaw: rng.range(-0.14, 0.14),
    handPitch: rng.range(-0.08, 0.1),
    jamStyle: rng.next() < 0.5 ? 'side' : 'stacked',
    tugs: rng.int(2, 4),
    pokes: rng.int(1, 3),
    patsFinger: rng.next() < 0.45,
    skill,
  };
  // 挑戰模式講求節奏：砍掉純表演的停頓，保留所有動作變化
  if (skill) {
    plan.hesitate = 0;
    plan.taps = Math.min(plan.taps, 1);
    plan.stare *= 0.25;
    plan.tugs = 2;
    plan.pokes = Math.min(plan.pokes, 2);
    plan.patsFinger = false;
  }
  return plan;
}

const SCALARS = [
  'hx', 'hy', 'hz', 'hYaw', 'hPitch', 'grip', 'poke',
  'door', 'button', 'jam', 'rattle', 'gear',
  'cat', 'headYaw', 'headPitch', 'headRoll', 'ears',
  'px', 'py', 'pz', 'pawPitch',
] as const;
export type Channel = (typeof SCALARS)[number];

const COIN_CHANNELS = ['x', 'y', 'z', 'rx', 'ry', 'rz'] as const;
type CoinChannel = (typeof COIN_CHANNELS)[number];
export type CoinPose = Record<CoinChannel, number>;
export type Pose = Record<Channel, number>;

export const HAND_HOME = { x: 7.4, y: 4.6, z: 7.2 };
const PINCH_YAW = 0.62;
const PINCH_PITCH = 0.72;
const POKE_YAW = 0.95;
const POKE_PITCH = 0.5;
/** 捏住硬幣右前緣，不是捏在正中央 */
const GRIP_OFFSET = { x: 0.17, y: 0.02, z: 0.15 };
/** 兩枚硬幣各自偏離門中心的距離 */
const JAM_SPREAD = 0.275;
/** 硬幣外側頂到導軌前緣時的圓心位置 */
export const JAM_Z = SLOT_Z + COIN_R - 0.02;

export function neutralPose(): Pose {
  return {
    hx: HAND_HOME.x, hy: HAND_HOME.y, hz: HAND_HOME.z,
    hYaw: PINCH_YAW, hPitch: PINCH_PITCH, grip: 0, poke: 0,
    door: 0, button: 0, jam: 0, rattle: 0, gear: 0,
    cat: 0, headYaw: 0, headPitch: 0, headRoll: 0, ears: 0,
    px: DOOR_X, py: DECK_Y + 0.3, pz: -0.95, pawPitch: 0,
  };
}

export interface Gate {
  t: number;
  /** 自動模式下等多久就自己伸手 */
  autoDelay: number;
}

export interface Cycle {
  plan: CyclePlan;
  duration: number;
  gates: Gate[];
  /** coin：這個事件屬於哪一枚硬幣（目前只有 clink 會帶） */
  events: { t: number; name: BankEvent; coin?: number }[];
  coinKinds: CoinKind[];
  pose(t: number): Pose;
  coins(t: number): CoinPose[];
}

export function buildCycle(rng: SeededRng, plan: CyclePlan, picks: CoinRest[]): Cycle {
  if (picks.length !== plan.coins) throw new Error('picks must match plan.coins');
  const n0 = neutralPose();
  const ch = Object.fromEntries(SCALARS.map((k) => [k, new Track(n0[k])])) as Record<Channel, Track>;
  const cs = picks.map(
    (p) =>
      Object.fromEntries(COIN_CHANNELS.map((k) => [k, new Track(p[k])])) as Record<CoinChannel, Track>
  );
  const events: Cycle['events'] = [];
  const gates: Gate[] = [];
  const ev = (t: number, name: BankEvent, coin?: number): void => void events.push({ t, name, coin });
  const j = (amp: number): number => rng.range(-amp, amp);
  const s = (sec: number): number => sec * plan.tempo * rng.range(0.92, 1.08);
  const move = (
    t: number,
    dur: number,
    to: Partial<Pose>,
    ease: Ease = 'inOut'
  ): number => {
    for (const k of Object.keys(to) as Channel[]) ch[k].to(t, dur, to[k] as number, ease);
    return t + dur;
  };
  const moveCoin = (
    i: number,
    t: number,
    dur: number,
    to: Partial<CoinPose>,
    ease: Ease = 'inOut'
  ): void => {
    for (const k of Object.keys(to) as CoinChannel[]) cs[i][k].to(t, dur, to[k] as number, ease);
  };
  const two = plan.coins === 2;
  const stacked = two && plan.jamStyle === 'stacked';

  // ── 1. 人手從畫面右側進來，從錢堆捏起硬幣 ───────────────────────────
  const a = picks[0];
  const at = (c: { x: number; y: number; z: number }): Partial<Pose> => ({
    hx: c.x + GRIP_OFFSET.x,
    hy: c.y + GRIP_OFFSET.y,
    hz: c.z + GRIP_OFFSET.z,
  });
  let t = 0;
  const yaw = PINCH_YAW + plan.handYaw;
  const pitch = PINCH_PITCH + plan.handPitch;
  t = move(t, s(0.75), { ...at({ x: a.x, y: a.y + 0.55, z: a.z }), hYaw: yaw, hPitch: pitch }, 'out');
  t = move(t, s(0.2), at(a), 'inOut');
  t = move(t, s(0.13), { grip: 1 });
  ev(t, 'pick');
  if (two) {
    // 不小心黏到第二枚：第一枚剛離開錢堆，旁邊那枚就被指尖帶起、貼到底下
    const up = 0.5;
    const b = picks[1];
    moveCoin(1, t, 0.1, { y: a.y + up * 0.55, x: b.x, z: b.z }, 'out');
    move(t, 0.2, at({ x: a.x, y: a.y + up, z: a.z }));
    moveCoin(0, t, 0.2, { y: a.y + up });
    moveCoin(1, t + 0.1, 0.1, { x: a.x + 0.13, y: a.y + up - COIN_H, z: a.z - 0.06 });
    t += 0.2;
  }

  const carry = (dur: number, to: { x: number; y: number; z: number }, ease: Ease = 'inOut'): void => {
    move(t, dur, at(to), ease);
    moveCoin(0, t, dur, { ...to, rx: 0.16, rz: -0.1 }, ease);
    if (two) moveCoin(1, t, dur, { x: to.x + 0.13, y: to.y - COIN_H, z: to.z - 0.06, rx: 0.16, rz: -0.1 }, ease);
    t += dur;
  };
  const land = { x: DOOR_X + plan.landX, y: COIN_BUTTON_Y, z: BUTTON_Z + plan.landZ };
  carry(s(0.3), { x: a.x + j(0.1), y: a.y + rng.range(0.8, 1.1), z: a.z - 0.1 });
  carry(s(0.55), { x: land.x + 0.1, y: land.y + rng.range(0.5, 0.75), z: land.z + 0.18 });
  for (let i = 0; i < plan.hesitate; i++) {
    carry(s(0.24), { x: land.x + j(0.12), y: land.y + 0.42, z: land.z + 0.1 });
    carry(s(0.2), { x: land.x + j(0.08), y: land.y + 0.56, z: land.z + 0.14 });
  }

  // ── 2. 放到「PRESS HERE」按鈕上，放手 ───────────────────────────────
  const dropDur = s(0.22);
  move(t, dropDur, at(land), 'in');
  const spin = a.ry + plan.landSpin * 0.25;
  if (two) {
    const lead = stacked ? 0.19 : JAM_SPREAD;
    moveCoin(0, t, dropDur, { x: land.x - 0.02, y: land.y + COIN_H, z: land.z, rx: 0, rz: 0 }, 'in');
    moveCoin(1, t, dropDur, { x: land.x + 0.11, y: land.y, z: land.z, rx: 0, rz: 0 }, 'in');
    t += dropDur;
    // 放手瞬間第二枚滑開，兩枚攤在投幣台上
    moveCoin(0, t, 0.16, { x: DOOR_X - lead, ry: spin }, 'out');
    // 先滑出去、邊緣離開下面那枚才落下
    moveCoin(0, t + 0.12, 0.06, { y: stacked ? land.y + COIN_H * 0.7 : land.y, rz: stacked ? -0.12 : 0 }, 'in');
    moveCoin(1, t, 0.16, { x: DOOR_X + lead, z: land.z + j(0.03), ry: picks[1].ry + 0.3 }, 'out');
  } else {
    moveCoin(0, t, dropDur, { ...land, rx: 0.05, rz: 0.04, ry: spin }, 'in');
    t += dropDur;
  }
  ev(t, 'drop');
  move(t - 0.05, 0.1, { button: 1 }, 'out');
  move(t, 0.14, { grip: 0 });
  // 手收回去；路徑帶弧度，不會直線穿過屋子
  move(t + 0.1, s(0.32), { hx: land.x + 1.5, hy: land.y + 1.3, hz: land.z + 1.4 }, 'in');
  move(t + 0.45, s(0.5), { hx: HAND_HOME.x, hy: HAND_HOME.y, hz: HAND_HOME.z }, 'out');

  // ── 3. 發條啟動、門彈開、貓探頭 ─────────────────────────────────────
  t += s(0.42);
  ev(t, 'whirr');
  move(t, 0.12, { gear: 1 });
  t += s(0.22);
  ev(t, 'doorOpen');
  move(t, s(0.3), { door: 1 }, 'back');
  move(t + 0.05, s(0.42), { cat: plan.headOut * 0.72, headPitch: 0.05, headRoll: plan.headTilt * 0.4 }, 'out');
  t += s(0.36);
  move(t, s(0.24), { headYaw: plan.look, headRoll: plan.headTilt });
  t += plan.stare * 0.6;
  move(t, s(0.2), { headYaw: 0, headPitch: 0.34, headRoll: plan.headTilt * 0.5, cat: plan.headOut });
  t += plan.stare * 0.4;

  // ── 4. 伸出貓掌：先試探，再壓住往屋裡拖 ─────────────────────────────
  const side = plan.pawSide;
  const targetCoinX = two ? DOOR_X : land.x;
  const pressY = land.y + (stacked ? COIN_H * 1.5 : COIN_H * 0.6);
  move(t, s(0.12), { px: DOOR_X + side * 0.26, py: DECK_Y + 0.12, pz: 0.12, pawPitch: 0.5 });
  t += s(0.13);
  t = move(t, s(0.24), { px: targetCoinX, py: pressY + 0.4, pz: land.z + 0.02, pawPitch: 0.35 }, 'out');
  for (let i = 0; i < plan.taps; i++) {
    const hit = s(0.085);
    move(t, hit, { py: pressY + 0.01, pawPitch: 0 }, 'in');
    t += hit;
    ev(t, 'tap');
    for (let c = 0; c < plan.coins; c++) {
      moveCoin(c, t, 0.06, { ry: cs[c].ry.last + j(0.35) }, 'out');
    }
    t = move(t + 0.03, s(0.12), { py: pressY + rng.range(0.16, 0.34), px: targetCoinX + j(0.05), pawPitch: 0.3 }, 'out');
  }
  t = move(t, s(0.1), { py: pressY, px: targetCoinX, pawPitch: 0 }, 'in');
  ev(t, 'tap');
  t += s(0.08);
  ev(t, 'drag');
  move(t + plan.pullDur * 0.6, 0.12, { button: 0 });

  const retreatPaw = (when: number, dur: number): void => {
    move(when, dur, { px: DOOR_X + side * 0.12, py: DECK_Y + 0.3, pz: -0.95, pawPitch: 0 }, 'inOut');
  };
  const swallow = (i: number, when: number, fromPaw: boolean): number => {
    // 導軌把硬幣導到正中央，過了門檻就翻落進錢箱
    const fall = when + (fromPaw ? 0 : 0.16);
    moveCoin(i, fall, 0.2, { y: DECK_Y - 0.75, rx: -1.9 + j(0.4) }, 'in');
    ev(fall + 0.24, 'clink', i);
    return fall + 0.2;
  };

  if (!two) {
    const d = plan.pullDur;
    // 先對準導軌再穿過去，硬幣才不會切過柱子
    move(t, d * 0.5, { px: DOOR_X + plan.landX * 0.3, pz: 0.36, py: COIN_DECK_Y + 0.03 }, 'in');
    moveCoin(0, t, d * 0.5, { x: DOOR_X + plan.landX * 0.3, z: 0.36, y: COIN_DECK_Y, rx: 0, rz: 0, ry: cs[0].ry.last + j(0.4) }, 'in');
    move(t + d * 0.5, d * 0.5, { px: DOOR_X, pz: -0.62 }, 'out');
    moveCoin(0, t + d * 0.5, d * 0.5, { x: DOOR_X, z: -0.62 }, 'out');
    move(t, d, { cat: 0.25, headPitch: 0.22 }, 'inOut');
    t += d;
    swallow(0, t, true);
    retreatPaw(t + 0.05, 0.2);
    t += s(0.28);
  } else {
    // ── 5. 兩枚一起拖：外緣頂到導軌，卡死 ─────────────────────────────
    const spread = stacked ? 0.21 : JAM_SPREAD;
    const jamZ = JAM_Z;
    const d = plan.pullDur * 0.6;
    const yA = stacked ? COIN_DECK_Y + COIN_H * 0.75 : COIN_DECK_Y;
    move(t, d, { px: DOOR_X, pz: jamZ, py: yA + 0.03 }, 'in');
    moveCoin(0, t, d, { x: DOOR_X - spread, z: jamZ + j(0.012), y: yA, rz: stacked ? -0.2 : 0 }, 'in');
    moveCoin(1, t, d, { x: DOOR_X + spread, z: jamZ + j(0.012), y: COIN_DECK_Y, rz: 0 }, 'in');
    move(t, d, { cat: 0.55, headPitch: 0.3 });
    t += d;
    ev(t, 'jam');
    move(t, 0.12, { jam: 1, rattle: 0.8 }, 'out');
    // 貓不信邪，連拉好幾下
    for (let i = 0; i < plan.tugs; i++) {
      const back = rng.range(0.05, 0.11);
      const up = s(rng.range(0.1, 0.2));
      const dn = s(0.09);
      move(t, up, { pz: jamZ + back, cat: 0.68 + j(0.06), headRoll: j(0.2) });
      for (const c of [0, 1]) moveCoin(c, t, up, { z: jamZ + back, ry: cs[c].ry.last + j(0.12) });
      t += up;
      move(t, dn, { pz: jamZ, cat: 0.5 }, 'in');
      for (const c of [0, 1]) moveCoin(c, t, dn, { z: jamZ + j(0.012) }, 'in');
      t += dn;
      ev(t, 'tug');
    }
    // 掌心打滑縮回去，歪頭看鏡頭求救
    move(t, 0.12, { py: COIN_DECK_Y + 0.34, pz: 0.1 }, 'out');
    retreatPaw(t + 0.12, 0.22);
    t += s(0.34);
    ev(t, 'confused');
    move(t, s(0.28), {
      cat: 0.62, headPitch: -0.16, headYaw: 0.24 + j(0.12),
      headRoll: (rng.next() < 0.5 ? -1 : 1) * rng.range(0.24, 0.42), ears: 1,
    }, 'out');
    t += s(0.5);
    // 門想關、關不起來，一直夾硬幣
    move(t, 0.2, { cat: 0.2, door: 0.72, rattle: 1 }, 'in');
    t += 0.24;

    // ── 6. 人手伸進來，用食指把硬幣推進去 ─────────────────────────────
    // 疊著卡的一定先推上面那枚
    const first = stacked || rng.next() < 0.5 ? 0 : 1;
    const second = 1 - first;
    const cx = [DOOR_X - spread, DOOR_X + spread];
    const touch = (i: number, z: number): Partial<Pose> => ({
      hx: cx[i] + 0.02, hy: COIN_DECK_Y + 0.075, hz: z + COIN_R * 0.72,
    });
    const firstDelay = rng.range(0.5, 1.5);
    if (!plan.skill) gates.push({ t, autoDelay: firstDelay });
    move(t + 0.02, 0.1, { poke: 1, hYaw: POKE_YAW + plan.handYaw, hPitch: POKE_PITCH + plan.handPitch });
    t = move(t + 0.12, s(0.62), { hx: cx[first] + 0.12, hy: COIN_DECK_Y + 0.4, hz: jamZ + 0.75 }, 'out');
    if (plan.skill) gates.push({ t, autoDelay: firstDelay });
    for (let i = 0; i < plan.pokes - 1; i++) {
      if (i > 0) gates.push({ t, autoDelay: rng.range(0.1, 0.45) });
      t = move(t, s(0.16), touch(first, jamZ), 'in');
      ev(t, 'poke');
      const give = rng.range(0.025, 0.05);
      move(t, 0.07, { hz: jamZ - give + COIN_R * 0.72 }, 'out');
      moveCoin(first, t, 0.07, { z: jamZ - give, rz: (stacked && first === 0 ? -0.2 : 0) + j(0.1) }, 'out');
      moveCoin(second, t, 0.07, { z: jamZ + give * 0.5 }, 'out');
      t += 0.1;
      moveCoin(first, t, 0.12, { z: jamZ, rz: stacked && first === 0 ? -0.2 : 0 });
      moveCoin(second, t, 0.12, { z: jamZ });
      t = move(t, s(0.2), { hx: cx[first] + 0.1 + j(0.06), hy: COIN_DECK_Y + 0.3, hz: jamZ + 0.6 }, 'out');
    }
    if (plan.pokes > 1) gates.push({ t, autoDelay: rng.range(0.15, 0.5) });

    // 關鍵一推：第一枚擠進中線彈進去，第二枚跟著被掃進去
    t = move(t, s(0.18), touch(first, jamZ), 'in');
    ev(t, 'poke');
    move(t, 0.1, { door: 1 }, 'out');
    move(t, 0.2, { cat: 0.05, ears: 0, headRoll: 0, headYaw: 0, headPitch: 0.1 });
    moveCoin(second, t, 0.16, { x: DOOR_X + (second === 0 ? -1 : 1) * 0.42, y: COIN_DECK_Y, rz: 0, z: jamZ + 0.12 }, 'out');
    move(t, 0.2, { hx: DOOR_X + 0.02, hz: 0.42 }, 'in');
    moveCoin(first, t, 0.2, { x: DOOR_X, z: 0.42 - COIN_R * 0.72, y: COIN_DECK_Y, rz: 0 }, 'in');
    t += 0.2;
    ev(t, 'pop');
    move(t, 0.12, { rattle: 0.35 });
    moveCoin(first, t, 0.2, { z: -0.62 }, 'out');
    swallow(first, t, false);
    t = move(t, s(0.2), { hx: cx[second] + 0.16, hy: COIN_DECK_Y + 0.24, hz: jamZ + 0.55 }, 'out');
    const zB = jamZ + 0.12;
    t = move(t, s(0.14), { hx: DOOR_X + (second === 0 ? -1 : 1) * 0.42 + 0.02, hy: COIN_DECK_Y + 0.075, hz: zB + COIN_R * 0.72 }, 'in');
    ev(t, 'poke');
    move(t, 0.22, { hx: DOOR_X + 0.02, hz: 0.5 }, 'out');
    moveCoin(second, t, 0.22, { x: DOOR_X, z: 0.5 - COIN_R * 0.72 }, 'out');
    t += 0.22;
    ev(t, 'pop');
    moveCoin(second, t, 0.22, { z: -0.62 }, 'out');
    swallow(second, t, false);
    move(t, 0.2, { rattle: 0, jam: 0 });

    if (plan.patsFinger) {
      // 貓探出來拍一下手指：「謝啦」
      move(t, s(0.2), { hx: DOOR_X + 0.12, hy: COIN_DECK_Y + 0.16, hz: 0.86 }, 'out');
      t += s(0.3);
      move(t, s(0.22), { cat: 0.6, headPitch: 0.24 }, 'out');
      move(t, 0.14, { px: DOOR_X + side * 0.26, py: DECK_Y + 0.12, pz: 0.12, pawPitch: 0.4 });
      t = move(t + 0.14, s(0.2), { px: DOOR_X + 0.12, py: COIN_DECK_Y + 0.55, pz: 0.72 }, 'out');
      const pats = rng.int(1, 2);
      for (let i = 0; i < pats; i++) {
        t = move(t, 0.1, { py: COIN_DECK_Y + 0.33, pawPitch: 0.1 }, 'in');
        ev(t, 'pat');
        move(t, 0.06, { hy: COIN_DECK_Y + 0.12 }, 'out');
        move(t + 0.06, 0.08, { hy: COIN_DECK_Y + 0.16 });
        t = move(t + 0.03, 0.13, { py: COIN_DECK_Y + 0.55, pawPitch: 0.35 }, 'out');
      }
      retreatPaw(t, 0.28);
    }
    move(t + 0.04, s(0.34), { hx: DOOR_X + 1.9, hy: COIN_DECK_Y + 1.5, hz: 2.6 }, 'in');
    const out = s(0.45);
    move(t + 0.42, out, { hx: HAND_HOME.x, hy: HAND_HOME.y, hz: HAND_HOME.z }, 'out');
    move(t + 0.44 + out, 0.1, { poke: 0 });
    t += s(0.4);
  }

  // ── 7. 滿足地縮回去、關門，回到起始姿勢（接縫完全一致）────────────────
  ev(t, 'purr');
  t = move(t, s(0.18), { cat: 0.42, headPitch: 0.26, headRoll: -plan.headTilt * 0.6, headYaw: 0 }, 'out');
  t = move(t, s(0.16), { headPitch: 0 });
  t = move(t, s(0.3), { cat: 0, headRoll: 0 }, 'in');
  move(t - 0.04, 0.24, { door: 0 }, 'in');
  t += 0.2;
  ev(t, 'doorClose');
  move(t, 0.2, { gear: 0 });
  t += 0.3;
  move(t, 0.12, {
    hx: n0.hx, hy: n0.hy, hz: n0.hz, hYaw: n0.hYaw, hPitch: n0.hPitch, grip: 0, poke: 0,
    px: n0.px, py: n0.py, pz: n0.pz, pawPitch: 0, headYaw: 0, headPitch: 0, headRoll: 0,
    ears: 0, cat: 0, rattle: 0, jam: 0, button: 0, door: 0, gear: 0,
  });
  t += 0.35;

  events.sort((p, q) => p.t - q.t);
  return {
    plan,
    duration: t,
    gates,
    events,
    coinKinds: picks.map((p) => p.kind),
    pose: (time) => Object.fromEntries(SCALARS.map((k) => [k, ch[k].at(time)])) as Pose,
    coins: (time) =>
      cs.map((c) => Object.fromEntries(COIN_CHANNELS.map((k) => [k, c[k].at(time)])) as CoinPose),
  };
}
