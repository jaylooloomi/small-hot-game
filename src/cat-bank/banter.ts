export type Mood = 'pinch' | 'jam' | 'perfect' | 'lucky' | 'bored' | 'fever' | 'late';

/** 貓的台詞。貓是嘴賤的那個，玩家才是出糗的那個。 */
const LINES: Record<Mood, readonly string[]> = {
  pinch: ['喵哈哈哈！', '那是門，不是握手', '手借我當門擋？', '第幾次了？', '我什麼都沒看到'],
  jam: ['你是不是手滑', '兩枚？貪心喔', '卡住了啦', '快推，我拉不動', '門要壞了喵'],
  perfect: ['嗯，還行', '手速可以喔', '剛剛是運氣吧', '好啦，承認你厲害'],
  lucky: ['粉紅色！我的！', '這枚特別好吃', '再來一枚這個'],
  bored: ['……在嗎？', '餓了', '硬幣在桌上，看到沒', '我可以等，但會記仇'],
  fever: ['停不下來！', '再來！再來！', '肚子還有位子'],
  late: ['快快快！', '最後幾口！'],
};

/** 挑台詞：同一種情緒連續兩次不會講一樣的話 */
export class Banter {
  private last = new Map<Mood, number>();

  constructor(private rand: () => number = Math.random) {}

  say(mood: Mood): string {
    const lines = LINES[mood];
    const prev = this.last.get(mood);
    let i = Math.floor(this.rand() * (prev === undefined ? lines.length : lines.length - 1));
    if (prev !== undefined && i >= prev) i++;
    this.last.set(mood, i);
    return lines[i];
  }
}

/** 每日同題：全台灣同一天拿到同一份錢堆 */
export function dailySeed(now: Date): { seed: number; label: string } {
  const tw = new Date(now.getTime() + 8 * 3600_000);
  const [y, m, d] = [tw.getUTCFullYear(), tw.getUTCMonth() + 1, tw.getUTCDate()];
  return { seed: y * 10000 + m * 100 + d, label: `${m}/${d}` };
}
