import type { MarbleAudio } from './audio';
import { RAILS } from './layout';
import { LAP, MarbleRace, RACE_COLORS, RaceEvent, Racer, cleanNames, fillNames } from './race';
import { S } from './strings';
import type { MarbleScene } from './scene3d';
import { PACE, type MarbleSimulation } from './simulation';
import { ChatMessage, TwitchChat, channelId, parseCommand } from './twitch';

const STREAK_KEY = 'marble_race_streak';
const RACE_RANDOMNESS = 0.6;
/** 自動模式：報名與頒獎各停留幾秒 */
const LOBBY_SECONDS = 25;
const RESULT_SECONDS = 14;

/** 終點線：最上層軌道的起點 */
const FINISH = RAILS.top.point(0);

interface Options {
  auto: boolean;
  channel: string;
  laps: number;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** 比賽流程與轉播介面。名字可能來自聊天室，因此一律走 textContent。 */
export class RaceUi {
  active = false;
  private race: MarbleRace | null = null;
  private names = S.names.slice(0, 8);
  private readonly joined: string[] = [];
  private readonly banned = new Set<string>();
  private readonly kickList = el('div', 'mr-kick');
  private armed: Racer | null = null;
  private pick: string | null = null;
  private laps: number;
  private chat: TwitchChat | null = null;
  private timer = 0;
  private timerEnd = 0;
  private lastCount = 0;
  private lastOrder = '';
  private savedRandomness = 0;
  private directorAt = 0;
  private winnerSeen = false;
  private winAt = -Infinity;
  private readonly goal = el('span', 'mr-tag mr-goal', S.goal);

  private readonly root = el('div', 'mr');
  private readonly setup = el('section', 'mr-setup');
  private readonly lineup = el('div', 'mr-lineup');
  private readonly edit = el('textarea');
  private readonly chatState = el('p', 'mr-chat');
  private readonly startBtn = el('button', 'mr-main', S.start);
  private readonly board = el('ol', 'mr-board');
  private readonly head = el('p', 'mr-head');
  private readonly ticker = el('p', 'mr-ticker');
  private readonly count = el('p', 'mr-count');
  private readonly push = el('button', 'mr-main mr-push');
  private readonly result = el('section', 'mr-result');
  private readonly bar = el('div', 'mr-bar');
  private readonly director = el('button', '', S.toDirector);
  private readonly labels = new Map<Racer, HTMLElement>();
  private tickerTimer = 0;

  constructor(
    host: HTMLElement,
    private readonly scene: MarbleScene,
    private readonly sim: MarbleSimulation,
    private readonly audio: MarbleAudio,
    private readonly options: Options,
    private readonly onChange: () => void
  ) {
    this.laps = options.laps;
    this.buildSetup();
    this.ticker.setAttribute('role', 'status');
    const quit = el('button', '', S.quit);
    quit.onclick = () => this.exit();
    this.director.onclick = () => {
      scene.setMode('director');
      onChange();
    };
    this.push.onclick = () => this.boostPick();
    // 直播中遇到不雅名稱：點排行榜上的觀眾兩下就換掉
    this.board.addEventListener('pointerdown', (e) => {
      const li = (e.target as Element).closest('li');
      const r = li && this.race?.order[Array.from(this.board.children).indexOf(li)];
      if (!r || !this.joined.includes(r.name)) return;
      if (this.armed === r) this.kick(r.name);
      this.armed = this.armed === r ? null : r;
      this.lastOrder = '';
      setTimeout(() => {
        if (this.armed !== r) return;
        this.armed = null;
        this.lastOrder = '';
      }, 3000);
    });
    this.bar.append(this.push, this.director, quit);
    this.root.append(this.goal, this.setup, this.head, this.board, this.ticker, this.count, this.bar, this.result);
    host.append(this.root);
    this.show('');
    if (options.channel) this.connect(options.channel);
  }

  /** 終點前的慢動作 */
  get timeScale(): number {
    const r = this.race;
    if (!r || r.phase !== 'running' || this.winnerSeen) return 1;
    return r.order[0].eta < 2.6 ? 0.45 : 1;
  }

