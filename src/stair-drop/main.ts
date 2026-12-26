import './stairDrop.css';
import { generateSeed } from '../engine/prng';
import { Autopilot, SKILLS } from './autopilot';
import { StairDropAudio } from './audio';
import { DT, MAX_HP, THEME_FLOORS, scrollSpeed, themeOf } from './config';
import { COPY, LOCALES, LOCALE_LABEL, RANK_FLOORS, detectLocale } from './i18n';
import type { Locale } from './i18n';
import { Duel } from './duel';
import { Simulation, cloneState } from './simulation';
import type { Dir, Platform, PlatformKind, SimEvent, SimState } from './types';
import { StairDropScene } from './view/scene';
import { THEMES } from './view/themes';

type Mode = 'title' | 'playing' | 'paused' | 'resuming' | 'dying' | 'result';

const BEST_KEY = 'stairdrop_best';
const SEEN_KEY = 'stairdrop_seen';
const QUALITY_KEY = 'stairdrop_quality';

const svg = (d: string, w = 22) =>
  `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  back: svg('<path d="m15 18-6-6 6-6"/>', 18),
  on: svg('<path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
  off: svg('<path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5"/>'),
  pause: svg('<path d="M8.5 6v12M15.5 6v12" stroke-width="4"/>'),
  left: svg('<path d="m15 5-8 7 8 7z" fill="currentColor"/>', 40),
  right: svg('<path d="m9 5 8 7-8 7z" fill="currentColor"/>', 40),
  heart: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.6 2.5 12 2.5 8.4A5 5 0 0 1 12 6.2a5 5 0 0 1 9.5 2.2c0 3.6-2.5 7.2-9.5 12.1z"/></svg>`,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const v = window.localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, v: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // 無痕模式：不保存也能玩
  }
}

const KEY_DIR: Record<string, Dir> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

/** 雙人的規則提示只在站在起點時出現，之後不能擋住平台 */
const DUEL_HINT = 2.4;

const num = (v: string | null, d: number, a: number, b: number) => {
  const n = v === null ? NaN : Number(v);
  return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d;
};

class StairDropApp {
  private q = new URLSearchParams(window.location.search);
  readonly demo = this.q.get('demo') === '1';
  private speed = num(this.q.get('speed'), 1, 0.1, 32);
  private fixedSeed = this.q.has('seed') ? num(this.q.get('seed'), 1, 0, 0xffffffff) >>> 0 : null;
  private debug = this.q.get('debug') === '1';

  private locale: Locale = detectLocale();
  private stage = document.getElementById('sd-stage') as HTMLElement;
  private ui = document.getElementById('sd-ui') as HTMLElement;
  private view = new StairDropScene(this.stage);
  private audio = new StairDropAudio();
  private sim = new Simulation(7);
  private prev: SimState = cloneState(this.sim.s);
  private bot: Autopilot | null = null;
  /** 雙人對戰；this.sim 永遠是 1P */
  private duel: Duel | null = null;
  private prev2: SimState | null = null;
  private bot2: Autopilot | null = null;
  private two = false;
  private themeFloor = 0;
  private wins: [number, number] = [0, 0];
  private mode: Mode = 'title';

  private best = readJson<{ floor: number; score: number }>(BEST_KEY, { floor: 0, score: 0 });
  private seen = readJson<Partial<Record<PlatformKind, number>>>(SEEN_KEY, {});
  /** 按住中的方向鍵，最後按下的排最後 */
  private keys: string[] = [];
  private pointers = new Map<number, { player: 0 | 1; dir: Dir }>();
  private acc = 0;
  private last = 0;
  private freeze = 0;
  private modeT = 0;
  private countdown = 0;
  private hintLeft = false;
  private hintRight = false;
  private introP: Platform | null = null;
  private hudCache: Record<string, string | number> = {};
  private pops: { el: HTMLElement; x: number; y: number; life: number }[] = [];
  private popNext = 0;
  private pt = { x: 0, y: 0 };
  private frames: number[] = [];
  private slowT = 0;
  private autoQuality = true;
  /** 測試與展示模式的統計 */
  readonly runs: { seed: number; floor: number; score: number; cause: string | null; time: number }[] = [];
  totalRuns = 0;

  constructor() {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const applyMotion = () => {
      this.view.reducedMotion = mq.matches;
      document.body.classList.toggle('sd-calm', mq.matches);
    };
    applyMotion();
    mq.addEventListener('change', applyMotion);

    const q = this.q.get('q') ?? readJson<string>(QUALITY_KEY, '');
    if (q === 'low' || q === 'high') {
      this.autoQuality = false;
      this.view.setQuality(q);
    }

    document.body.classList.toggle('sd-demo', this.demo);
    this.bindInput();
    this.build();
    new ResizeObserver(() => this.onResize()).observe(this.stage);
    this.onResize();

    document.addEventListener('visibilitychange', () => this.onVisibility());
    window.addEventListener('blur', () => this.clearInput());

    if (this.demo) {
      this.audio.unlock();
      this.startRun(this.q.get('p') === '2');
    } else this.toTitle();
    requestAnimationFrame((t) => {
      this.last = t;
      this.loop(t);
    });
  }

