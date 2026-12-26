/** 同一組關卡的兩種玩法：每日挑戰（全世界同一天同一組）與下戰帖（分享連結）。 */
export interface Duel {
  seed: number;
  level: number;
}

/** 台灣時間的日期，讓同一場直播的觀眾跨時區也玩到同一組。 */
export function dailyKey(now = new Date()): string {
  return new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}

export function dailySeed(key: string): number {
  let h = 0x811c9dc5;
  for (const ch of `bubble-${key}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
  return (h >>> 0) || 1;
}

/** 連結來自外部，數值不合理就當作沒有戰帖。 */
export function parseDuel(search: string): Duel | null {
  const q = new URLSearchParams(search);
  const seed = Number(q.get('duel'));
  const level = Number(q.get('beat'));
  const ok = (n: number, max: number): boolean => Number.isInteger(n) && n >= 1 && n <= max;
  return ok(seed, 0xffffffff) && ok(level, 999) ? { seed, level } : null;
}

export function duelUrl(base: string, d: Duel): string {
  const u = new URL(base);
  u.search = '';
  u.hash = '';
  u.searchParams.set('duel', String(d.seed));
  u.searchParams.set('beat', String(d.level));
  return u.href;
}

export interface CardData {
  shot: HTMLCanvasElement;
  level: number;
  score: number;
  combo: number;
  rank: string;
  house: string;
  label: string;
}

export const CARD_W = 1080;
export const CARD_H = 1350;

/** 戰績圖：上方是輸掉那一刻的實際畫面，下方是成績。 */
export function drawCard(d: CardData): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const g = c.getContext('2d')!;
  const font = (px: number): string => `900 ${px}px "Zen Maru Gothic", "Noto Sans TC", sans-serif`;
  g.fillStyle = '#fffdf7';
  g.fillRect(0, 0, CARD_W, CARD_H);
  g.drawImage(d.shot, 0, 0, CARD_W, 810);
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.font = font(92);
  g.lineWidth = 26;
  g.strokeStyle = '#26301c';
  g.strokeText('啵啵快手機', CARD_W / 2, 118);
  g.fillStyle = '#fffdf7';
  g.fillText('啵啵快手機', CARD_W / 2, 118);

  g.fillStyle = '#ffd23c';
  g.beginPath();
  g.roundRect(CARD_W / 2 - 230, 772, 460, 76, 38);
  g.fill();
  g.fillStyle = '#26301c';
  g.font = font(38);
  g.fillText(`${d.label}・${d.house}`, CARD_W / 2, 824, 420);
  g.font = font(128);
  g.fillText(`第 ${d.level} 關`, CARD_W / 2, 985);
  g.font = font(44);
  g.fillText(d.rank, CARD_W / 2, 1062, 980);
  [['分數', d.score.toLocaleString()], ['最高連擊', String(d.combo)]].forEach(([k, v], i) => {
    const x = CARD_W * (i ? 0.7 : 0.3);
    g.globalAlpha = 0.65;
    g.font = font(34);
    g.fillText(k, x, 1144);
    g.globalAlpha = 1;
    g.font = font(68);
    g.fillText(v, x, 1218);
  });
  g.fillStyle = '#ff5a1f';
  g.fillRect(0, 1268, CARD_W, 82);
  g.fillStyle = '#2a0d02';
  g.font = font(40);
  g.fillText('同一組關卡，換你來', CARD_W / 2, 1323);
  return c;
}