  open(): void {
    if (!this.active) this.savedRandomness = this.sim.randomness;
    this.active = true;
    this.clearRace();
    this.scene.setMode('orbit');
    this.renderLineup();
    this.show('setup');
    if (this.options.auto) this.wait(LOBBY_SECONDS, () => this.start());
    this.onChange();
  }

  exit(): void {
    this.active = false;
    clearTimeout(this.timer);
    this.timerEnd = 0;
    this.clearRace();
    this.sim.randomness = this.savedRandomness;
    this.scene.setMode('orbit');
    this.show('');
    this.onChange();
  }

  boostPick(): void {
    const me = this.race?.racers.find((r) => r.name === this.pick);
    if (me && this.race?.boost(me)) this.paintPush();
  }

  /** 每幀在畫面繪製後呼叫 */
  frame(): void {
    if (this.timerEnd) {
      const left = Math.max(0, Math.ceil((this.timerEnd - performance.now()) / 1000));
      const t = this.root.querySelector('.mr-wait');
      if (t) t.textContent = S.startsIn(left);
    }
    const race = this.race;
    if (!race) return;
    for (const e of race.update()) this.handle(e, race);
    if (race.phase === 'countdown') {
      const n = Math.ceil((race.countdown / 2.4) * 3);
      if (n !== this.lastCount && n > 0) {
        this.lastCount = n;
        this.count.textContent = String(n);
        this.audio.chime('tick');
      }
    }
    const total = LAP * this.laps;
    this.audio.music(race.phase === 'running' && !this.winnerSeen ? Math.max(0, Math.min(1, 1 - race.order[0].eta / total)) : null);
    this.paintBoard(race);
    this.paintLabels(race);
    this.aimDirector(race);
    this.director.hidden = this.scene.mode === 'director';
  }

  private start(): void {
    clearTimeout(this.timer);
    this.timerEnd = 0;
    const names = this.roster();
    if (this.pick && !names.includes(this.pick)) this.pick = null;
    this.clearRace();
    this.sim.randomness = RACE_RANDOMNESS;
    this.race = new MarbleRace(this.sim, names, this.laps);
    this.scene.setColors(new Map(this.race.racers.map((r) => [r.marbleId, r.color])));
    this.scene.directorTarget = this.race.racers[0].marbleId;
    this.scene.setMode('director');
    for (const r of this.race.racers) {
      const tag = el('span', 'mr-tag', r.name);
      tag.style.setProperty('--c', r.color);
      this.labels.set(r, tag);
      this.root.append(tag);
    }
    this.lastCount = 0;
    this.lastOrder = '';
    this.winnerSeen = false;
    this.winAt = -Infinity;
    this.directorAt = 0;
    this.paintPush();
    this.show('race');
    this.onChange();
  }

  private clearRace(): void {
    this.race?.dispose();
    this.race = null;
    this.labels.forEach((t) => t.remove());
    this.labels.clear();
    this.scene.setColors(null);
    this.audio.music(null);
    this.scene.finishShot = false;
    this.count.textContent = '';
    this.ticker.classList.remove('is-on');
  }

  private handle(e: RaceEvent, race: MarbleRace): void {
    if (e.type === 'go') {
      this.count.textContent = S.go;
      this.audio.chime('go');
      this.paintPush();
      setTimeout(() => {
        if (this.race === race) this.count.textContent = '';
      }, 900);
    } else if (e.type === 'lead') {
      this.say(S.lead(e.racer.name, e.passed.name), e.racer);
      this.audio.chime('lead');
    } else if (e.type === 'climb') this.say(S.climb(e.racer.name, e.rank), e.racer);
    else if (e.type === 'lastLap') this.say(S.lastLap(e.racer.name), e.racer);
    else if (e.type === 'boost') this.say(S.boosted(e.racer.name), e.racer);
    else if (e.type === 'finish') {
      this.say(e.rank === 1 ? S.wins(e.racer.name) : S.place(e.racer.name, e.rank), e.racer);
      if (e.rank === 1) {
        this.winnerSeen = true;
        this.winAt = performance.now();
        const m = this.sim.marbles.find((o) => o.id === e.racer.marbleId);
        if (m) this.scene.celebrate(m.pos, [e.racer.color, '#ffe9a8', '#ffffff']);
        this.audio.chime('win');
      }
    } else if (e.type === 'done') this.finish(race);
  }