  // ---------- DOM ----------
  private $(id: string): HTMLElement {
    return document.getElementById(`sd-${id}`) as HTMLElement;
  }

  private build(): void {
    const c = COPY[this.locale];
    const home = import.meta.env.BASE_URL || '/';
    document.documentElement.lang = this.locale === 'zh-TW' ? 'zh-Hant' : this.locale;
    document.title = c.docTitle;
    this.stage.setAttribute('aria-label', c.title);
    this.ui.innerHTML = `
      <div class="sd-hurt" id="sd-hurt"></div>
      <div class="sd-hud" id="sd-hud">
        <div class="sd-floor"><small>B</small><b id="sd-floorNum">0</b></div>
        <div class="sd-hearts" id="sd-hearts" role="img">${ICON.heart.repeat(MAX_HP)}</div>
        <div class="sd-score"><span>${c.score}</span><b id="sd-scoreNum">0</b></div>
        <div class="sd-streak" id="sd-streak"><span>${c.streak}</span><b id="sd-streakNum">0</b><i id="sd-streakBar"></i></div>
      </div>
      <div class="sd-duel" id="sd-duel">
        ${[1, 2].map((n) => `<div class="sd-side sd-p${n}"><em>${n}P</em><div class="sd-sideFloor"><small>B</small><b id="sd-f${n}">0</b></div><div class="sd-hearts" id="sd-h${n}" role="img">${ICON.heart.repeat(MAX_HP)}</div><p class="sd-sideKeys sd-forKeys">${(n === 1 ? ['A', 'D'] : ['←', '→']).map((k) => `<kbd>${k}</kbd>`).join('')}</p></div>`).join('')}
      </div>
      <span class="sd-tag sd-p1" id="sd-tag1">1P</span><span class="sd-tag sd-p2" id="sd-tag2">2P</span>
      <div class="sd-pops" id="sd-pops">${'<span class="sd-pop"></span>'.repeat(10)}</div>
      <div class="sd-intro" id="sd-intro"><b></b><span></span></div>
      <div class="sd-banner" id="sd-banner"><b></b><span></span></div>
      <div class="sd-bestTag" id="sd-bestTag">${c.bestLine}</div>
      <div class="sd-hints" id="sd-hints">
        <p class="sd-hintTop">${c.hintTop}</p>
        <p class="sd-hintMove"><kbd id="sd-kL">←</kbd><kbd id="sd-kR">→</kbd><span>${c.hintMove}</span></p>
        <p class="sd-hintDuel"><span class="sd-forTouch">${c.duel.touch}</span><span class="sd-rule">${c.duel.rule}</span></p>
        <p class="sd-hintBottom">${c.hintBottom}</p>
      </div>
      <div class="sd-pads" id="sd-pads" aria-hidden="true">
        <div class="sd-pad" id="sd-padL">${ICON.left}</div><div class="sd-pad" id="sd-padR">${ICON.right}</div>
        ${[1, 2].map((n) => `<div class="sd-pad2 sd-p${n}" id="sd-pad${n}L">${ICON.left}</div><div class="sd-pad2 sd-p${n}" id="sd-pad${n}R">${ICON.right}</div>`).join('')}
      </div>
      <div class="sd-count" id="sd-count"></div>
      ${this.demo ? `<div class="sd-demoTag">${c.demo}</div>` : ''}

      <nav class="sd-bar" id="sd-bar">
        <a class="sd-chip" id="sd-lobby" href="${home}">${ICON.back}<span>${c.lobby}</span></a>
        <span class="sd-barR">
          <button class="sd-chip" id="sd-lang" type="button">${LOCALE_LABEL[this.locale]}</button>
          <button class="sd-ico" id="sd-mute" type="button"></button>
          <button class="sd-ico" id="sd-pause" type="button" aria-label="${c.pause}">${ICON.pause}</button>
        </span>
      </nav>

      <section class="sd-title" id="sd-title">
        <h1>${this.titleMarkup(c.title)}</h1>
        <p class="sd-sub">${c.sub}</p>
        <div class="sd-cta">
          <button class="sd-go" id="sd-start" type="button">${c.start}</button>
          <button class="sd-second" id="sd-start2" type="button">${c.duel.start}</button>
          <p class="sd-how"><span class="sd-forKeys">${c.keys}</span><span class="sd-forTouch">${c.touch}</span></p>
          <p class="sd-bestText" id="sd-bestText"></p>
        </div>
      </section>

      <section class="sd-modal" id="sd-paused" role="dialog" aria-modal="true" aria-labelledby="sd-pauseH">
        <div class="sd-card">
          <h2 id="sd-pauseH">${c.paused}</h2>
          <p id="sd-pauseSub"></p>
          <button class="sd-go" id="sd-resume" type="button">${c.resume}</button>
          <div class="sd-row">
            <button class="sd-alt" id="sd-restart" type="button">${c.restart}</button>
            <button class="sd-alt" id="sd-quit" type="button">${c.toTitle}</button>
          </div>
          <button class="sd-text" id="sd-quality" type="button"></button>
        </div>
      </section>

      <section class="sd-modal" id="sd-result" role="dialog" aria-modal="true" aria-labelledby="sd-resH">
        <div class="sd-card">
          <p class="sd-new" id="sd-new">${c.newBest}</p>
          <h2 id="sd-resH"></h2>
          <div class="sd-big"><small>B</small><b id="sd-resFloor"></b><span id="sd-resRank"></span></div>
          <div class="sd-versus" id="sd-resDuel"></div>
          <div class="sd-stats" id="sd-resStats"></div>
          <p class="sd-hitsLine" id="sd-resHits"></p>
          <p class="sd-tip" id="sd-resTip"></p>
          <button class="sd-go" id="sd-again" type="button">${c.again}</button>
          <p class="sd-key sd-forKeys">${c.againKey}</p>
          <div class="sd-row"><button class="sd-alt" id="sd-resTitle" type="button">${c.toTitle}</button><a class="sd-alt" href="${home}">${c.lobby}</a></div>
        </div>
      </section>
      ${this.debug ? '<pre class="sd-debug" id="sd-debug"></pre>' : ''}`;

    const on = (id: string, fn: () => void) =>
      this.$(id).addEventListener('click', () => {
        this.audio.unlock();
        this.audio.ui();
        fn();
        (document.activeElement as HTMLElement | null)?.blur();
      });
    on('start', () => this.startRun(false));
    on('start2', () => {
      this.wins = [0, 0];
      this.startRun(true);
    });
    on('again', () => this.startRun());
    on('restart', () => this.startRun());
    on('resume', () => this.resume());
    on('quit', () => this.toTitle());
    on('resTitle', () => this.toTitle());
    on('pause', () => this.pause(false));
    on('mute', () => this.toggleMute());
    on('quality', () => this.toggleQuality());
    on('lang', () => {
      this.locale = LOCALES[(LOCALES.indexOf(this.locale) + 1) % LOCALES.length];
      try {
        window.localStorage.setItem('pawty_portal_locale', this.locale);
        if (this.locale !== 'ko') window.localStorage.setItem('pawty_locale', this.locale);
      } catch {
        // 忽略
      }
      this.build();
      this.onResize();
      this.setMode(this.mode);
    });

    this.pops = [...this.$('pops').children].map((el) => ({ el: el as HTMLElement, x: 0, y: 0, life: 0 }));
    this.hudCache = {};
    this.syncMute();
    this.syncQuality();
    this.syncBest();
  }

