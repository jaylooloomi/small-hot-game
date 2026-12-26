import './ringSort.css';
import { SeededRng, generateSeed } from '../engine/prng';
import { RingSound, SoundMode } from './audio';
import { ChatMessage, ChatStatus, TwitchChat, VoteRound, cleanChannel, parseVote } from './chat';
import {
  Board,
  Move,
  PuzzleLevel,
  applyMove,
  cloneBoard,
  dailyKey,
  dailySeed,
  generateForLevel,
  generateLevel,
  isPegComplete,
  isSolved,
  movableCount,
  progressOf,
  solve,
  specForShow,
  starsFor,
  usefulMoves,
  visibleRun,
} from './puzzle';
import { RingSortScene } from './scene';
import { TROPHIES, nextTrophy } from './trophies';
import { Theme, rollTheme, themeName } from './themes';

const KEY_LEVEL = 'pawty_ring_level';
const KEY_BEST = 'pawty_best_ring';
const KEY_STREAK = 'pawty_ring_streak';
const KEY_DAILY = 'pawty_ring_daily';
const KEY_CHANNEL = 'pawty_ring_channel';
const KEY_STARS = 'pawty_ring_stars';
const KEY_TROPHY = 'pawty_ring_trophy';
const KEY_MARKS = 'pawty_ring_marks';
const KEY_SOUND = 'pawty_ring_sound';