  private say(text: string, racer: Racer): void {
    this.ticker.textContent = text;
    this.ticker.style.setProperty('--c', racer.color);
    this.ticker.classList.add('is-on');
    clearTimeout(this.tickerTimer);
    this.tickerTimer = window.setTimeout(() => this.ticker.classList.remove('is-on'), 3200);
  }

  /** 平常拍領先者；偶爾切到押注的珠子或最接近的一組纏鬥 */
  private aimDirector(race: MarbleRace): void {
    const now = performance.now();
    this.scene.finishShot = this.winnerSeen ? now - this.winAt < 4500 || race.phase === 'done' : race.phase === 'running' && race.order[0].eta < 6;
    if (now < this.directorAt) return;
    const live = race.order.filter((r) => r.finish === null);
    if (!live.length) return;
    let target = live[0];
    const lead = live[0].eta;
    if (lead > 9 && race.phase === 'running') {
      const roll = Math.random();
      const mine = live.find((r) => r.name === this.pick);
      if (roll < 0.25 && mine) target = mine;
      else if (roll < 0.5) {
        let gap = Infinity;
        for (let i = 1; i < live.length; i++) {
          const g = live[i].eta - live[i - 1].eta;
          if (g < gap) {
            gap = g;
            target = live[i];
          }
        }
      }
      this.directorAt = now + 7000;
    } else this.directorAt = now + 500;
    this.scene.directorTarget = target.marbleId;
  }

  private paintBoard(race: MarbleRace): void {
    const lap = Math.min(this.laps, Math.max(...race.racers.map((r) => r.laps)) + 1);
    this.head.textContent = `${S.lapOf(lap, this.laps)}　${(race.elapsed / PACE).toFixed(0)} ${S.sec}`;
    const key = race.order.map((r, i) => `${r.name}${r.boosts}${r.finish ?? ''}${this.gap(race, i)}`).join();
    if (key === this.lastOrder) return;
    this.lastOrder = key;
    this.board.replaceChildren(
      ...race.order.map((r, i) => {
        const li = el('li', `${r.name === this.pick ? 'is-pick ' : ''}${this.joined.includes(r.name) ? 'is-viewer' : ''}`);
        li.style.setProperty('--c', r.color);
        li.append(el('i'), el('b', '', this.armed === r ? S.kick(r.name) : r.name), el('span', '', this.gap(race, i)));
        return li;
      })
    );
  }

  private gap(race: MarbleRace, i: number): string {
    const r = race.order[i];
    if (r.finish !== null) return i === 0 ? S.champion : `+${((r.finish - race.order[0].finish!) / PACE).toFixed(1)}`;
    if (race.elapsed < 9) return '';
    return i === 0 ? S.leader : `+${Math.max(0, (r.eta - race.order[0].eta) / PACE).toFixed(0)}`;
  }