  /** 中日韓標題逐字上色；英文以單字為單位，避免斷在字中間 */
  private titleMarkup(t: string): string {
    const words = this.locale === 'en' || this.locale === 'ko' ? t.split(' ') : [t];
    return words
      .map((w) => `<span class="sd-word">${[...w].map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join('')}</span>`)
      .join(' ');
  }

  private setMode(m: Mode): void {
    this.mode = m;
    this.modeT = 0;
    document.body.dataset.sd = m;
    const show = (id: string, v: boolean) => this.$(id).classList.toggle('on', v);
    show('title', m === 'title');
    show('paused', m === 'paused');
    show('result', m === 'result');
    show('hud', m !== 'title' && !this.duel);
    show('duel', m !== 'title' && this.duel !== null);
    document.body.classList.toggle('sd-two', m !== 'title' && this.duel !== null);
    for (const n of [1, 2]) show(`tag${n}`, this.duel !== null && (m === 'playing' || m === 'paused' || m === 'resuming'));
    show('hints', (m === 'playing' || m === 'resuming') && !this.bot && this.sim.s.time < (this.duel ? DUEL_HINT : 6));
    if (m === 'title') this.$('banner').classList.remove('on');
  }

  private syncMute(): void {
    const c = COPY[this.locale];
    const b = this.$('mute');
    b.innerHTML = this.audio.muted ? ICON.off : ICON.on;
    b.setAttribute('aria-label', this.audio.muted ? c.unmute : c.mute);
    b.setAttribute('aria-pressed', String(this.audio.muted));
  }

  private toggleMute(): void {
    this.audio.setMuted(!this.audio.muted);
    this.syncMute();
  }

  private syncQuality(): void {
    this.$('quality').textContent = COPY[this.locale].quality(this.view.quality === 'low');
  }

  private toggleQuality(): void {
    this.autoQuality = false;
    this.view.setQuality(this.view.quality === 'low' ? 'high' : 'low');
    writeJson(QUALITY_KEY, this.view.quality);
    this.syncQuality();
    this.onResize();
  }

  private syncBest(): void {
    const c = COPY[this.locale];
    this.$('bestText').textContent = this.best.floor > 0 ? c.best(this.best.floor, this.best.score) : c.noBest;
  }

