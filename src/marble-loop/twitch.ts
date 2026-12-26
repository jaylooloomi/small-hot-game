export interface ChatMessage {
  user: string;
  text: string;
}
export type ChatCommand = 'join' | 'boost';
export type ChatStatus = 'connecting' | 'online' | 'offline';

/** 解析一行 Twitch IRC；不是聊天訊息就回傳 null */
export function parseChatLine(line: string): ChatMessage | null {
  const m = /^(?:@(\S+) )?:([^!\s]+)!\S+ PRIVMSG #\S+ :(.*)$/.exec(line);
  if (!m) return null;
  const shown = /(?:^|;)display-name=([^;]+)/.exec(m[1] ?? '')?.[1].replace(/\\s/g, ' ').trim();
  return { user: shown || m[2], text: m[3].trim() };
}

export function parseCommand(text: string): ChatCommand | null {
  const word = text.split(/\s+/)[0].toLowerCase().replace(/^！/, '!');
  if (word === '!join' || word === '!加入' || word === '!報名') return 'join';
  if (word === '!boost' || word === '!推') return 'boost';
  return null;
}

/** 頻道名稱或網址 → 合法頻道 ID；不合法回傳空字串 */
export function channelId(input: string): string {
  const id = input.trim().toLowerCase().replace(/^(?:https?:\/\/)?(?:www\.)?twitch\.tv\//, '').replace(/^[@#]/, '').split(/[/?#]/)[0];
  return /^[a-z0-9_]{3,25}$/.test(id) ? id : '';
}

/** 唯讀匿名連線：不需登入、不會發言，也不保存任何觀眾資料。 */
export class TwitchChat {
  private socket: WebSocket | null = null;
  private retry = 0;
  private timer = 0;
  private closed = false;

  constructor(
    private readonly channel: string,
    private readonly onMessage: (m: ChatMessage) => void,
    private readonly onStatus: (s: ChatStatus) => void
  ) {
    this.open();
  }

  close(): void {
    this.closed = true;
    clearTimeout(this.timer);
    this.socket?.close();
  }

  private open(): void {
    this.onStatus('connecting');
    const ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
    this.socket = ws;
    ws.onopen = () => {
      ws.send('CAP REQ :twitch.tv/tags');
      ws.send(`NICK justinfan${10000 + Math.floor(Math.random() * 80000)}`);
      ws.send(`JOIN #${this.channel}`);
    };
    ws.onmessage = (e) => {
      for (const line of String(e.data).split('\r\n')) {
        if (line.startsWith('PING')) ws.send(line.replace('PING', 'PONG'));
        else if (/ 366 /.test(line)) {
          this.retry = 0;
          this.onStatus('online');
        } else {
          const m = parseChatLine(line);
          if (m) this.onMessage(m);
        }
      }
    };
    ws.onclose = () => {
      if (this.closed) return;
      this.onStatus('offline');
      this.timer = window.setTimeout(() => this.open(), Math.min(30000, 1500 * 2 ** this.retry++));
    };
  }
}