  private paintLabels(race: MarbleRace): void {
    const f = race.racers.some((r) => r.laps >= this.laps - 1) ? this.scene.project(FINISH) : null;
    this.goal.hidden = !f?.visible;
    if (f?.visible) this.goal.style.transform = `translate(${f.x.toFixed(1)}px, ${(f.y - 34).toFixed(1)}px) translate(-50%, -100%)`;
    this.labels.forEach((tag, r) => {
      const m = this.sim.marbles.find((o) => o.id === r.marbleId);
      const rank = race.order.indexOf(r);
      const wanted = race.phase === 'countdown' || rank < 3 || r.name === this.pick;
      const p = m && wanted ? this.scene.project(m.pos) : null;
      tag.hidden = !p?.visible;
      if (p?.visible) tag.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y - 20).toFixed(1)}px) translate(-50%, -100%)`;
    });
  }

  private paintPush(): void {
    const me = this.race?.racers.find((r) => r.name === this.pick);
    this.push.hidden = !me;
    if (!me) return;
    this.push.textContent = me.boosts > 0 ? S.push(me.name) : S.pushed;
    this.push.disabled = me.boosts <= 0 || this.race?.phase !== 'running';
    this.push.style.setProperty('--c', me.color);
  }

  private finish(race: MarbleRace): void {
    const [first] = race.order;
    let verdict = '';
    if (this.pick) {
      const hit = first.name === this.pick;
      const streak = hit ? this.streak() + 1 : 0;
      this.saveStreak(streak);
      const rank = race.order.findIndex((r) => r.name === this.pick) + 1;
      verdict = hit ? (streak > 1 ? S.streak(streak) : S.right) : S.wrong(this.pick, rank);
    }
    const title = el('h2', '', first.name);
    title.style.setProperty('--c', first.color);
    const list = el('ol');
    race.order.slice(0, 3).forEach((r) => {
      const li = el('li');
      li.style.setProperty('--c', r.color);
      li.append(el('i'), el('b', '', r.name), el('span', '', `${((r.finish ?? 0) / PACE).toFixed(1)} ${S.sec}`));
      list.append(li);
    });
    const again = el('button', 'mr-main', S.again);
    again.onclick = () => this.open();
    const copy = el('button', '', S.copy);
    copy.onclick = () => {
      const text = `${S.share}${race.order.slice(0, 3).map((r, i) => `${i + 1}. ${r.name}`).join('　')}${verdict ? `\n${verdict}` : ''}\n${location.origin}${location.pathname}?race=1`;
      navigator.clipboard.writeText(text).then(
        () => (copy.textContent = S.copied),
        () => (copy.textContent = S.noCopy)
      );
    };
    const back = el('button', '', S.sandbox);
    back.onclick = () => this.exit();
    const actions = el('div', 'mr-actions');
    actions.append(again, copy, back);
    this.result.replaceChildren(el('p', 'mr-kicker', S.champion), title);
    if (verdict) this.result.append(el('p', 'mr-verdict', verdict));
    this.result.append(list, actions);
    // 先讓觀眾看完衝線，再蓋上頒獎卡
    this.wait(1.6, () => {
      if (this.race !== race) return;
      this.show('result');
      if (this.options.auto) this.wait(RESULT_SECONDS, () => this.open());
    });
  }

  private wait(seconds: number, then: () => void): void {
    clearTimeout(this.timer);
    this.timerEnd = performance.now() + seconds * 1000;
    this.timer = window.setTimeout(() => {
      this.timerEnd = 0;
      then();
    }, seconds * 1000);
  }

  private show(view: '' | 'setup' | 'race' | 'result'): void {
    this.root.dataset.view = view;
  }

  // ───────── 報名 ─────────

  private roster(): string[] {
    if (!this.joined.length) return fillNames(this.names, 2, S.names);
    return fillNames(this.joined, 6, S.names);
  }

  private buildSetup(): void {
    const title = el('h2', '', S.title);
    const hint = el('p', '', S.hint);
    const laps = el('div', 'mr-laps');
    laps.setAttribute('role', 'group');
    laps.setAttribute('aria-label', S.lapCount);
    for (const [n, t] of [[2, S.laps2], [3, S.laps3]] as const) {
      const b = el('button', '', t);
      b.setAttribute('aria-pressed', String(n === this.laps));
      b.onclick = () => {
        this.laps = n;
        laps.querySelectorAll('button').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      };
      laps.append(b);
    }
    const names = el('details');
    this.edit.id = 'mr-names';
    this.edit.rows = 6;
    this.edit.value = this.names.join('\n');
    this.edit.oninput = () => {
      this.names = cleanNames(this.edit.value.split('\n'));
      this.renderLineup();
    };
    const editLabel = el('label', '', S.nameHint);
    editLabel.htmlFor = 'mr-names';
    names.append(el('summary', '', S.rename), editLabel, this.edit);

    const chat = el('details');
    const row = el('div', 'mr-row');
    const input = el('input');
    input.id = 'mr-channel';
    input.placeholder = S.channel;
    input.setAttribute('aria-label', S.channel);
    input.autocomplete = 'off';
    input.value = this.options.channel;
    const go = el('button', '', S.connect);
    go.onclick = () => {
      const id = channelId(input.value);
      if (id) this.connect(id);
      else this.chatState.textContent = S.badChannel;
    };
    row.append(input, go);
    this.chatState.textContent = S.chatHint;
    chat.append(el('summary', '', S.chat), row, this.chatState, this.kickList);

    this.startBtn.onclick = () => this.start();
    const close = el('button', '', S.sandbox);
    close.onclick = () => this.exit();
    const actions = el('div', 'mr-actions');
    actions.append(this.startBtn, close);
    const wait = this.options.auto ? el('p', 'mr-wait') : null;
    this.setup.append(title, hint, this.lineup, laps, names, chat, ...(wait ? [wait] : []), actions);
  }

  /** 移除觀眾：這次開著頁面期間不能再報名；比賽中則立刻換成預設名字 */
  private kick(name: string): void {
    this.banned.add(name);
    const i = this.joined.indexOf(name);
    if (i >= 0) this.joined.splice(i, 1);
    if (this.pick === name) this.pick = null;
    const r = this.race?.racers.find((o) => o.name === name);
    if (r && this.race) {
      r.name = S.names.find((n) => !this.race!.racers.some((o) => o.name === n)) ?? '—';
      const tag = this.labels.get(r);
      if (tag) tag.textContent = r.name;
      this.ticker.classList.remove('is-on');
      this.lastOrder = '';
      this.paintPush();
    }
    if (this.root.dataset.view === 'setup') this.renderLineup();
  }

  private renderLineup(): void {
    this.kickList.replaceChildren();
    if (this.joined.length) {
      this.kickList.append(el('p', '', S.kickHint));
      for (const name of this.joined) {
        const b = el('button', '', name);
        b.setAttribute('aria-label', S.kick(name));
        b.onclick = () => this.kick(name);
        this.kickList.append(b);
      }
    }
    this.lineup.replaceChildren(
      ...this.roster().map((name, i) => {
        const b = el('button', '', name);
        b.style.setProperty('--c', RACE_COLORS[i]);
        b.setAttribute('aria-pressed', String(name === this.pick));
        b.onclick = () => {
          this.pick = this.pick === name ? null : name;
          this.renderLineup();
          (this.lineup.children[i] as HTMLElement).focus();
        };
        return b;
      })
    );
    this.startBtn.textContent = this.pick ? S.startWith(this.pick) : S.start;
  }

  private connect(channel: string): void {
    this.chat?.close();
    this.joined.length = 0;
    this.chat = new TwitchChat(channel, (m) => this.onChat(m), (s) => {
      this.chatState.textContent =
        s === 'online' ? S.online(channel)
        : s === 'connecting' ? S.connecting(channel)
        : S.offline;
    });
  }

  private onChat(m: ChatMessage): void {
    const cmd = parseCommand(m.text);
    const [name] = cleanNames([m.user]);
    if (!cmd || !name) return;
    if (cmd === 'boost') {
      const r = this.joined.includes(name) ? this.race?.racers.find((o) => o.name === name) : undefined;
      if (r && this.race?.boost(r)) this.paintPush();
      return;
    }
    if (this.joined.includes(name) || this.banned.has(name)) return;
    this.joined.push(name);
    // 名額滿了就讓最早報名的人讓位，下一場大家都有機會
    if (this.joined.length > RACE_COLORS.length) this.joined.shift();
    if (this.root.dataset.view === 'setup') this.renderLineup();
    else if (this.race) this.say(S.joinedNext(name), this.race.order[0]);
  }

  private streak(): number {
    try {
      return Math.max(0, Number(localStorage.getItem(STREAK_KEY)) || 0);
    } catch {
      return 0;
    }
  }
  private saveStreak(n: number): void {
    try {
      localStorage.setItem(STREAK_KEY, String(n));
    } catch {
      // 無痕模式等情況存不了，不影響比賽
    }
  }
}