  private onResize(): void {
    this.view.resize();
    const l = this.view.layout;
    const st = this.ui.style;
    st.setProperty('--l', `${l.left}px`);
    st.setProperty('--r', `${l.right}px`);
    st.setProperty('--t', `${l.top}px`);
    st.setProperty('--b', `${l.bottom}px`);
    st.setProperty('--w', `${l.right - l.left}px`);
    document.body.classList.toggle('sd-portrait', l.portrait);
  }

  // ---------- 流程 ----------
  private reset(seed: number): void {
    this.sim = this.duel ? this.duel.sims[0] : new Simulation(seed);
    this.prev = cloneState(this.sim.s);
    this.prev2 = this.duel ? cloneState(this.duel.sims[1].s) : null;
    this.acc = 0;
    this.freeze = 0;
    this.introP = null;
    this.themeFloor = 0;
    this.view.reset();
    this.view.setBest(this.duel ? 0 : this.best.floor);
    this.$('kL').classList.remove('ok');
    this.$('kR').classList.remove('ok');
    this.$('intro').classList.remove('on');
    this.$('hurt').classList.remove('on');
    for (const p of this.pops) {
      p.life = 0;
      p.el.classList.remove('on');
    }
    this.hudCache = {};
  }

  /** 標題畫面背後由 AI 示範，看一眼就懂玩法 */
  private toTitle(): void {
    this.audio.stopMusic();
    this.duel = null;
    this.reset(generateSeed());
    this.bot = new Autopilot(this.sim.seed, SKILLS.demo);
    this.syncBest();
    this.setMode('title');
  }

  startRun(two = this.two): void {
    const seed = this.fixedSeed !== null ? (this.fixedSeed + (this.demo ? this.totalRuns : 0)) >>> 0 : generateSeed();
    this.two = two;
    this.duel = two ? new Duel(seed) : null;
    this.reset(seed);
    this.bot = this.demo ? new Autopilot(seed, SKILLS.demo) : null;
    this.bot2 = this.demo && two ? new Autopilot(seed ^ 0x2f6e2b1, SKILLS.demo) : null;
    this.hintLeft = this.hintRight = false;
    this.setMode('playing');
    this.audio.setMood(0, 1);
    this.audio.startMusic();
  }

  private pause(auto: boolean): void {
    if (this.mode !== 'playing' && this.mode !== 'resuming') return;
    const c = COPY[this.locale];
    this.$('pauseSub').textContent = auto ? c.pausedAuto : c.pausedSub;
    this.$('count').textContent = '';
    this.setMode('paused');
    this.audio.suspend();
  }

  /** 倒數一下再繼續，不會一回來就摔死 */
  private resume(): void {
    if (this.mode !== 'paused') return;
    this.audio.resume();
    this.countdown = 3;
    this.setMode('resuming');
  }

  private onVisibility(): void {
    if (document.hidden) {
      if (this.demo || this.mode === 'title') this.audio.suspend();
      else this.pause(true);
    } else {
      this.last = performance.now();
      if (this.demo || this.mode === 'title') this.audio.resume();
    }
  }

  /** 雙人對戰結束：誰先出局、為什麼、累計勝場 */
  private finishDuel(): void {
    const d = this.duel as Duel;
    const c = COPY[this.locale];
    const w = d.winner as 0 | 1 | 'draw';
    const loser = d.sims[w === 'draw' ? 0 : w === 0 ? 1 : 0].s;
    if (w !== 'draw') this.wins[w]++;
    this.totalRuns++;
    this.runs.push({ seed: d.seed, floor: loser.floor, score: loser.score, cause: loser.cause, time: loser.time });
    if (this.runs.length > 60) this.runs.shift();
    this.audio.stopMusic();
    this.audio.over(loser.cause as string);
    this.audio.record();
    this.$('banner').classList.remove('on');
    this.$('intro').classList.remove('on');
    this.$('hints').classList.remove('on');
    this.$('resH').textContent = w === 'draw' ? c.duel.draw : c.duel.win(w + 1);
    this.$('resTip').textContent = w === 'draw' ? c.duel.rule : c.duel.lose[loser.cause as NonNullable<SimState['cause']>](w === 0 ? 2 : 1);
    this.$('resDuel').innerHTML = d.sims
      .map((m, i) => {
        const row = (label: string, v: string | number) => `<div><span>${label}</span><b>${v}</b></div>`;
        return `<div class="sd-p${i + 1}${w === i ? ' win' : ''}"><em>${i + 1}P</em><strong><small>B</small>${m.s.floor}</strong>${row(c.score, m.s.score)}${row(c.duel.stomp, d.stomps[i])}${row(c.duel.tally, this.wins[i])}</div>`;
      })
      .join('');
    this.$('again').textContent = c.duel.again;
    this.$('new').classList.remove('on');
    this.$('result').classList.add('duel');
    this.setMode('dying');
  }