const svg = (body: string): string =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICON = {
  back: svg('<path d="m15 18-6-6 6-6"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
  hint: svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2h5.200c0-.8.4-1.500 1-2A6 6 0 0 0 12 3z"/>'),
  peg: svg('<path d="M12 3v15M5 20h14M19 6v6M16 9h6"/>'),
  restart: svg('<path d="M3 12a9 9 0 1 0 3-6.700L3 8"/><path d="M3 3v5h5"/>'),
  shuffle: svg('<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
  auto: svg('<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13v2M15 13v2"/>'),
  hand: svg('<path d="M8 12V5a1.500 1.500 0 0 1 3 0v6M11 10V4a1.500 1.500 0 0 1 3 0v7M14 11V6a1.500 1.500 0 0 1 3 0v8a7 7 0 0 1-7 7c-3 0-4-1.500-6.500-5.500a1.600 1.600 0 0 1 2.700-1.700L8 15"/>'),
  all: svg('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  sfx: svg('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.500 8.500a5 5 0 0 1 0 7"/>'),
  off: svg('<path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/>'),
  marks: svg('<circle cx="6.500" cy="7" r="3.500"/><path d="M17.500 3.500 21 10h-7zM3.500 14.500h6v6h-6zM17.500 14v7M14 17.500h7"/>'),
  eye: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
};

const SOUND_LABEL: Record<SoundMode, string> = { all: '音樂＋音效', sfx: '只有音效', off: '靜音' };
const SPEEDS = [1, 2, 4] as const;

function readNumber(key: string, fallback: number): number {
  try {
    const n = Number(localStorage.getItem(key));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
  } catch {
    return fallback;
  }
}

function store(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 無痕模式等情況：不存也能玩
  }
}

type Stage = 'title' | 'game';
type Driver = 'human' | 'ai';
/** solo 闖關、duel 對決 AI、chat 聊天室一起玩、daily 每日挑戰 */
type Mode = 'solo' | 'duel' | 'chat' | 'daily';
type Flow = 'playing' | 'won' | 'clearing';

class RingSortApp {
  private scene: RingSortScene;
  private sound = new RingSound();
  private ui: HTMLElement;

  private stage: Stage = 'title';
  private driver: Driver = 'ai';
  private flow: Flow = 'playing';
  private mode: Mode = 'solo';

  private combo = 0;
  private comboLeft = 0;
  private bestCombo = 0;

  /** 對決：AI 走完全程需要的秒數與已用時間 */
  private rivalTotal = 1;
  private rivalTime = 0;
  private rivalLost = false;
  private streak = readNumber(KEY_STREAK, 0);

  private round = new VoteRound(6);
  private twitch: TwitchChat | null = null;
  private chatStatus: ChatStatus | 'demo' = 'demo';
  private demoWait = 1;
  private chatMoves = 0;
  private chatVoters = new Set<string>();
  private dailyDate = '';

  private level!: PuzzleLevel;
  private theme!: Theme;
  private board: Board = [];
  private hidden: boolean[][] = [];
  private history: Move[] = [];
  private selected = -1;
  private moves = 0;
  private clock = 0;
  private started = false;
  private extraPeg = false;
  /** 這一關是玩家自己的進度關（而非 AI 展示關或 AI 代打過） */
  private ranked = false;
  private playerLevel = readNumber(KEY_LEVEL, 1);
  private aiCleared = 0;
  private totalStars = readNumber(KEY_STARS, 0);
  private trophy = Math.min(TROPHIES.length - 1, readNumber(KEY_TROPHY, 0));
  private marks = readNumber(KEY_MARKS, 0) === 1;

  private plan: Move[] | null = null;
  private aiWait = 1;
  private aiPicked = false;
  private wonTimer = 0;
  private wonTotal = 1;
  private pendingNext: (() => void) | null = null;
  private speed: (typeof SPEEDS)[number] = 1;
  private uiHidden = false;
  private toastTimer = 0;
  private last = performance.now();

  constructor() {
    const stage = document.getElementById('ring-stage');
    const ui = document.getElementById('ring-ui');
    if (!stage || !ui) throw new Error('Missing #ring-stage or #ring-ui');
    this.ui = ui;
    this.mountUI();
    this.scene = new RingSortScene(stage, {
      onLand: (h, v) => this.sound.clack(h, v),
      onReveal: () => this.sound.reveal(),
      onPegDone: (nth) => this.onPegDone(nth),
    });
    this.bindInput(stage);

    try {
      const saved = localStorage.getItem(KEY_SOUND);
      if (saved === 'all' || saved === 'sfx' || saved === 'off') this.sound.setMode(saved);
    } catch {
      // ignore
    }

    if (TROPHIES[this.trophy].stars > this.totalStars) this.trophy = 0;
    this.scene.setTrophy(this.trophy);
    this.scene.setMarks(this.marks);
    this.newLevel('ai');
    this.scene.snapCamera();
    // OBS 直播背景：?auto=1 直接自動播放、?ui=0 隱藏介面、?speed=2|4
    const q = new URLSearchParams(location.search);
    const sp = Number(q.get('speed'));
    if (sp === 2 || sp === 4) this.speed = sp;
    if (q.get('auto') === '1') this.enterGame('ai');
    else if (q.get('daily') === '1') this.enterGame('human', 'daily');
    else if (q.get('chat')) {
      (this.el('channel') as HTMLInputElement).value = q.get('chat')!;
      this.enterGame('human', 'chat');
      this.connectChat();
    }
    if (q.get('ui') === '0') this.setUiHidden(true);
    this.renderVotes();
    this.syncUI();
    requestAnimationFrame((t) => this.loop(t));
  }

  // ───────────────────────── 關卡流程 ─────────────────────────

  private newLevel(driver: Driver): void {
    const daily = driver === 'human' && this.mode === 'daily';
    this.dailyDate = dailyKey(new Date());
    const rng = new SeededRng(daily ? dailySeed(this.dailyDate) : generateSeed());
    // 每日挑戰固定 6 色：手機與電腦必須拿到同一關
    const maxColors = daily || window.innerWidth < window.innerHeight ? 6 : 8;
    this.level =
      driver === 'ai'
        ? generateLevel(specForShow(rng, maxColors), rng)
        : generateForLevel(daily ? 14 : this.playerLevel, rng, maxColors);
    this.theme = rollTheme(rng, this.level.spec.colors, daily ? undefined : this.theme);
    this.driver = driver;
    this.ranked = driver === 'human' && !daily;
    this.sound.setKey(rng.next());
    this.deal();
  }

  private deal(): void {
    this.board = cloneBoard(this.level.board);
    this.hidden = this.level.hidden.map((h) => h.slice());
    this.history = [];
    this.selected = -1;
    this.moves = 0;
    this.clock = 0;
    this.started = false;
    this.extraPeg = false;
    this.flow = 'playing';
    this.plan = null;
    this.aiPicked = false;
    this.aiWait = 0.6;
    this.combo = this.comboLeft = this.bestCombo = 0;
    this.rivalTime = 0;
    this.rivalLost = false;
    // 連勝越多 AI 越快；手感起點約每步 3.4 秒
    this.rivalTotal = this.level.par * Math.max(1.5, 3.4 * 0.93 ** this.streak);
    this.round.clear();
    this.chatMoves = 0;
    this.chatVoters.clear();
    this.scene.loadLevel(this.board, this.hidden, this.level.spec.capacity, this.theme);
    this.syncUI();
    this.coach();
    if (this.stage === 'game' && this.driver === 'human' && this.ranked) {
      if (this.level.spec.boss) this.toast('👑 魔王關！神秘環要露出來才看得到顏色');
      else if (this.level.spec.mystery > 0) this.toast('❓ 這關有神秘環，搬開上面的環才會現形');
    }
  }

  /** 把桿上的環倒進桌面環堆，倒完再執行 then。 */
  private clearThen(then: () => void): void {
    if (this.flow === 'clearing') return;
    this.flow = 'clearing';
    this.selected = -1;
    this.pendingNext = then;
    this.scene.releaseRings();
    this.syncUI();
  }

  private next(): void {
    if (this.flow !== 'won') return;
    // 每日挑戰玩完就回到一般闖關
    if (this.mode === 'daily') this.mode = 'solo';
    this.clearThen(() => this.newLevel(this.driver));
  }

  private enterGame(driver: Driver, mode: Mode = 'solo'): void {
    this.stage = 'game';
    this.mode = mode;
    if (driver === 'human') this.clearThen(() => this.newLevel('human'));
    this.driver = driver;
    this.syncUI();
  }

  private onPegDone(nth: number): void {
    this.sound.pegDone(nth);
    this.syncProgress();
    if (this.flow === 'playing' && isSolved(this.board, this.level.spec.capacity) && !this.scene.unfinished) {
      this.onWin();
    }
  }

  private onWin(): void {
    this.flow = 'won';
    this.scene.party();
    this.sound.win();
    if (this.driver === 'ai') this.aiCleared++;
    if (this.ranked) {
      const before = nextTrophy(this.totalStars);
      this.totalStars += starsFor(this.moves, this.level.par, this.extraPeg);
      store(KEY_STARS, String(this.totalStars));
      if (before && this.totalStars >= before.stars) {
        this.wearTrophy(TROPHIES.indexOf(before));
        this.toast(`🎉 解鎖新獎座「${before.name}」！已經幫你換上`, 5);
      }
      const cleared = this.playerLevel;
      if (cleared > readNumber(KEY_BEST, 0)) store(KEY_BEST, String(cleared));
      this.playerLevel++;
      store(KEY_LEVEL, String(this.playerLevel));
    }
    if (this.mode === 'duel' && this.driver === 'human' && !this.rivalLost && this.ranked) {
      this.streak++;
      store(KEY_STREAK, String(this.streak));
    }
    this.wonTotal = this.wonTimer = this.driver === 'ai' ? 3.4 : this.mode === 'daily' ? Infinity : 8;
    // AI 過關也要填好內容：玩家可能在慶祝途中換手，面板會立刻出現
    this.showWin();
    this.syncUI();
  }

  // ───────────────────────── 走棋 ─────────────────────────

  /** 已翻開的同色連續環數；神秘環沒露臉前不會跟著走。 */
  private visibleRun(peg: number): number {
    return visibleRun(this.board[peg], this.hidden[peg]);
  }

  private countFor(from: number, to: number): number {
    return movableCount(this.board, this.level.spec.capacity, from, to, this.visibleRun(from));
  }

  private commit(from: number, to: number): number {
    const count = this.countFor(from, to);
    if (count === 0) return 0;
    const move = { from, to, count };
    const merged = this.board[to].length > 0;
    applyMove(this.board, move);
    this.hidden[from].length = this.board[from].length;
    while (this.hidden[to].length < this.board[to].length) this.hidden[to].push(false);
    this.history.push(move);
    this.moves++;
    this.started = true;
    this.selected = -1;
    this.scene.moveRings(move, this.speed > 1);
    const topAt = this.hidden[from].length - 1;
    if (topAt >= 0 && this.hidden[from][topAt]) {
      this.hidden[from][topAt] = false;
      this.scene.reveal(from, topAt);
    }
    if (isPegComplete(this.board[to], this.level.spec.capacity)) {
      // 整根完成時，還蓋著的神秘環一起現形
      this.hidden[to].forEach((h, slot) => h && this.scene.reveal(to, slot));
      this.hidden[to].fill(false);
      this.scene.setPegDone(to, true);
    }
    this.bumpCombo(merged);
    this.round.clear();
    if (isSolved(this.board, this.level.spec.capacity)) this.scene.finale(to);
    this.syncUI();
    this.coach();
    return count;
  }

  private tapPeg(peg: number): void {
    if (this.stage !== 'game' || this.driver !== 'human' || this.flow !== 'playing') return;
    if (peg < 0 || peg >= this.board.length) {
      this.deselect();
      return;
    }
    const cap = this.level.spec.capacity;
    if (this.selected === peg) {
      this.deselect();
      return;
    }
    if (this.selected >= 0) {
      if (this.commit(this.selected, peg) > 0) {
        this.checkStuck();
        return;
      }
      // 放不下：若點到的桿可拿，就改拿那根
      if (this.board[peg].length === 0 || isPegComplete(this.board[peg], cap)) {
        this.reject(peg);
        return;
      }
      this.sound.deny();
      this.scene.shake(peg);
    } else if (this.board[peg].length === 0 || isPegComplete(this.board[peg], cap)) {
      this.reject(peg);
      return;
    }
    this.selected = peg;
    this.scene.select(peg, this.visibleRun(peg));
    this.sound.pick();
    this.coach();
  }

  private reject(peg: number): void {
    this.sound.deny();
    this.scene.shake(peg);
    this.deselect();
  }

  private deselect(): void {
    this.selected = -1;
    this.scene.select(-1, 0);
    this.coach();
  }

  private checkStuck(): void {
    const cap = this.level.spec.capacity;
    if (isSolved(this.board, cap) || usefulMoves(this.board, cap).length > 0) return;
    this.toast(this.extraPeg ? '沒有步可走了，按「復原」退回去' : '沒有步可走了！按「復原」或「加一根桿」', 5);
    this.el('undo').classList.add('pulse');
    if (!this.extraPeg) this.el('peg').classList.add('pulse');
  }

  private undo(): void {
    if (this.flow !== 'playing') return;
    const m = this.history.pop();
    if (!m) return;
    if (isPegComplete(this.board[m.to], this.level.spec.capacity)) this.scene.setPegDone(m.to, false);
    const back = { from: m.to, to: m.from, count: m.count };
    applyMove(this.board, back);
    this.hidden[m.to].length = this.board[m.to].length;
    while (this.hidden[m.from].length < this.board[m.from].length) this.hidden[m.from].push(false);
    this.moves--;
    this.combo = this.comboLeft = 0;
    this.round.clear();
    this.plan = null;
    this.deselect();
    this.scene.moveRings(back, true);
    this.syncUI();
  }

  private hint(): void {
    if (this.flow !== 'playing') return;
    const cap = this.level.spec.capacity;
    const result = solve(this.board, cap);
    if (result.status === 'solved' && result.moves.length > 0) {
      const m = result.moves[0];
      this.selected = m.from;
      this.scene.select(m.from, this.visibleRun(m.from));
      this.scene.hint(m.to);
      this.scene.point(m.to);
      this.sound.pick();
      this.toast(`${m.from + 1} 號桿 → ${m.to + 1} 號桿`);
      return;
    }
    if (result.status === 'dead') {
      const steps = this.stepsToRescue();
      this.toast(
        steps > 0 ? `這個局面已經無解，至少要復原 ${steps} 步` : '這個局面已經無解，試試「加一根桿」或「重來」',
        5
      );
      this.el('undo').classList.add('pulse');
      return;
    }
    this.toast('這局面太複雜，提示也想不出來，先復原幾步看看');
  }

  /** 死局後再走還是死局，所以可以用二分搜尋找出最後一個有解的時間點。 */
  private stepsToRescue(): number {
    const states: Board[] = [cloneBoard(this.board)];
    for (let i = this.history.length - 1; i >= 0; i--) {
      const b = cloneBoard(states[states.length - 1]);
      const m = this.history[i];
      applyMove(b, { from: m.to, to: m.from, count: m.count });
      states.push(b);
    }
    let lo = 0;
    let hi = states.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (solve(states[mid], this.level.spec.capacity, 6000).status === 'solved') hi = mid;
      else lo = mid;
    }
    return hi;
  }

  private addPeg(): void {
    if (this.extraPeg || this.flow !== 'playing') return;
    this.extraPeg = true;
    this.board.push([]);
    this.hidden.push([]);
    this.plan = null;
    this.scene.addPeg();
    this.sound.reveal();
    this.syncUI();
  }

  private wearTrophy(i: number): void {
    if (TROPHIES[i].stars > this.totalStars) {
      this.toast(`再拿 ${TROPHIES[i].stars - this.totalStars} 顆星就能解鎖「${TROPHIES[i].name}」`);
      return;
    }
    this.trophy = i;
    store(KEY_TROPHY, String(i));
    this.scene.setTrophy(i);
    this.syncUI();
  }

  private syncTrophies(): void {
    const next = nextTrophy(this.totalStars);
    this.el('goal').textContent = next ? `★ ${this.totalStars}・再 ${next.stars - this.totalStars} 顆解鎖${next.name}` : `★ ${this.totalStars}・全部獎座已解鎖`;
    this.el('shelf').querySelectorAll('button').forEach((b, i) => {
      const locked = TROPHIES[i].stars > this.totalStars;
      b.classList.toggle('locked', locked);
      b.setAttribute('aria-pressed', String(i === this.trophy));
      b.setAttribute('aria-label', `${TROPHIES[i].name}${locked ? `，需要 ${TROPHIES[i].stars} 顆星` : ''}`);
    });
  }

  // ───────────────────────── 引導與連擊 ─────────────────────────

  /** 第一關前兩步用箭頭帶著做；其他時候負責收起箭頭。 */
  private coach(): void {
    this.scene.point(-1);
    this.el('coach').textContent = '';
    const learning =
      this.stage === 'game' && this.driver === 'human' && this.ranked && this.playerLevel === 1 && this.mode !== 'chat' &&
      this.moves < 2 && this.flow === 'playing';
    if (!learning) return;
    const r = solve(this.board, this.level.spec.capacity);
    if (r.status !== 'solved' || r.moves.length === 0) return;
    const picked = this.selected >= 0;
    // 玩家自己拿了別根也沒關係：能放就指向能放的地方
    const target = picked
      ? (r.moves[0].from === this.selected ? r.moves[0].to : usefulMoves(this.board, this.level.spec.capacity).find((m) => m.from === this.selected)?.to)
      : r.moves[0].from;
    if (target === undefined) return;
    this.scene.point(target);
    this.el('coach').textContent = picked ? '放到箭頭那根桿' : '點箭頭那根桿，拿起木環';
  }

  private bumpCombo(merged: boolean): void {
    if (this.driver !== 'human') return;
    this.combo = merged ? this.combo + 1 : 0;
    this.comboLeft = 4;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (this.combo < 2) return;
    this.sound.combo(this.combo);
    const el = this.el('combo');
    el.textContent = `${this.combo} 連擊`;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }

  // ───────────────────────── 對決與聊天室 ─────────────────────────

  private tickDuel(dt: number): void {
    const duel = this.mode === 'duel' && this.driver === 'human' && this.stage === 'game';
    if (!duel || this.flow !== 'playing') return;
    // 玩家走第一步才開始計時，看盤面不扣時間；自己已解完、環還在落下時也不再計時
    if (this.started && !this.rivalLost && !isSolved(this.board, this.level.spec.capacity)) {
      this.rivalTime += dt;
      if (this.rivalTime >= this.rivalTotal) {
        this.rivalLost = true;
        this.streak = 0;
        store(KEY_STREAK, '0');
        this.sound.lose();
        this.toast('🤖 AI 先完成了！按「重來」再拚一次，或慢慢解完', 5);
      }
    }
    this.el('me').style.transform = `scaleX(${progressOf(this.board, this.level.board)})`;
    const rival = Math.min(1, this.rivalTime / this.rivalTotal);
    this.el('rival').style.transform = `scaleX(${rival})`;
    this.el('duel').classList.toggle('danger', rival > 0.8 && !this.rivalLost);
    const text = this.rivalLost ? '連勝中斷' : `🔥 ${this.streak} 連勝`;
    if (this.el('streak').textContent !== text) this.el('streak').textContent = text;
  }

  private onChat(m: ChatMessage): void {
    if (this.mode !== 'chat' || this.driver !== 'human' || this.flow !== 'playing') return;
    const vote = parseVote(m.text, this.board.length);
    // 走不通的票直接忽略，不讓它浪費整輪
    if (!vote || this.countFor(vote.from, vote.to) === 0) return;
    this.round.cast(m.user, vote);
    this.chatVoters.add(m.user);
    const lead = this.round.tally()[0];
    // 把目前領先的選擇直接演在桿子上，觀眾馬上看到自己的影響
    if (this.selected !== lead.from) this.sound.pick();
    this.selected = lead.from;
    this.scene.select(lead.from, this.visibleRun(lead.from));
    this.scene.hint(lead.to);
    this.scene.point(lead.to);
    this.renderVotes();
  }

  private tickChat(dt: number): void {
    if (this.mode !== 'chat' || this.driver !== 'human' || this.stage !== 'game' || this.flow !== 'playing') return;
    if (this.chatStatus === 'demo' && !this.scene.busy && (this.demoWait -= dt) <= 0) {
      this.demoWait = 0.25 + Math.random() * 1.1;
      this.demoVote();
    }
    const win = this.round.tick(dt);
    this.el('vote-bar').style.transform = `scaleX(${this.round.remaining / this.round.seconds})`;
    if (!win) return;
    if (this.commit(win.from, win.to) > 0) {
      this.chatMoves++;
      this.toast(`${win.leader} 帶頭：${win.from + 1} → ${win.to + 1}（${win.votes} 票）`);
      this.checkStuck();
    }
    this.renderVotes();
  }

  /** 還沒接頻道時的模擬觀眾：多半投好棋，偶爾亂投。 */
  private demoVote(): void {
    const cap = this.level.spec.capacity;
    const moves = usefulMoves(this.board, cap);
    if (moves.length === 0) {
      this.undo();
      return;
    }
    let m = moves[Math.floor(Math.random() * moves.length)];
    if (Math.random() < 0.65) {
      const r = solve(this.board, cap, 3000);
      if (r.status === 'solved' && r.moves[0]) m = r.moves[0];
      else if (r.status === 'dead' && Math.random() < 0.5) {
        this.undo();
        return;
      }
    }
    const names = ['模擬觀眾小虎', '模擬觀眾阿貓', '模擬觀眾珍奶', '模擬觀眾夜貓', '模擬觀眾豆花', '模擬觀眾鹹酥雞'];
    this.onChat({ user: names[Math.floor(Math.random() * names.length)], text: `${m.from + 1}到${m.to + 1}` });
  }

  private renderVotes(): void {
    const list = this.el('votes');
    list.replaceChildren();
    const rows = this.round.tally().slice(0, 3);
    for (const t of rows) {
      const li = document.createElement('li');
      const bar = document.createElement('i');
      bar.style.width = `${(100 * t.votes) / Math.max(1, this.round.voters)}%`;
      const label = document.createElement('span');
      label.textContent = `${t.from + 1} → ${t.to + 1}`;
      const n = document.createElement('b');
      n.textContent = `${t.votes} 票`;
      li.append(bar, label, n);
      list.append(li);
    }
    if (rows.length === 0) {
      const li = document.createElement('li');
      li.className = 'idle';
      li.textContent = '在聊天室打「2到5」就能投票';
      list.append(li);
    }
  }

  private connectChat(): void {
    const input = this.el('channel') as HTMLInputElement;
    if (this.twitch) {
      this.twitch.close();
      this.twitch = null;
      this.chatStatus = 'demo';
      this.round.clear();
      this.renderVotes();
      this.syncUI();
      return;
    }
    const channel = cleanChannel(input.value);
    if (!channel) {
      this.toast('頻道名稱是 3～25 個英文、數字或底線');
      return;
    }
    store(KEY_CHANNEL, channel);
    this.round.clear();
    this.deselect();
    this.renderVotes();
    this.twitch = new TwitchChat(
      channel,
      (m) => this.onChat(m),
      (s) => {
        this.chatStatus = s;
        this.syncUI();
      }
    );
  }

  private async shareDaily(): Promise<void> {
    const stars = starsFor(this.moves, this.level.par, this.extraPeg);
    const url = `${location.origin}${location.pathname}?daily=1`;
    const text = `疊環大師 每日挑戰 ${this.dailyDate}\n${'⭐'.repeat(stars)} ${this.moves} 步・${this.clockText()}・最高 ${this.bestCombo} 連擊\n${url}`;
    try {
      await navigator.clipboard.writeText(text);
      this.toast('成績已複製，貼給朋友比一比');
    } catch {
      this.toast('這個瀏覽器不允許複製，請直接截圖分享');
    }
  }

  // ───────────────────────── AI 自動播放 ─────────────────────────

  private setDriver(driver: Driver): void {
    if (this.driver === driver) return;
    this.driver = driver;
    this.deselect();
    this.plan = null;
    this.aiPicked = false;
    this.aiWait = 0.5;
    if (driver === 'ai') {
      if (this.ranked) this.toast('🤖 AI 接手，這一關不計入進度');
      this.ranked = false;
      if (this.flow === 'won') this.wonTimer = Math.min(this.wonTimer, 2);
    } else if (this.flow === 'playing') {
      this.toast(`✋ 換你接手！過關後回到第 ${this.playerLevel} 關`);
    }
    this.syncUI();
  }

  private runAi(dt: number): void {
    if (this.flow !== 'playing' || this.scene.busy) return;
    this.aiWait -= dt * this.speed;
    if (this.aiWait > 0) return;
    if (!this.plan) {
      const r = solve(this.board, this.level.spec.capacity, 20000);
      if (r.status !== 'solved') {
        // 玩家留下的死局：能退就退，不能退就換新關
        if (this.history.length > 0) {
          this.undo();
          this.aiWait = 0.15;
        } else {
          this.clearThen(() => this.newLevel(this.driver));
        }
        return;
      }
      this.plan = r.moves;
    }
    const step = this.plan[0];
    if (!step) return;
    if (!this.aiPicked) {
      this.scene.select(step.from, this.visibleRun(step.from));
      this.scene.hint(step.to);
      this.sound.pick();
      this.aiPicked = true;
      this.aiWait = 0.32;
      return;
    }
    this.aiPicked = false;
    const moved = this.commit(step.from, step.to);
    step.count -= moved;
    // 神秘環擋住時一次搬不完，下一輪繼續同一步
    if (moved === 0) this.plan = null;
    else if (step.count <= 0) this.plan.shift();
    this.aiWait = 0.12 + Math.random() * 0.4;
  }

  // ───────────────────────── 介面 ─────────────────────────

  private el(id: string): HTMLElement {
    return this.ui.querySelector<HTMLElement>(`#rs-${id}`)!;
  }

  private mountUI(): void {
    const portal = import.meta.env.BASE_URL || '/';
    const tool = (id: string, icon: string, label: string, key: string): string =>
      `<button type="button" class="tool" id="rs-${id}" title="${label}（${key}）">${icon}<span>${label}</span></button>`;
    this.ui.innerHTML = `
      <div class="vignette"></div>
      <header class="hud">
        <a class="chip" href="${portal}" aria-label="返回遊戲大廳">${ICON.back}<span class="wide">大廳</span></a>
        <div class="status">
          <div class="level" id="rs-level"></div>
          <div class="meta" id="rs-meta"></div>
          <div class="progress" id="rs-progress"></div>
        </div>
        <div class="right">
          <button type="button" class="chip" id="rs-eye" aria-label="隱藏介面（點畫面恢復）" title="隱藏介面">${ICON.eye}</button>
          <button type="button" class="chip" id="rs-marks" aria-label="色盲輔助符號" title="色盲輔助符號（C）">${ICON.marks}</button>
          <button type="button" class="chip" id="rs-sound"></button>
        </div>
      </header>
      <footer class="tools" id="rs-tools">
        ${tool('undo', ICON.undo, '復原', 'Z')}
        ${tool('hint', ICON.hint, '提示', 'H')}
        ${tool('peg', ICON.peg, '加一根桿', 'P')}
        ${tool('restart', ICON.restart, '重來', 'R')}
        ${tool('shuffle', ICON.shuffle, '換一關', 'N')}
        ${tool('auto', ICON.auto, '自動', 'A')}
      </footer>
      <footer class="tools" id="rs-autobar">
        ${tool('take', ICON.hand, '換我玩', 'A')}
        <button type="button" class="tool" id="rs-speed" title="播放速度"><b></b><span>速度</span></button>
        ${tool('skip', ICON.shuffle, '下一關', 'N')}
      </footer>
      <div class="coach" id="rs-coach" role="status"></div>
      <div class="combo" id="rs-combo" aria-hidden="true"></div>
      <div class="duel" id="rs-duel">
        <label>你</label><u><i id="rs-me"></i></u>
        <label>AI</label><u class="ai"><i id="rs-rival"></i></u>
        <em id="rs-streak"></em>
      </div>
      <aside class="chat" id="rs-chat">
        <h3>聊天室投票<small id="rs-chat-state"></small></h3>
        <div class="vote-time"><i id="rs-vote-bar"></i></div>
        <ul id="rs-votes"></ul>
        <form id="rs-chat-form">
          <input id="rs-channel" placeholder="Twitch 頻道名稱" aria-label="Twitch 頻道名稱" autocomplete="off" spellcheck="false" maxlength="60" />
          <button type="submit" id="rs-connect"></button>
        </form>
      </aside>
      <div class="toast" id="rs-toast" role="status"></div>
      <section class="title" id="rs-title">
        <h1>疊環大師</h1>
        <p>把同色木環疊成一整根。每一關都是隨機洗出來的，而且保證有解。</p>
        <div class="cta">
          <button type="button" class="big" id="rs-play"></button>
        </div>
        <div class="modes">
          <button type="button" id="rs-m-chat"><b>聊天室一起玩</b><span>觀眾打「2到5」投票</span></button>
          <button type="button" id="rs-m-duel"><b>對決 AI</b><span id="rs-duel-sub"></span></button>
          <button type="button" id="rs-m-daily"><b>每日挑戰</b><span id="rs-daily-sub"></span></button>
          <button type="button" id="rs-watch"><b>自動播放</b><span>直播待機背景</span></button>
        </div>
        <div class="trophies">
          <span id="rs-goal"></span>
          <div id="rs-shelf">${TROPHIES.map((t) => `<button type="button" title="${t.name}（${t.stars} 顆星）">${t.icon}</button>`).join('')}</div>
        </div>
      </section>
      <section class="win" id="rs-win" aria-live="polite">
        <div class="stars" id="rs-stars"></div>
        <h2 id="rs-win-title"></h2>
        <p id="rs-win-meta"></p>
        <p id="rs-win-goal"></p>
        <div class="win-btns">
          <button type="button" class="big ghost" id="rs-share">複製成績</button>
          <button type="button" class="big" id="rs-next"><i id="rs-bar"></i><span id="rs-next-label">下一關</span></button>
        </div>
      </section>`;
  }

  private bindInput(stage: HTMLElement): void {
    const on = (id: string, fn: () => void): void => {
      this.el(id).addEventListener('click', () => {
        this.sound.unlock();
        fn();
        // 避免之後按空白鍵又觸發同一顆按鈕
        (document.activeElement as HTMLElement | null)?.blur?.();
      });
    };
    const restart = (): void => {
      if (this.flow === 'playing') this.deal();
    };
    const shuffle = (): void => {
      if (this.flow === 'won') this.next();
      else this.clearThen(() => this.newLevel(this.driver));
    };
    const toggleAuto = (): void => this.setDriver(this.driver === 'ai' ? 'human' : 'ai');
    const sound = (): void => {
      const order: SoundMode[] = ['all', 'sfx', 'off'];
      const mode = order[(order.indexOf(this.sound.mode) + 1) % 3];
      this.sound.setMode(mode);
      store(KEY_SOUND, mode);
      this.toast(SOUND_LABEL[mode]);
      this.syncUI();
    };
    on('undo', () => this.undo());
    on('hint', () => this.hint());
    on('peg', () => this.addPeg());
    on('restart', restart);
    on('shuffle', shuffle);
    on('skip', shuffle);
    on('auto', toggleAuto);
    on('take', toggleAuto);
    on('sound', sound);
    on('eye', () => this.setUiHidden(true));
    on('play', () => this.enterGame('human'));
    on('watch', () => this.enterGame('ai'));
    on('m-chat', () => this.enterGame('human', 'chat'));
    on('m-duel', () => this.enterGame('human', 'duel'));
    on('m-daily', () => this.enterGame('human', 'daily'));
    const marks = (): void => {
      this.marks = !this.marks;
      store(KEY_MARKS, this.marks ? '1' : '0');
      this.scene.setMarks(this.marks);
      this.toast(this.marks ? '已顯示每色專屬符號' : '已隱藏符號');
      this.syncUI();
    };
    on('marks', marks);
    this.el('shelf').querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => this.wearTrophy(i)));
    on('share', () => void this.shareDaily());
    this.el('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.connectChat();
      (this.el('channel') as HTMLInputElement).blur();
    });
    try {
      (this.el('channel') as HTMLInputElement).value = localStorage.getItem(KEY_CHANNEL) ?? '';
    } catch {
      // ignore
    }
    on('next', () => this.next());
    on('speed', () => {
      this.speed = SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length];
      this.syncUI();
    });

    stage.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      if (this.uiHidden) {
        this.setUiHidden(false);
        return;
      }
      this.tapPeg(this.scene.pick(e.clientX, e.clientY));
    });
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.stage !== 'game') return;
      this.sound.unlock();
      const human = this.driver === 'human';
      if (/^[0-9]$/.test(e.key)) {
        const peg = e.key === '0' ? 9 : Number(e.key) - 1;
        if (peg < this.board.length) this.tapPeg(peg);
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'z' && human) this.undo();
      else if (k === 'h' && human) this.hint();
      else if (k === 'p' && human) this.addPeg();
      else if (k === 'r' && human) restart();
      else if (k === 'n') shuffle();
      else if (k === 'a') toggleAuto();
      else if (k === 'm') sound();
      else if (k === 'c') marks();
      else if (k === 'escape') this.deselect();
      else if ((k === ' ' || k === 'enter') && this.flow === 'won' && document.activeElement === document.body) this.next();
    });
  }

  private onResize = (): void => this.syncUI();

  private setUiHidden(hidden: boolean): void {
    this.uiHidden = hidden;
    this.syncUI();
  }

  private toast(text: string, sec = 2.6): void {
    const t = this.el('toast');
    t.textContent = text;
    t.classList.add('show');
    this.toastTimer = sec;
  }

  private showWin(): void {
    const stars = starsFor(this.moves, this.level.par, this.extraPeg);
    this.el('stars').innerHTML = [1, 2, 3].map((n) => `<b class="${n <= stars ? 'on' : ''}">★</b>`).join('');
    const duel = this.mode === 'duel' && this.ranked;
    const name = this.ranked ? `第 ${this.playerLevel - 1} 關完成` : this.mode === 'daily' ? `${this.dailyDate} 挑戰完成` : '完成！';
    this.el('win-title').textContent = !duel
      ? name
      : this.rivalLost
        ? '完成！這次 AI 比較快'
        : `贏 AI ${(this.rivalTotal - this.rivalTime).toFixed(1)} 秒・${this.streak} 連勝`;
    this.el('win-meta').textContent = `${this.moves} 步・${this.clockText()}・${
      this.mode === 'chat' && this.chatMoves > 0
        ? `聊天室 ${this.chatVoters.size} 人投出 ${this.chatMoves} 步`
        : `AI 參考解 ${this.level.par} 步`
    }${this.bestCombo > 2 ? `・最高 ${this.bestCombo} 連擊` : ''}`;
    const goal = nextTrophy(this.totalStars);
    this.el('win-goal').textContent = this.ranked && goal ? `再 ${goal.stars - this.totalStars} ★ 解鎖「${goal.name}」獎座` : '';
    if (this.mode === 'daily' && this.driver === 'human') {
      store(KEY_DAILY, `${this.dailyDate}|${stars}`);
    }
  }

  private clockText(): string {
    const s = Math.floor(this.clock);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  private syncMeta(): void {
    const text =
      this.driver === 'ai'
        ? `${themeName(this.theme)}・已完成 ${this.aiCleared} 關`
        : `${themeName(this.theme)}・${this.moves} 步・${this.clockText()}`;
    const meta = this.el('meta');
    if (meta.textContent !== text) meta.textContent = text;
  }

  private syncProgress(): void {
    const cap = this.level.spec.capacity;
    const done = new Set(this.board.filter((p) => isPegComplete(p, cap)).map((p) => p[0]));
    this.el('progress').innerHTML = this.theme.paints
      .map((p, i) => `<i class="${done.has(i) ? 'done' : ''}" style="--c:#${p.hex.toString(16).padStart(6, '0')}"></i>`)
      .join('');
  }

  private syncUI(): void {
    const c = this.ui.classList;
    c.toggle('is-title', this.stage === 'title');
    c.toggle('is-ai', this.driver === 'ai');
    c.toggle('is-won', this.stage === 'game' && this.flow === 'won' && this.driver === 'human');
    c.toggle('is-hidden', this.uiHidden);
    this.el('level').textContent =
      this.driver === 'ai'
        ? '自動播放'
        : this.ranked
          ? `第 ${this.flow === 'won' ? this.playerLevel - 1 : this.playerLevel} 關${this.level.spec.boss ? ' 👑' : ''}`
          : this.mode === 'daily'
            ? '每日挑戰'
            : '接手局';
    if (this.flow === 'clearing') this.el('level').textContent = '準備下一關';
    c.toggle('is-daily', this.mode === 'daily');
    c.toggle('is-duel', this.stage === 'game' && this.mode === 'duel' && this.driver === 'human');
    c.toggle('is-chat', this.stage === 'game' && this.mode === 'chat' && this.driver === 'human');
    // 讓鏡頭避開目前顯示的面板（標題畫面維持原構圖）
    const wide = window.innerWidth > window.innerHeight;
    const short = window.innerHeight <= 480;
    const duel = c.contains('is-duel') && wide;
    const chat = c.contains('is-chat') && wide;
    this.scene.setSafeArea(duel ? (short ? 128 : 146) : 84, 90, chat ? (short ? 190 : 244) : 0);
    this.el('duel-sub').textContent = this.streak > 0 ? `目前 ${this.streak} 連勝` : '搶在 AI 之前解完';
    let daily = '';
    try {
      daily = localStorage.getItem(KEY_DAILY) ?? '';
    } catch {
      // ignore
    }
    const [day, got] = daily.split('|');
    this.el('daily-sub').textContent = day === dailyKey(new Date()) ? `今天 ${'★'.repeat(Number(got) || 0)}` : '每天一關，大家都一樣';
    this.el('next-label').textContent = this.mode === 'daily' ? '繼續闖關' : '下一關';
    this.el('connect').textContent = this.twitch ? '中斷' : '連線';
    this.el('chat-state').textContent = {
      demo: '模擬觀眾示範中',
      connecting: '連線中…',
      online: '已連線',
      offline: '斷線，自動重連中',
    }[this.chatStatus];
    this.el('play').textContent = this.playerLevel > 1 ? `繼續第 ${this.playerLevel} 關` : '開始遊戲';
    this.el('marks').setAttribute('aria-pressed', String(this.marks));
    this.syncTrophies();
    const s = this.el('sound');
    s.innerHTML = ICON[this.sound.mode];
    s.setAttribute('aria-label', `聲音：${SOUND_LABEL[this.sound.mode]}`);
    s.title = `聲音：${SOUND_LABEL[this.sound.mode]}（M）`;
    this.el('speed').querySelector('b')!.textContent = `${this.speed}×`;
    (this.el('undo') as HTMLButtonElement).disabled = this.history.length === 0;
    (this.el('peg') as HTMLButtonElement).disabled = this.extraPeg;
    this.el('undo').classList.remove('pulse');
    this.el('peg').classList.remove('pulse');
    this.syncMeta();
    this.syncProgress();
  }

  // ───────────────────────── 主迴圈 ─────────────────────────

  private tick(dt: number): void {
    this.scene.speed = this.driver === 'ai' ? this.speed : 1;
    if (this.driver === 'ai') this.runAi(dt);
    this.tickDuel(dt);
    this.tickChat(dt);
    if (this.comboLeft > 0 && (this.comboLeft -= dt) <= 0) this.combo = 0;
    if (this.flow === 'playing' && this.started) this.clock += dt;
    if (this.flow === 'won') {
      this.wonTimer -= dt * (this.driver === 'ai' ? this.speed : 1);
      this.el('bar').style.transform = `scaleX(${this.wonTotal === Infinity ? 0 : Math.max(0, 1 - this.wonTimer / this.wonTotal)})`;
      if (this.wonTimer <= 0) this.next();
    }
    if (this.flow === 'clearing' && this.scene.empty) {
      const go = this.pendingNext;
      this.pendingNext = null;
      go?.();
    }
    if (this.toastTimer > 0 && (this.toastTimer -= dt) <= 0) this.el('toast').classList.remove('show');
    this.scene.update(dt);
    this.syncMeta();
  }

  /** 測試用：不繪圖直接快轉 */
  advance(seconds: number): void {
    for (let t = 0; t < seconds; t += 1 / 60) this.tick(1 / 60);
  }

  private loop(now: number): void {
    const frame = (now - this.last) / 1000;
    this.last = now;
    this.tick(Math.min(Math.max(frame, 0), 0.05));
    this.sound.update();
    this.scene.render();
    this.scene.tuneQuality(frame);
    requestAnimationFrame((t) => this.loop(t));
  }
}

const app = new RingSortApp();
(window as unknown as { __RING_SORT__: RingSortApp }).__RING_SORT__ = app;
