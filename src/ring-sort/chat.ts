/** 聊天室投票：解析留言、統計票數、讀取 Twitch 聊天室。與畫面無關，可單元測試。 */

export interface Vote {
  from: number;
  to: number;
}

/**
 * 解析「2到5」「2 5」「2>5」「2-5」「25」這類留言，回傳 0 起算的桿號。
 * 整句必須就是一個指令，避免把一般聊天誤判成投票。
 */
export function parseVote(text: string, pegs: number): Vote | null {
  const s = text
    .trim()
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/^[!！]/, '');
  const m =
    /^(\d{1,2})\s*(?:號|号)?\s*(?:到|至|去|給|放|to|->|→|>|-|,|，|\s)\s*(\d{1,2})\s*(?:號|号)?$/i.exec(s) ??
    /^(\d)(\d)$/.exec(s);
  if (!m) return null;
  const from = Number(m[1]) - 1;
  const to = Number(m[2]) - 1;
  if (from === to || from < 0 || to < 0 || from >= pegs || to >= pegs) return null;
  return { from, to };
}

export interface Tally extends Vote {
  votes: number;
  leader: string;
}

/** 一人一票，改投會覆蓋；第一張有效票進來才開始倒數，沒人投票不會空等。 */
export class VoteRound {
  private byUser = new Map<string, Vote>();
  private left = 0;

  constructor(readonly seconds: number) {}

  get active(): boolean {
    return this.byUser.size > 0;
  }

  get remaining(): number {
    return Math.max(0, this.left);
  }

  get voters(): number {
    return this.byUser.size;
  }

  cast(user: string, vote: Vote): void {
    if (this.byUser.size === 0) this.left = this.seconds;
    // 重新插入，讓同票時以「最早投且沒改過」的人優先
    this.byUser.delete(user);
    this.byUser.set(user, vote);
  }

  tally(): Tally[] {
    const map = new Map<string, Tally>();
    for (const [user, v] of this.byUser) {
      const key = `${v.from}:${v.to}`;
      const t = map.get(key);
      if (t) t.votes++;
      else map.set(key, { ...v, votes: 1, leader: user });
    }
    return [...map.values()].sort((a, b) => b.votes - a.votes);
  }

  /** 時間到時回傳得票最高者並清空；還沒到回傳 null。 */
  tick(dt: number): Tally | null {
    if (!this.active) return null;
    this.left -= dt;
    if (this.left > 0) return null;
    const winner = this.tally()[0];
    this.clear();
    return winner;
  }

  clear(): void {
    this.byUser.clear();
    this.left = 0;
  }
}

export interface ChatMessage {
  user: string;
  text: string;
}

/** 解析一行 IRC；只取聊天訊息。 */
export function parseIrc(line: string): ChatMessage | null {
  const m = /^(?:@\S+ )?:(\w+)!\S+ PRIVMSG #\S+ :(.*)$/.exec(line);
  return m ? { user: m[1], text: m[2] } : null;
}

export function cleanChannel(input: string): string | null {
  const name = input.trim().toLowerCase().replace(/^https?:\/\/(www\.|m\.)?twitch\.tv\//, '').replace(/^[@#]/, '').split(/[/?]/)[0];
  return /^\w{3,25}$/.test(name) ? name : null;
}

export type ChatStatus = 'connecting' | 'online' | 'offline';

/**
 * 匿名唯讀連線到 Twitch 聊天室：不用登入、不能發言、不需要任何金鑰。
 * 匿名登入並非 Twitch 官方保證的功能，所以斷線會自動重試，遊戲本身不受影響。
 */
export class TwitchChat {
  private ws: WebSocket | null = null;
  private retry = 0;
  private timer = 0;
  private closed = false;

  constructor(
    private channel: string,
    private onMessage: (m: ChatMessage) => void,
    private onStatus: (s: ChatStatus) => void,
    private url = 'wss://irc-ws.chat.twitch.tv:443'
  ) {
    this.open();
  }

  private open(): void {
    this.onStatus('connecting');
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.onopen = () => {
      ws.send(`NICK justinfan${Math.floor(10000 + Math.random() * 80000)}`);
      ws.send(`JOIN #${this.channel}`);
    };
    ws.onmessage = (e) => {
      for (const line of String(e.data).split('\r\n')) {
        if (line.startsWith('PING')) ws.send(line.replace('PING', 'PONG'));
        else if (/ 366 | JOIN #/.test(line) && !line.includes('PRIVMSG')) {
          this.retry = 0;
          this.onStatus('online');
        } else {
          const msg = parseIrc(line);
          if (msg) this.onMessage(msg);
        }
      }
    };
    ws.onclose = () => {
      if (this.closed) return;
      this.onStatus('offline');
      this.timer = window.setTimeout(() => this.open(), Math.min(30000, 1500 * 2 ** this.retry++));
    };
  }

  close(): void {
    this.closed = true;
    window.clearTimeout(this.timer);
    this.ws?.close();
  }
}