  private finish(): void {
    const s = this.sim.s;
    this.$('again').textContent = COPY[this.locale].again;
    this.$('result').classList.remove('duel');
    this.totalRuns++;
    this.runs.push({ seed: this.sim.seed, floor: s.floor, score: s.score, cause: s.cause, time: s.time });
    if (this.runs.length > 60) this.runs.shift();
    this.audio.stopMusic();
    this.audio.over(s.cause as string);
    this.$('banner').classList.remove('on');
    this.$('intro').classList.remove('on');

    const isNew = !this.demo && (s.score > this.best.score || s.floor > this.best.floor);
    if (isNew) {
      this.best = { floor: Math.max(s.floor, this.best.floor), score: Math.max(s.score, this.best.score) };
      writeJson(BEST_KEY, this.best);
      this.audio.record();
    }

    const c = COPY[this.locale];
    const cause = s.cause as NonNullable<SimState['cause']>;
    const lastSpike = [...s.hits].reverse().find((h) => h.cause === 'spike');
    this.$('resH').textContent = cause === 'spike' && lastSpike ? c.loseSpike[themeOf(lastSpike.floor)] : c.lose[cause];
    this.$('resFloor').textContent = String(s.floor);
    let rank = 0;
    RANK_FLOORS.forEach((f, i) => {
      if (s.floor >= f) rank = i;
    });
    this.$('resRank').textContent = c.ranks[rank];
    const stat = (label: string, v: number) => `<div><b>${v}</b><span>${label}</span></div>`;
    this.$('resStats').innerHTML =
      stat(c.score, s.score) + stat(c.statStreak, s.bestStreak) + stat(c.statGraze, s.grazes) + stat(c.statBottle, s.bottles);
    const nc = s.hits.filter((h) => h.cause === 'ceiling').length;
    const ns = s.hits.length - nc;
    const parts = [nc ? `${c.hitCeiling} ×${nc}` : '', ns ? `${c.hitSpike} ×${ns}` : ''].filter(Boolean);
    this.$('resHits').textContent = parts.length ? this.hitText(c.hits, parts) : c.noHits;
    this.$('resTip').textContent = (cause === 'pit' && c.tips[`pit-${s.lastKind}`]) || c.tips[cause];
    this.$('new').classList.toggle('on', isNew);
    this.setMode('dying');
  }

  private hitText(label: string, parts: string[]): string {
    const wide = this.locale === 'zh-TW' || this.locale === 'ja';
    return wide ? `${label}：${parts.join('、')}` : `${label}: ${parts.join(', ')}`;
  }

  // ---------- 輸入 ----------
  private clearInput(): void {
    this.keys = [];
    this.pointers.clear();
  }

  private bindInput(): void {
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (KEY_DIR[e.code]) {
        e.preventDefault();
        // 切回視窗後只會收到重複事件，沒記錄到的按鍵也要補上
        if (!e.repeat || !this.keys.includes(e.code)) {
          this.keys = this.keys.filter((k) => k !== e.code);
          this.keys.push(e.code);
        }
        return;
      }
      if (e.repeat) return;
      if (e.code === 'KeyM') {
        this.audio.unlock();
        this.toggleMute();
      } else if (e.code === 'Digit2' && this.mode === 'title') {
        this.audio.unlock();
        this.wins = [0, 0];
        this.startRun(true);
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.mode === 'paused') this.resume();
        else this.pause(false);
      } else if (e.code === 'Space' || e.code === 'Enter') {
        // 焦點在按鈕或連結上時交給瀏覽器處理
        const el = document.activeElement;
        if (el instanceof HTMLButtonElement || el instanceof HTMLAnchorElement) return;
        e.preventDefault();
        this.audio.unlock();
        if (this.mode === 'title') this.startRun(false);
        else if (this.mode === 'result' || (this.mode === 'dying' && this.modeT > 0.35)) this.startRun();
        else if (this.mode === 'paused') this.resume();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys = this.keys.filter((k) => k !== e.code);
    });

    const st = this.stage;
    // 單人：左右半邊各一個方向。雙人：左半邊歸 1P、右半邊歸 2P，各自再分左右；
    // 手指按下後就一直屬於同一位玩家，滑過中線也不會操作到對方
    const aim = (e: PointerEvent, player: 0 | 1): Dir => {
      const w = st.clientWidth;
      const mid = this.duel ? (w * (player === 0 ? 1 : 3)) / 4 : w / 2;
      return e.clientX < mid ? -1 : 1;
    };
    st.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'playing' && this.mode !== 'resuming') return;
      e.preventDefault();
      if (e.pointerType !== 'mouse') document.body.classList.add('sd-touch');
      try {
        st.setPointerCapture(e.pointerId);
      } catch {
        // 指標已失效時忽略
      }
      this.pointers.delete(e.pointerId);
      const player = this.duel && e.clientX >= st.clientWidth / 2 ? 1 : 0;
      this.pointers.set(e.pointerId, { player, dir: aim(e, player) });
    });
    st.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (p) p.dir = aim(e, p.player);
    });
    const up = (e: PointerEvent) => this.pointers.delete(e.pointerId);
    st.addEventListener('pointerup', up);
    st.addEventListener('pointercancel', up);
    st.addEventListener('lostpointercapture', up);
    st.addEventListener('contextmenu', (e) => e.preventDefault());
    if (window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('sd-touch');
  }

  /** 單人時兩組按鍵都能用；雙人時 A D 歸 1P、方向鍵歸 2P */
  private input(player: 0 | 1): Dir {
    let out: Dir = 0;
    for (const k of this.keys) {
      if (!this.duel || k.startsWith('Arrow') === (player === 1)) out = KEY_DIR[k];
    }
    for (const p of this.pointers.values()) if (p.player === player) out = p.dir;
    return out;
  }

  private syncPads(a: Dir, b: Dir): void {
    const key = `${a},${b}`;
    if (this.hudCache.pad === key) return;
    this.hudCache.pad = key;
    for (const id of ['pad', 'pad1']) {
      this.$(`${id}L`).classList.toggle('on', a < 0);
      this.$(`${id}R`).classList.toggle('on', a > 0);
    }
    this.$('pad2L').classList.toggle('on', b < 0);
    this.$('pad2R').classList.toggle('on', b > 0);
  }

  // ---------- 每幀 ----------
  private loop(t: number): void {
    requestAnimationFrame((n) => this.loop(n));
    const raw = Math.max(0, (t - this.last) / 1000);
    this.last = t;
    const dt = Math.min(raw, 0.1);
    this.modeT += dt;
    this.measure(raw);

    if (this.mode === 'resuming') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt * 2.4;
      const n = Math.ceil(this.countdown);
      const el = this.$('count');
      if (n <= 0) {
        el.textContent = '';
        this.setMode('playing');
      } else if (n !== before || el.textContent === '') {
        el.textContent = String(n);
        this.audio.tick();
      }
    }

    const running = this.mode === 'playing' || this.mode === 'title';
    if (running) {
      if (this.freeze > 0) this.freeze -= dt * this.speed;
      else this.acc += dt * this.speed;
      while (this.acc >= DT && this.alive && this.freeze <= 0) {
        this.acc -= DT;
        this.prev = this.speed > 1 || this.acc < DT ? { ...this.sim.s } : this.prev;
        const d = this.bot ? this.bot.dir(this.sim) : this.input(0);
        if (this.duel) this.stepDuel(this.duel, d);
        else {
          this.sim.step(d);
          if (!this.bot) this.trackHints(d);
          this.drain(this.sim, 0);
        }
      }
    }
    const paused = this.mode === 'paused' || this.mode === 'resuming';
    const alpha = !this.alive || paused || this.freeze > 0 ? 1 : Math.min(1, this.acc / DT);
    // 暫停時也持續重畫：調整視窗或畫質會清空畫布
    const second = this.duel && this.prev2 ? { sim: this.duel.sims[1], prev: this.prev2 } : undefined;
    this.view.render(this.sim, { prev: this.prev, cur: this.sim.s, alpha, dt: paused ? 0 : dt, second, ended: !this.alive });
    this.updateHud(dt);

    if (this.mode === 'title' && this.sim.s.status === 'over' && this.modeT > 0) {
      this.titleRestart += dt;
      if (this.titleRestart > 1.2) {
        this.titleRestart = 0;
        this.reset(generateSeed());
        this.bot = new Autopilot(this.sim.seed, SKILLS.demo);
      }
    }
    if (this.mode === 'dying' && this.modeT > 1.05 / Math.min(4, this.speed)) this.setMode('result');
    if (this.demo && this.mode === 'result' && this.modeT > 4.5 / Math.min(16, this.speed)) this.startRun();
  }
  private titleRestart = 0;

  private get alive(): boolean {
    return this.duel ? !this.duel.over : this.sim.s.status === 'playing';
  }

  private stepDuel(duel: Duel, d0: Dir): void {
    const b = duel.sims[1];
    this.prev2 = { ...b.s };
    duel.step(d0, this.bot2 ? this.bot2.dir(b) : this.input(1));
    this.drain(this.sim, 0);
    this.drain(b, 1);
    for (const k of duel.contacts) {
      this.view.contact(k.type, k.by, k.x, k.y);
      if (k.type === 'stomp') {
        this.audio.bounce();
        this.pop(COPY[this.locale].duel.stomp, k.x, k.y - 0.5, 'warm');
      } else this.audio.bump();
    }
    duel.contacts.length = 0;
    if (this.sim.s.time > DUEL_HINT) this.$('hints').classList.remove('on');
    if (duel.over) this.finishDuel();
  }

  private trackHints(d: Dir): void {
    if (d < 0 && !this.hintLeft) {
      this.hintLeft = true;
      this.$('kL').classList.add('ok');
    }
    if (d > 0 && !this.hintRight) {
      this.hintRight = true;
      this.$('kR').classList.add('ok');
    }
    const s = this.sim.s;
    if ((s.floor >= 2 && this.hintLeft && this.hintRight) || s.time > 9) this.$('hints').classList.remove('on');
  }

  private drain(sim: Simulation, who: 0 | 1): void {
    if (sim.events.length === 0) return;
    for (const e of sim.events) {
      this.view.handle(e, who);
      if (this.mode === 'title') continue;
      if (this.duel) {
        // 勝負由 Duel 判定；換主題只在領先者抵達時提示一次
        if (e.type === 'over') continue;
        if (e.type === 'theme') {
          if (e.floor <= this.themeFloor) continue;
          this.themeFloor = e.floor;
        }
      }
      this.react(e);
    }
    sim.events.length = 0;
  }

  private react(e: SimEvent): void {
    const c = COPY[this.locale];
    const a = this.audio;
    switch (e.type) {
      case 'land':
        a.land(e.impact, e.kind);
        break;
      case 'bounce':
        a.bounce();
        break;
      case 'crack':
        a.crack();
        break;
      case 'break':
        a.break();
        break;
      case 'hurt': {
        a.hurt(e.cause);
        this.freeze = 0.07;
        if (!this.duel) {
          const h = this.$('hurt');
          h.classList.remove('on');
          void h.offsetWidth;
          h.classList.add('on');
        }
        this.pop('−1', e.x, e.y - 1.5, 'bad');
        break;
      }
      case 'heal':
        a.heal();
        this.pop(e.full ? `${c.pop.full} +20` : c.pop.heal, e.x, e.y - 0.6, 'good');
        break;
      case 'bottle':
        a.bottle();
        this.pop('+5', e.x, e.y - 0.5, 'cool');
        break;
      case 'streak':
        a.streak(e.count);
        if (e.count >= 3) this.pop(`${c.pop.streak(e.count)} +${e.points}`, e.x, e.y - 1.5, 'warm');
        break;
      case 'graze':
        a.graze();
        this.pop(`${e.what === 'spike' ? c.pop.graze : c.pop.close} +${e.points}`, e.x, e.y - 0.9, 'cool');
        break;
      case 'dive':
        a.dive();
        this.freeze = Math.max(this.freeze, 0.035);
        this.pop(`${c.pop.dive(e.floors)} +${e.points}`, e.x, e.y - 1.9, 'big');
        break;
      case 'theme':
        a.themeUp();
        a.setMood(e.index, 1 + Math.min(0.32, e.floor * 0.0022));
        this.banner(c.themes[e.index], c.themeLine[e.index]);
        break;
      case 'over':
        this.finish();
        break;
      default:
    }
  }

  private banner(title: string, line: string): void {
    const b = this.$('banner');
    b.children[0].textContent = title;
    b.children[1].textContent = line;
    b.classList.remove('on');
    void b.offsetWidth;
    b.classList.add('on');
  }

  private pop(text: string, x: number, y: number, cls: string): void {
    const p = this.pops[this.popNext];
    this.popNext = (this.popNext + 1) % this.pops.length;
    p.x = Math.max(-3.4, Math.min(3.4, x));
    p.y = y;
    p.life = 0.85;
    p.el.textContent = text;
    p.el.className = 'sd-pop';
    void p.el.offsetWidth;
    p.el.className = `sd-pop on ${cls}`;
  }

  private put(el: HTMLElement, x: number, y: number): void {
    this.view.project(x, y, this.pt);
    el.style.transform = `translate(${this.pt.x.toFixed(1)}px, ${this.pt.y.toFixed(1)}px)`;
  }

  private updateHud(dt: number): void {
    const s = this.sim.s;
    const h = this.hudCache;
    const set = (key: string, v: string | number, fn: () => void) => {
      if (h[key] !== v) {
        h[key] = v;
        fn();
      }
    };
    set('floor', s.floor, () => {
      this.$('floorNum').textContent = String(s.floor);
    });
    set('score', s.score, () => (this.$('scoreNum').textContent = String(s.score)));
    const hearts = (id: string, hp: number) => {
      const el = this.$(id);
      el.setAttribute('aria-label', `${hp}/${MAX_HP}`);
      [...el.children].forEach((c, i) => c.classList.toggle('off', i >= hp));
      el.classList.toggle('low', hp === 1);
    };
    set('hp', s.hp, () => hearts('hearts', s.hp));
    const lead = this.duel ? Math.max(s.floor, this.duel.sims[1].s.floor) : s.floor;
    if (this.duel) {
      this.duel.sims.forEach((m, i) => {
        const n = i + 1;
        set(`f${n}`, m.s.floor, () => (this.$(`f${n}`).textContent = String(m.s.floor)));
        set(`h${n}`, m.s.hp, () => hearts(`h${n}`, m.s.hp));
        this.put(this.$(`tag${n}`), this.view.heroXY[i].x, this.view.heroXY[i].y - 1.95);
      });
    }
    set('streak', s.streak, () => {
      this.$('streak').classList.toggle('on', s.streak >= 2);
      if (s.streak >= 2) this.$('streakNum').textContent = String(s.streak);
    });
    if (s.streak >= 2) {
      const k = Math.max(0, 1 - (s.time - s.lastFreshLand) / 1.2);
      this.$('streakBar').style.transform = `scaleX(${k.toFixed(3)})`;
    }
    set('sky', themeOf(lead), () => (this.stage.style.background = THEMES[themeOf(lead)].sky));
    const live = this.mode === 'playing' && !this.bot;
    this.syncPads(live ? this.input(0) : 0, live ? this.input(1) : 0);

    for (const p of this.pops) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) p.el.classList.remove('on');
      else this.put(p.el, p.x, p.y);
    }

    // 最佳紀錄線的標籤
    const rows = this.sim.tower.rows;
    const by = this.best.floor > 0 && this.best.floor < rows.length ? rows[this.best.floor].y - 0.75 : -1;
    const tagOn = this.mode === 'playing' && !this.duel && by > s.camY + 1 && by < s.camY + 13;
    set('bestTag', String(tagOn), () => this.$('bestTag').classList.toggle('on', tagOn));
    if (tagOn) this.put(this.$('bestTag'), -4.3, by);

    this.updateIntro();
  }

  /** 平台首次登場時標出名稱與應對；同一種看過三次就不再打擾 */
  private updateIntro(): void {
    if (this.mode === 'title' || !this.alive) return;
    const s = this.sim.s;
    const ys = this.duel ? this.duel.sims.map((m) => m.s.y) : [s.y];
    const behind = Math.min(...ys);
    const ahead = Math.max(...ys);
    const el = this.$('intro');
    if (this.introP) {
      const p = this.introP;
      if (p.y < behind - 1.4 || p.y < s.camY + 1) {
        this.introP = null;
        el.classList.remove('on');
      } else this.put(el, Math.max(-1.9, Math.min(1.9, p.x)), p.y + 0.62);
      return;
    }
    const rows = this.sim.tower.rows;
    for (let i = this.sim.rowIndexAt(ahead) + 1; i < rows.length && rows[i].y < s.camY + 12.6; i++) {
      for (const p of rows[i].platforms) {
        if (!p.intro || p.kind === 'normal') continue;
        const n = this.seen[p.kind] ?? 0;
        if (n >= 3 && !this.demo) continue;
        if (!this.demo) {
          this.seen[p.kind] = n + 1;
          writeJson(SEEN_KEY, this.seen);
        }
        this.introP = p;
        const [name, how] = COPY[this.locale].kinds[p.kind];
        el.children[0].textContent = name;
        el.children[1].textContent = how;
        el.classList.toggle('bad', p.kind === 'spike');
        el.classList.add('on');
        return;
      }
    }
  }

  // ---------- 效能 ----------
  private measure(raw: number): void {
    if (raw <= 0 || raw > 0.5) return;
    this.frames.push(raw * 1000);
    if (this.frames.length > 600) this.frames.shift();
    // 持續低於約 40 fps 就自動改用省電畫質
    if (this.autoQuality && this.view.quality === 'high' && this.mode === 'playing') {
      this.slowT = raw > 0.025 ? this.slowT + raw : Math.max(0, this.slowT - raw * 1.5);
      if (this.slowT > 2.5) {
        this.view.setQuality('low');
        this.onResize();
        this.syncQuality();
      }
    }
    if (this.debug && this.frames.length % 20 === 0) {
      const p = this.perf();
      this.$('debug').textContent = `${p.fps} fps  p95 ${p.p95}ms\ncalls ${p.calls} tris ${p.tris}\ngeo ${p.geometries} tex ${p.textures}\nq ${p.quality} runs ${this.totalRuns} v ${scrollSpeed(this.sim.s.floor).toFixed(2)}\nseed ${this.sim.seed} next ${THEME_FLOORS - (this.sim.s.floor % THEME_FLOORS)}`;
    }
  }

  perf() {
    const f = [...this.frames].sort((a, b) => a - b);
    const avg = f.reduce((a, b) => a + b, 0) / Math.max(1, f.length);
    return {
      fps: Math.round(1000 / avg),
      p95: Number((f[Math.floor(f.length * 0.95)] ?? 0).toFixed(1)),
      p99: Number((f[Math.floor(f.length * 0.99)] ?? 0).toFixed(1)),
      frames: f.length,
      quality: this.view.quality,
      ...this.view.stats,
    };
  }

  clearPerf(): void {
    this.frames = [];
  }

  get snapshot() {
    const s = this.sim.s;
    return { mode: this.mode, floor: s.floor, score: s.score, hp: s.hp, cause: s.cause, time: s.time, x: s.x, muted: this.audio.muted, level: this.audio.level, p2: this.duel ? { x: this.duel.sims[1].s.x, floor: this.duel.sims[1].s.floor, hp: this.duel.sims[1].s.hp } : null, winner: this.duel?.winner ?? null };
  }

  /** 自動測試用：讓 AI 接手目前這局，但仍走玩家流程 */
  assist(on: boolean): void {
    this.bot = on ? new Autopilot(this.sim.seed, SKILLS.expert) : null;
  }
}

declare global {
  interface Window {
    __STAIR_DROP__?: StairDropApp;
  }
}

window.__STAIR_DROP__ = new StairDropApp();
