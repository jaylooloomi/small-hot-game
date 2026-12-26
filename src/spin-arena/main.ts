import './spinArena.css';
import { ARENA_IDS, ARENAS, ArenaId, START_R } from './arenas';
import { Difficulty, DuelAi } from './ai';
import { SpinAudio } from './audio';
import { DASH_COOLDOWN, DT, Duel, DuelEvent, HARD_LIMIT, LaunchPlan, OVERTIME_AT, PERFECT_PULL, TopInput, pullQuality } from './duel';
import { COPY, Copy, LOCALES, LOCALE_LABEL, Locale, loadLocale, saveLocale } from './i18n';
import { ItemId } from './items';
import { ITEM_COLORS } from './itemModels';
import { NAME_MAX, cleanName, loadPlates, readPicture, savePlates, withLink } from './plates';
import { Rng } from './rng';
import { TOPS, TOP_IDS, TopId } from './specs';
import { ArenaView, Quality } from './view';

type Mode = 'solo' | 'duo' | 'demo';
type Phase = 'title' | 'select' | 'launch' | 'fight' | 'verdict' | 'result';
type ArenaChoice = ArenaId | 'random';
const DIFFS: readonly Difficulty[] = ['easy', 'normal', 'hard'];
const BEST_KEY = 'spin_arena_best_streak';
const SEEN_KEY = 'spin_arena_seen';
const ITEMS_KEY = 'spin_arena_items';

interface Pull { state: 'idle' | 'pulling' | 'locked'; t: number; pull: number; aim: number; tick: number }
interface Pad { id: number; ox: number; oy: number; x: number; y: number }

const q = new URLSearchParams(location.search);
const DEMO = q.get('demo') === '1';
const DEBUG = q.get('debug') === '1';
/** Only honoured in demo mode, where it lets a soak test cover hours in minutes. */
const SPEED = DEMO ? Math.max(1, Math.min(16, Number(q.get('speed')) || 1)) : 1;

const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? { ...d, ...JSON.parse(v) } : d; } catch { return d; } },
  set(k: string, v: unknown): void { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } },
};
const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  back: svg('<path d="m14 5-7 7 7 7"/>'),
  sound: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>'),
  muted: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="m16 9.5 5 5m0-5-5 5"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  face: svg('<circle cx="12" cy="9" r="4"/><path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6"/>'),
};

class App {
  private view: ArenaView;
  private audio = new SpinAudio();
  private ui = document.getElementById('ui')!;
  private locale: Locale = loadLocale(q.get('lang'));
  private t: Copy = COPY[this.locale];
  private rng = new Rng(Number(q.get('seed')) || (Math.random() * 2 ** 31) | 0);
  private mode: Mode = DEMO ? 'demo' : 'solo';
  private phase: Phase = 'title';
  private paused = false;
  private diff: Difficulty = 'easy';
  private arenaChoice: ArenaChoice = 'bowl';
  private arena: ArenaId = 'bowl';
  private picks: [TopId, TopId] = ['ember', 'heart'];
  private pickTurn = 0;
  private duel: Duel | null = null;
  private ais: (DuelAi | null)[] = [null, null];
  private plans: LaunchPlan[] = [];
  private pulls: [Pull, Pull] = [newPull(), newPull()];
  private score: [number, number] = [0, 0];
  private round = 1;
  private clock = 0;
  private acc = 0;
  private hitstop = 0;
  private slow = 1;
  private keys = new Set<string>();
  private tap: { dash: boolean; special: boolean }[] = [{ dash: false, special: false }, { dash: false, special: false }];
  private pads: (Pad | null)[] = [null, null];
  private inputs: [TopInput, TopInput] = [blank(), blank()];
  private streak = 0;
  private best = store.get<Record<Difficulty, number>>(BEST_KEY, { easy: 0, normal: 0, hard: 0 });
  private seen = store.get(SEEN_KEY, { launch: 0, fight: 0 });
  private rounds: { winner: number; reason: keyof Copy['ends'] }[] = [];
  private stats = { hits: 0, best: 0, time: 0 };
  private portraits: Record<TopId, string>;
  private last = performance.now();
  private cueUntil = 0;
  private overlayAt = 0;
  private won = false;
  private matches = 0;
  private portrait = false;
  private el: Record<string, HTMLElement> = {};
  private hudCache: Record<string, string> = {};
  private demoTimer = 0;
  private withItems = q.get('items') !== '0' && store.get(ITEMS_KEY, { on: true }).on;
  /** Saved on this device, and what is on show (the address can override it for one visit). */
  private own = loadPlates();
  private plates = withLink(this.own, q);

  constructor() {
    this.view = new ArenaView(document.getElementById('stage')!);
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    this.view.reducedMotion = mq.matches;
    mq.addEventListener('change', () => { this.view.reducedMotion = mq.matches; });
    const quality = q.get('quality');
    if (quality === 'high' || quality === 'low' || quality === 'medium') this.view.setQuality(quality);
    this.portraits = this.view.portraits(160);
    if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
    document.body.classList.toggle('debug', DEBUG);
    this.build();
    this.bind();
    if (DEMO) { this.audio.unlock(); this.demoMatch(); } else this.title();
    requestAnimationFrame(this.frame);
    if (DEBUG) Object.assign(window, { __view: this.view, __app: this });
    if (DEMO || DEBUG) {
      (window as unknown as Record<string, unknown>).__spin = () => ({
        phase: this.phase, matches: this.matches, items: this.duel?.items.map((x) => x.id) ?? [], fire: this.duel?.fireT ?? 0, score: [...this.score], round: this.round, time: this.duel?.time ?? 0, paused: this.paused,
        tops: this.duel?.tops.map((s) => ({ id: s.spec.id, x: s.x, z: s.z, spin: s.spin, armor: s.armor, gauge: s.gauge })), pulls: this.pulls.map((p) => ({ ...p })), ...this.view.stats,
      });
    }
  }

  // ---------- DOM ----------
  private build(): void {
    const t = this.t;
    document.documentElement.lang = this.locale === 'zh-TW' ? 'zh-Hant' : this.locale;
    document.title = `${t.title} — VTuber Playbox`;
    const panel = (i: number) => `
      <section class="panel p${i}" data-k="panel${i}">
        <div class="who"><b data-k="name${i}"></b><span class="pips" data-k="pips${i}"><i></i><i></i></span></div>
        <div class="bar spin" role="img" aria-label="${t.spin}"><i data-k="spin${i}"></i><em>${t.spin}</em></div>
        <div class="bar armor" role="img" aria-label="${t.armor}"><i data-k="armor${i}"></i></div>
        <div class="bar gauge" role="img" aria-label="${t.specialLabel}"><i data-k="gauge${i}"></i></div>
        <p class="fxs" data-k="fxs${i}"></p>
      </section>`;
    const controls = (i: number) => `
      <div class="pad p${i}" data-k="pad${i}">
        <button type="button" class="act dash" data-act="dash" data-p="${i}"><span>${t.dash}</span></button>
        <button type="button" class="act special" data-act="special" data-p="${i}"><span data-k="spName${i}"></span></button>
      </div>
      <div class="stick p${i}" data-k="stick${i}"><i></i></div>
      <div class="meter p${i}" data-k="meter${i}">
        <p data-k="meterText${i}"></p>
        <div class="track"><span class="zone"></span><b data-k="needle${i}"></b></div>
        <small>${t.aimHint}</small>
      </div>`;
    this.ui.innerHTML = `
      <div class="hud" data-k="hud">
        ${panel(0)}
        <div class="mid"><span data-k="clock">0</span><small data-k="roundText"></small></div>
        ${panel(1)}
      </div>
      ${controls(0)}${controls(1)}
      ${[0, 1].map((i) => `<div class="itag" data-k="itag${i}"></div>`).join('')}
      ${[0, 1].map((i) => `<div class="tag p${i}" data-k="tag${i}"><span class="face" data-face="${i}"></span><b data-k="tagName${i}"></b></div>`).join('')}
      <p class="cue" data-k="cue" aria-live="polite"></p>
      <p class="keys" data-k="keys"></p>
      <div class="banner" data-k="banner"><strong></strong><span></span></div>
      <div class="screen" data-k="screen"></div>
      <nav class="tools">
        <a class="tool wide" data-k="back" href="${import.meta.env.BASE_URL}">${ICON.back}<span>${t.back}</span></a>
        <button type="button" class="tool" data-act="lang" data-k="lang">${LOCALE_LABEL[this.locale]}</button>
        <button type="button" class="tool" data-act="mute" data-k="mute"></button>
        <button type="button" class="tool" data-act="pause" data-k="pauseBtn" aria-label="${t.pause}">${ICON.pause}</button>
      </nav>
      <div class="veil" data-k="veil"></div>
      <pre class="dbg" data-k="dbg"></pre>`;
    this.el = {};
    this.hudCache = {};
    this.ui.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => { this.el[e.dataset.k!] = e; });
    this.paintFaces();
    this.renderMute();
    this.layout();
  }

  /** Pictures and names are the player's own content: always set as properties, never as markup. */
  private paintFaces(root: HTMLElement = this.ui): void {
    root.querySelectorAll<HTMLElement>('[data-face]').forEach((e) => {
      const i = Number(e.dataset.face);
      const src = this.plates[i].img;
      if (!src) { e.replaceChildren(); return; }
      if (e.querySelector('img')?.getAttribute('src') === src) return;
      const img = new Image();
      img.alt = '';
      img.draggable = false;
      img.referrerPolicy = 'no-referrer';
      // A dead link leaves just the name, not a broken-image icon.
      img.onerror = () => { if (this.plates[i].img === src) { this.plates[i].img = ''; this.paintFaces(); } };
      img.src = src;
      e.replaceChildren(img);
    });
  }

  private renderMute(): void {
    this.el.mute.innerHTML = this.audio.muted ? ICON.muted : ICON.sound;
    this.el.mute.setAttribute('aria-label', this.audio.muted ? this.t.unmute : this.t.mute);
  }

  private setText(k: string, v: string): void {
    if (this.hudCache[k] === v) return;
    this.hudCache[k] = v;
    this.el[k].textContent = v;
  }
  private setStyle(k: string, prop: string, v: string): void {
    const key = `${k}|${prop}`;
    if (this.hudCache[key] === v) return;
    this.hudCache[key] = v;
    this.el[k].style.setProperty(prop, v);
  }

  private layout(): void {
    this.portrait = innerWidth < innerHeight;
    document.body.classList.toggle('portrait', this.portrait);
    // Portrait turns the arena a quarter so the player always launches from the bottom.
    this.view.yaw = this.portrait ? -Math.PI / 2 : 0;
    this.view.resize();
    this.inset();
  }

  private inset(): void {
    const touch = document.body.classList.contains('touch');
    const i = this.view.inset;
    const p = this.portrait;
    if (this.phase === 'title') Object.assign(i, p ? { top: 0.04, bottom: 0.5, left: 0, right: 0 } : { top: 0.02, bottom: 0.02, left: 0.42, right: 0 });
    else if (this.phase === 'select') Object.assign(i, p ? { top: 0.05, bottom: 0.6, left: 0, right: 0 } : { top: 0.05, bottom: 0.08, left: 0, right: 0.5 });
    else if (this.mode === 'duo' && touch) Object.assign(i, p ? { top: 0.22, bottom: 0.2, left: 0, right: 0 } : { top: 0.18, bottom: 0.05, left: 0.1, right: 0.1 });
    else if (this.phase === 'verdict') Object.assign(i, p ? { top: 0.3, bottom: 0.12, left: 0, right: 0 } : { top: 0.36, bottom: 0.02, left: 0, right: 0 });
    else Object.assign(i, p ? { top: 0.2, bottom: 0.18, left: 0, right: 0 } : { top: 0.23, bottom: 0.06, left: 0, right: 0 });
  }

  private setPhase(p: Phase): void {
    this.phase = p;
    if (p === 'title' || p === 'select') this.audio.setMusic('A');
    if (p === 'launch') this.audio.setMusic('B');
    if (p === 'fight') this.audio.setMusic(this.round === 3 ? 'D' : 'C');
    if (p === 'result') this.audio.setMusic('E');
    document.body.dataset.phase = p;
    document.body.dataset.mode = this.mode;
    this.inset();
  }

  // ---------- screens ----------
  private title(): void {
    this.mode = 'solo';
    this.streak = 0;
    this.setPhase('title');
    this.view.showcase = null;
    this.view.closeUp = 0;
    this.slow = 1;
    this.arena = 'bowl';
    this.backdrop();
    const t = this.t;
    const top = Math.max(...DIFFS.map((d) => this.best[d]));
    this.screen(`
      <div class="hero">
        <h1>${t.title}</h1>
        <p class="lead">${t.tagline}</p>
        <div class="cta">
          <button type="button" class="btn main" data-act="solo">${t.solo}</button>
          <button type="button" class="btn" data-act="duo">${t.duo}</button>
        </div>
        <p class="links"><button type="button" class="link" data-act="how">${t.howTo}</button><button type="button" class="link" data-act="plates">${t.plates}</button></p>
        ${top > 0 ? `<p class="record">${t.best} <b>${top}</b></p>` : ''}
      </div>`);
  }

  /** Two hard AIs spar behind the title so the first glance already shows the game. */
  private backdrop(): void {
    const a = this.rng.pick(TOP_IDS);
    const b = this.rng.pick(TOP_IDS.filter((x) => x !== a));
    this.prepare([a, b], ['hard', 'hard']);
    this.plans.forEach((p, i) => this.duel!.launch(i, p));
  }

  private select(): void {
    this.setPhase('select');
    this.duel = null;
    this.view.closeUp = 0;
    this.slow = 1;
    const t = this.t;
    const who = this.pickTurn;
    const id = this.picks[who];
    const s = TOPS[id];
    const c = t.tops[id];
    const sp = t.specials[s.special];
    this.view.setArena(this.arenaChoice === 'random' ? 'bowl' : this.arenaChoice);
    this.view.showcase = { id, alt: who === 1 && this.picks[0] === id };
    const seg = (act: string, items: readonly (readonly [string, string, boolean])[]) =>
      `<div class="seg">${items.map(([v, label, on]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${on}">${label}</button>`).join('')}</div>`;
    const last = this.mode === 'solo' || who === 1;
    this.screen(`
      <div class="sheet p${who}">
        <div class="top"><h2>${this.mode === 'duo' ? t.pickP(who + 1) : t.pick}</h2>
          <button type="button" class="chip" data-act="plates" aria-label="${t.plates}"><span class="face" data-face="${who}"></span>${this.plates[who].img ? '' : ICON.face}<span>${t.plates}</span></button></div>
        <div class="cards">${TOP_IDS.map((x) => `
          <button type="button" class="card" data-act="top" data-v="${x}" aria-pressed="${x === id}">
            <img src="${this.portraits[x]}" width="80" height="80" alt="" /><b>${t.tops[x].name}</b><span>${t.tops[x].role}</span>
          </button>`).join('')}</div>
        <div class="detail">
          <p class="feel">${c.feel}</p>
        <dl>${(['power', 'weight', 'stamina', 'speed'] as const).map((k) => `<div><dt>${t.stat[k]}</dt><dd style="--v:${s.card[k]}"></dd></div>`).join('')}</dl>
          <p class="sp"><b>${t.specialLabel}・${sp.name}</b>${sp.what}</p>
        </div>
        ${last ? `
          ${this.mode === 'solo' ? `<div class="opt"><span>${t.difficulty}</span>${seg('diff', DIFFS.map((d) => [d, t.diff[d], d === this.diff] as const))}</div>` : ''}
          <div class="opt"><span>${t.arena}</span>${seg('arena', [...ARENA_IDS.map((a) => [a, t.arenas[a].name, a === this.arenaChoice] as const), ['random', t.random, this.arenaChoice === 'random'] as const])}</div>
          <div class="opt"><p class="note">${this.arenaChoice === 'random' ? '' : t.arenas[this.arenaChoice].note}</p>
            <button type="button" class="chip" data-act="items" aria-pressed="${this.withItems}">${t.itemsLabel}<b>${this.withItems ? t.on : t.off}</b></button></div>` : ''}
        <div class="row">
          <button type="button" class="btn ghost" data-act="home">${t.home}</button>
          <button type="button" class="btn main" data-act="go">${t.start}</button>
        </div>
      </div>`);
  }

  private screen(html: string): void {
    const s = this.el.screen;
    const focus = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('.screen [data-act]');
    const key = focus ? `[data-act="${focus.dataset.act}"]${focus.dataset.v ? `[data-v="${focus.dataset.v}"]` : ''}` : '';
    s.innerHTML = html;
    s.classList.toggle('on', html !== '');
    this.paintFaces(s);
    if (key) s.querySelector<HTMLElement>(key)?.focus({ preventScroll: true });
  }

  // ---------- match flow ----------
  private startMatch(fresh = true): void {
    if (fresh) this.streak = this.mode === 'solo' ? this.streak : 0;
    this.score = [0, 0];
    this.rounds = [];
    this.round = 1;
    this.stats = { hits: 0, best: 0, time: 0 };
    this.arena = this.arenaChoice === 'random' ? this.rng.pick(ARENA_IDS) : this.arenaChoice;
    this.audio.gong(false);
    this.startRound();
  }

  private pickOpponent(): void {
    const old = this.picks[1];
    this.picks[1] = this.rng.pick(TOP_IDS.filter((x) => x !== old));
  }

  private prepare(tops: readonly [TopId, TopId], skills: readonly (Difficulty | null)[]): void {
    const seed = (this.rng.next() * 2 ** 31) | 0;
    this.view.setArena(this.arena);
    this.view.setTops(tops);
    this.duel = new Duel(ARENAS[this.arena], [TOPS[tops[0]], TOPS[tops[1]]], seed, this.withItems);
    this.ais = skills.map((s, i) => (s ? new DuelAi(i, s, seed + i * 977) : null));
    this.plans = this.ais.map((a) => a?.launchPlan() ?? { pull: 0.5, aim: 0 });
    this.view.snapshot(this.duel);
    this.acc = 0;
    this.hitstop = 0;
    this.slow = 1;
    this.view.closeUp = 0;
  }

  private startRound(): void {
    const t = this.t;
    this.view.showcase = null;
    this.screen('');
    const ai: Difficulty | null = this.mode === 'duo' ? null : this.mode === 'demo' ? 'hard' : this.diff;
    this.prepare(this.picks, [this.mode === 'demo' ? 'hard' : null, ai]);
    this.duel!.tops.forEach((s) => { s.spin = 0; });
    this.pulls = [newPull(), newPull()];
    this.ais.forEach((a, i) => { if (a) this.pulls[i] = { ...newPull(), state: 'locked', pull: this.plans[i].pull, aim: this.plans[i].aim }; });
    this.pads = [null, null];
    this.tap.forEach((x) => { x.dash = x.special = false; });
    this.clock = 0;
    this.setPhase('launch');
    const names = this.names();
    names.forEach((n, i) => {
      this.setText(`name${i}`, `${n} ${t.tops[this.picks[i]].name}`);
      this.setText(`tagName${i}`, n);
      this.setText(`spName${i}`, t.specials[TOPS[this.picks[i]].special].name);
      this.el[`pips${i}`].querySelectorAll('i').forEach((p, k) => p.classList.toggle('on', k < this.score[i]));
      this.el[`meter${i}`].classList.toggle('on', !this.ais[i]);
    });
    this.setText('roundText', this.round === 3 ? t.finalRound : t.round(this.round));
    this.setText('keys', this.mode === 'demo' ? t.demo : this.mode === 'duo' ? t.controlsDuo : t.controlsSolo);
    this.el.banner.classList.remove('on');
    this.cue('');
    this.renderMeters();
  }

  private get colon(): string { return this.locale === 'en' || this.locale === 'ko' ? ': ' : '：'; }
  private names(): [string, string] {
    const t = this.t;
    const plain: [string, string] = this.mode === 'solo' ? [t.you, t.ai] : this.mode === 'duo' ? [t.p(1), t.p(2)] : [`${t.ai} 1`, `${t.ai} 2`];
    return [this.plates[0].name || plain[0], this.plates[1].name || plain[1]];
  }

  private updateLaunch(dt: number): void {
    this.clock += dt;
    this.pulls.forEach((p, i) => {
      if (this.ais[i]) {
        this.duel!.tops[i].spin = Math.min(0.9, this.clock * 0.9);
        return;
      }
      if (p.state === 'pulling') {
        p.t += dt;
        // Rises, overshoots, falls back: the sweet spot comes round twice per cycle.
        const u = (p.t / 0.95) % 2;
        p.pull = u < 1 ? u : 2 - u;
        const step = Math.floor(p.t * 16);
        if (step !== p.tick) { p.tick = step; this.audio.ratchet(p.pull); }
        const d = this.keyDir(i);
        const pad = this.pads[i];
        const a = this.view.toArena(d.x, d.y);
        const sign = i === 0 ? 1 : -1;
        const key = Math.abs(a.z) > 0.01 ? a.z * sign : a.x;
        p.aim = clamp(p.aim + key * dt * 1.7, -1, 1);
        if (pad) {
          const m = this.view.toArena(pad.x - pad.ox, -(pad.y - pad.oy));
          const v = Math.abs(m.z) >= Math.abs(m.x) * 0.6 ? m.z * sign : m.x;
          p.aim = clamp(v / 90, -1, 1);
        }
      } else if (p.state === 'idle') {
        const d = this.keyDir(i);
        const a = this.view.toArena(d.x, d.y);
        p.aim = clamp(p.aim + (Math.abs(a.z) > 0.01 ? a.z * (i === 0 ? 1 : -1) : a.x) * dt * 1.7, -1, 1);
        // Never let an idle seat stall a two-player table.
        if (this.clock > 14 && this.mode === 'duo') { p.state = 'locked'; p.pull = 0.55; }
      }
      this.duel!.tops[i].spin = p.state === 'idle' ? 0.05 : 0.15 + p.pull * 0.75;
    });
    this.renderMeters();
    const ready = this.pulls.every((p) => p.state === 'locked');
    if (ready && (this.mode !== 'demo' || this.clock > 1.1)) this.release();
  }

  private renderMeters(): void {
    const t = this.t;
    this.pulls.forEach((p, i) => {
      const angle = (i === 0 ? 0 : Math.PI) + p.aim * 0.96;
      this.view.aim(i, true, angle, p.state === 'idle' ? 0.2 : p.pull, i === 0 ? -START_R : START_R, ARENAS[this.arena].height(START_R));
      if (this.ais[i]) return;
      this.setStyle(`needle${i}`, 'left', `${(p.pull * 100).toFixed(1)}%`);
      const touch = document.body.classList.contains('touch');
      const key = this.mode === 'duo' ? (i ? 'K' : 'F') : this.locale === 'en' ? 'Space' : this.locale === 'ja' ? 'スペース' : this.locale === 'ko' ? '스페이스' : '空白鍵';
      this.setText(`meterText${i}`, p.state === 'locked' ? t.ready : p.state === 'pulling' ? t.release : touch ? t.pullTouch : t.pullKey(key));
      this.el[`meter${i}`].dataset.state = p.state;
    });
  }

  private pullStart(i: number): void {
    const p = this.pulls[i];
    if (this.phase !== 'launch' || this.paused || this.ais[i] || p.state !== 'idle') return;
    p.state = 'pulling';
    p.t = 0;
  }
  private pullEnd(i: number): void {
    const p = this.pulls[i];
    if (this.phase !== 'launch' || p.state !== 'pulling') return;
    // A stray tap would throw a dud; treat it as not having started.
    if (p.t < 0.14) { p.state = 'idle'; p.pull = 0; return; }
    p.state = 'locked';
  }

  private release(): void {
    const d = this.duel!;
    let q0 = 0;
    this.pulls.forEach((p, i) => {
      d.launch(i, { pull: p.pull, aim: p.aim });
      const quality = pullQuality(p.pull);
      if (!this.ais[i]) {
        q0 = Math.max(q0, quality);
        if (quality === 1) this.cue(this.t.perfect, 1.1);
      }
      this.view.aim(i, false, 0, 0, 0, 0);
      this.el[`meter${i}`].classList.remove('on');
    });
    this.audio.rip(q0);
    this.view.snapshot(d);
    this.setPhase('fight');
    this.clock = 0;
    this.tap.forEach((x) => { x.dash = x.special = false; });
    // The launch gesture must not carry over as steering.
    this.pads = [null, null];
  }

  private readInput(i: number): TopInput {
    const ai = this.ais[i];
    if (ai) return ai.step(this.duel!);
    const out = this.inputs[i];
    let { x, y } = this.keyDir(i);
    const pad = this.pads[i];
    if (pad) {
      const dx = pad.x - pad.ox;
      const dy = pad.y - pad.oy;
      const l = Math.hypot(dx, dy);
      if (l > 8) { const m = Math.min(1, l / 46); x = (dx / l) * m; y = (-dy / l) * m; }
    }
    const a = this.view.toArena(x, y);
    out.x = a.x; out.z = a.z;
    out.dash = this.tap[i].dash;
    out.special = this.tap[i].special;
    this.tap[i].dash = this.tap[i].special = false;
    return out;
  }

  private onEvent(e: DuelEvent): void {
    const d = this.duel!;
    const t = this.t;
    this.view.onEvent(e, d);
    const quiet = this.phase === 'title';
    const human = (i: number) => !quiet && !this.ais[i];
    if (!quiet) switch (e.type) {
      case 'hit':
        this.audio.hit(e.power, this.picks[0], this.picks[1]);
        if (e.power > 5 && SPEED === 1) this.hitstop = Math.max(this.hitstop, Math.min(0.1, (e.power - 3) * 0.009));
        if (e.power > 9 && navigator.vibrate && document.body.classList.contains('touch')) navigator.vibrate(24);
        break;
      case 'wall': this.audio.wall(e.power); break;
      case 'drum': this.audio.drum(e.power); break;
      case 'dash': this.audio.dash(); break;
      case 'windup': {
        this.audio.windup();
        const sp = t.specials[d.tops[e.who].spec.special];
        if (human(1 - e.who) && this.mode === 'solo') this.cue(`${sp.name}${this.colon}${sp.dodge}`, 1.5, 'warn');
        else this.cue(`${this.names()[e.who]} ${sp.name}`, 1.2, `p${e.who}`);
        break;
      }
      case 'special': this.audio.special(); break;
      case 'interrupt': this.audio.broken(); this.cue(t.interrupted, 1, `p${1 - e.who}`); break;
      case 'riposte': this.audio.broken(); break;
      case 'gaugeFull':
        if (human(e.who)) {
          this.audio.ready();
          if (this.mode === 'solo') this.cue(t.specialReady(document.body.classList.contains('touch') ? '' : 'E').trim(), 1.4, 'p0');
        }
        break;
      case 'itemSpawn': this.audio.itemDrop(); break;
      case 'item': {
        this.audio.item(e.item);
        const it = t.items[e.item];
        const text = `${it.name}${this.colon}${it.what}`;
        const all = e.item === 'fire' || e.item === 'bang';
        this.cue(this.mode === 'solo' && e.who === 0 ? text : `${this.names()[e.who]} ${text}`, 1.7, all ? 'warn' : `p${e.who}`);
        break;
      }
      case 'charm': this.audio.charm(); this.cue(t.blocked, 0.9, `p${e.who}`); break;
      case 'bomb': this.audio.bang(); break;
      case 'gates': this.audio.gong(false); this.cue(t.gatesOpen, 1.6, 'warn'); break;
      case 'overtime': this.audio.gong(false); this.audio.setMusic('D'); this.cue(t.overtime, 1.5, 'warn'); break;
      case 'end': this.verdict(e.reason); break;
    }
    else if (e.type === 'end') this.demoTimer = 0;
  }

  private verdict(reason: keyof Copy['ends']): void {
    const d = this.duel!;
    this.setPhase('verdict');
    this.clock = 0;
    this.score[d.winner]++;
    this.stats.time += d.time;
    this.rounds.push({ winner: d.winner, reason });
    for (const top of this.mode === 'duo' ? d.tops : [d.tops[0]]) {
      this.stats.hits += top.hits;
      this.stats.best = Math.max(this.stats.best, top.bestHit);
    }
    this.cue('');
    if (reason === 'burst') this.audio.shatter();
    this.slow = this.view.reducedMotion ? 0.6 : 0.2;
    this.view.closeUp = this.view.reducedMotion ? 0 : 1;
    this.hitstop = SPEED === 1 ? 0.12 : 0;
    this.verdictReason = reason;
  }
  private verdictReason: keyof Copy['ends'] = 'stop';

  private updateVerdict(dt: number): void {
    const before = this.clock;
    this.clock += dt;
    const at = (s: number) => before < s && this.clock >= s;
    const d = this.duel!;
    if (at(0.75)) {
      this.audio.gong(true);
      const [big, small] = this.el.banner.children;
      big.textContent = this.t.ends[this.verdictReason];
      small.textContent = this.t.pWins(this.names()[d.winner]);
      small.textContent += ` · ${this.score[0]} : ${this.score[1]}`;
      this.el.banner.className = `banner on p${d.winner}`;
      this.el[`pips${d.winner}`].querySelectorAll('i').forEach((p, k) => p.classList.toggle('on', k < this.score[d.winner]));
    }
    if (at(1.5)) this.slow = 0.7;
    if (this.clock > 2.7) {
      this.el.banner.classList.remove('on');
      if (Math.max(...this.score) >= 2) this.result();
      else { this.round++; this.startRound(); }
    }
  }

  private result(): void {
    this.setPhase('result');
    this.matches++;
    this.overlayAt = performance.now();
    this.demoTimer = 0;
    this.view.closeUp = 0;
    const t = this.t;
    const w = this.score[0] > this.score[1] ? 0 : 1;
    this.won = this.mode !== 'solo' || w === 0;
    let fresh = false;
    if (this.mode === 'solo') {
      if (this.won) {
        this.streak++;
        if (this.streak > this.best[this.diff]) { this.best[this.diff] = this.streak; store.set(BEST_KEY, this.best); fresh = true; }
      }
    }
    if (this.won) this.audio.win(); else this.audio.lose();
    const head = this.mode === 'solo' ? (this.won ? t.win : t.lose) : t.pWins(this.mode === 'demo' ? `${this.names()[w]} ${t.tops[this.picks[w]].name}` : this.names()[w]);
    const face = `<span class="face big" data-face="${w}"></span>`;
    const row = (k: string, v: string, hot = false) => `<div${hot ? ' class="hot"' : ''}><dt>${k}</dt><dd>${v}</dd></div>`;
    this.screen(`
      <div class="result ${this.won ? 'won' : 'lost'} p${w}">
        ${face}<h2>${esc(head)}</h2>
        <p class="scoreline"><b>${this.score[0]}</b><i>:</i><b>${this.score[1]}</b></p>
        <ol class="recap">
          ${this.rounds.map(({ winner, reason }, i) => `
            <li class="p${winner}"><small>${t.round(i + 1)}</small>
              <b>${esc(t.pWins(this.names()[winner]))}</b>${t.ends[reason]}</li>`).join('')}
        </ol>
        <dl>
          ${this.mode === 'solo' ? row(`${t.streak}（${t.diff[this.diff]}）`, String(this.streak)) + row(fresh ? t.newBest : t.best, String(this.best[this.diff]), fresh) : ''}
          ${this.mode === 'demo' ? '' : row(t.bestHit, String(Math.round(this.stats.best * 10))) + row(this.mode === 'duo' ? t.totalHits : t.hits, String(this.stats.hits))}
          ${row(t.time, `${this.stats.time.toFixed(1)} ${t.sec}`)}
        </dl>
        ${this.mode === 'demo' ? '' : `
        <div class="cta">
          <button type="button" class="btn main" data-act="again">${this.mode === 'solo' && this.won ? t.next : t.rematch}</button>
          <button type="button" class="btn" data-act="change">${t.change}</button>
        </div>
        <button type="button" class="link" data-act="home">${t.home}</button>`}
      </div>`);
    if (this.mode === 'solo' && !this.won) this.streak = 0;
  }

  private again(): void {
    if (this.mode === 'solo' && this.won) {
      this.pickOpponent();
      if (this.arenaChoice !== 'random') this.arenaChoice = this.rng.pick(ARENA_IDS.filter((a) => a !== this.arenaChoice));
    }
    this.startMatch(false);
  }

  private demoMatch(): void {
    this.mode = 'demo';
    const a = this.rng.pick(TOP_IDS);
    this.picks = [a, this.rng.pick(TOP_IDS.filter((x) => x !== a))];
    this.arenaChoice = ARENA_IDS[this.matches % ARENA_IDS.length];
    this.startMatch();
  }

  // ---------- loop ----------
  private frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const real = Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    if (this.paused) return;
    // Below 10 fps the match slows down rather than skipping ahead.
    const dt = Math.min(real, 0.1) * SPEED;
    let sim = 0;
    if (this.phase === 'launch') this.updateLaunch(dt);
    if (this.phase === 'verdict') this.updateVerdict(dt);
    // Evaluated after the phase updates above: a round that has just been set up must not be stepped.
    const running = this.phase === 'fight' || this.phase === 'verdict' || this.phase === 'title' || this.phase === 'result';
    if (this.duel && running) {
      if (this.hitstop > 0) this.hitstop -= real;
      else sim = dt * this.slow;
      this.acc += sim;
      while (this.acc >= DT && this.duel) {
        this.acc -= DT;
        this.view.snapshot(this.duel);
        const d: Duel = this.duel;
        d.step(d.winner < 0 ? [this.readInput(0), this.readInput(1)] : [IDLE, IDLE]);
        for (const e of d.drainEvents()) this.onEvent(e);
        if (this.duel !== d) break;
      }
    }
    if (this.phase === 'title' && this.duel && this.duel.winner >= 0) {
      this.demoTimer += dt;
      if (this.demoTimer > 2) this.backdrop();
    }
    if (this.phase === 'result' && this.mode === 'demo') {
      this.demoTimer += dt;
      if (this.demoTimer > 4.5) this.demoMatch();
    }
    this.view.render(this.duel, Math.min(1, this.acc / DT), this.phase === 'launch' || this.phase === 'select' ? dt : sim, real);
    this.hud(now);
  };

  private hud(now: number): void {
    const d = this.duel;
    if (this.cueUntil && now > this.cueUntil) this.cue('');
    const live = this.phase === 'fight' || this.phase === 'verdict';
    for (let i = 0; i < 2; i++) {
      const s = d?.tops[i];
      this.audio.hum(i, s?.spin ?? 0, s ? Math.hypot(s.leanX, s.leanZ) : 0, (s?.x ?? 0) / 5, live && !!s && s.down !== 'burst');
      if (!s || this.phase === 'title' || this.phase === 'select') continue;
      // Bar measures usable spin: empty means the top can no longer right itself.
      const usable = clamp((s.spin - s.spec.critical) / (1 - s.spec.critical), 0, 1);
      this.setStyle(`spin${i}`, 'transform', `scaleX(${(this.phase === 'launch' ? 1 : usable).toFixed(3)})`);
      this.setStyle(`armor${i}`, 'transform', `scaleX(${(s.armor / s.spec.armor).toFixed(3)})`);
      this.setStyle(`gauge${i}`, 'transform', `scaleX(${s.gauge.toFixed(3)})`);
      const state = `${usable < 0.18 && this.phase !== 'launch' ? 'low ' : ''}${s.gauge >= 1 ? 'full ' : ''}`;
      if (this.hudCache[`st${i}`] !== state) {
        this.hudCache[`st${i}`] = state;
        for (const k of [`panel${i}`, `pad${i}`]) { this.el[k].classList.toggle('low', state.includes('low')); this.el[k].classList.toggle('full', state.includes('full')); }
      }
      if (!this.ais[i]) {
        this.setStyle(`pad${i}`, '--cd', (1 - s.dashCd / DASH_COOLDOWN).toFixed(2));
        this.setStyle(`pad${i}`, '--gauge', s.gauge.toFixed(2));
      }
      const on = (k: ItemId, sec: number) => (sec > 0 ? `${this.t.items[k].name} ${Math.ceil(sec)}` : '');
      this.setText(`fxs${i}`, live ? [on('spark', s.sparkT), on('bun', s.bunT), on('charm', s.charmT)].filter(Boolean).join('　') : '');
      const p = this.view.project(i);
      const show = p && (this.phase === 'launch' || (this.phase === 'fight' && !s.falling));
      this.setStyle(`tag${i}`, 'opacity', show ? '1' : '0');
      if (show) this.el[`tag${i}`].style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
      const pad = this.pads[i];
      this.setStyle(`stick${i}`, 'opacity', pad && this.phase === 'fight' ? '1' : '0');
      if (pad && this.phase === 'fight') {
        const dx = pad.x - pad.ox; const dy = pad.y - pad.oy; const l = Math.max(1, Math.hypot(dx, dy) / 46);
        this.el[`stick${i}`].style.transform = `translate(${pad.ox}px, ${pad.oy}px)`;
        (this.el[`stick${i}`].firstElementChild as HTMLElement).style.transform = `translate(${dx / l}px, ${dy / l}px)`;
      }
    }
    const burning = this.phase === 'fight' && !!d && d.fireT > 0;
    if (this.hudCache.burn !== String(burning)) { this.hudCache.burn = String(burning); this.el.hud.classList.toggle('burn', burning); }
    for (let i = 0; i < 2; i++) {
      const it = this.phase === 'fight' ? d?.items[i] : undefined;
      this.setStyle(`itag${i}`, 'opacity', it ? '1' : '0');
      if (!it) continue;
      this.setText(`itag${i}`, this.t.items[it.id].name);
      this.setStyle(`itag${i}`, '--c', `#${ITEM_COLORS[it.id].toString(16).padStart(6, '0')}`);
      const p = this.view.projectItem(it.x, it.z);
      this.el[`itag${i}`].style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
    }
    if (d && live) {
      this.setText('clock', String(Math.max(0, Math.ceil(HARD_LIMIT - d.time))));
      this.el.clock.classList.toggle('hot', d.time > OVERTIME_AT);
    } else if (this.phase === 'launch') this.setText('clock', String(HARD_LIMIT));
    if (this.phase === 'fight' && this.mode === 'solo' && this.seen.fight < 2 && d && !this.cueUntil) {
      const k = d.time > 1.2 && this.tipShown === 0 ? 0 : d.time > 6.5 && this.tipShown === 1 ? 1 : -1;
      if (k >= 0) { this.cue(this.t.tips[k], 3.4); this.tipShown++; if (k === 1) { this.seen.fight++; store.set(SEEN_KEY, this.seen); this.tipShown = 0; } }
    }
    if (DEBUG) { const v = this.view.stats; this.setText('dbg', `${v.fps} fps  q${v.step} ${v.quality}  calls ${v.calls}  tri ${v.triangles}`); }
  }
  private tipShown = 0;

  private cue(text: string, sec = 1.2, cls = ''): void {
    const c = this.el.cue;
    c.textContent = text;
    c.className = text ? `cue on ${cls}` : 'cue';
    this.cueUntil = text ? performance.now() + sec * 1000 : 0;
  }

  // ---------- pause ----------
  private setPaused(on: boolean): void {
    const can = this.phase === 'launch' || this.phase === 'fight' || this.phase === 'verdict';
    if (on === this.paused || (on && !can)) return;
    this.paused = on;
    this.last = performance.now();
    this.audio.suspend(on);
    this.pulls.forEach((p) => { if (p.state === 'pulling') { p.state = 'idle'; p.pull = 0; } });
    this.pads = [null, null];
    this.keys.clear();
    const t = this.t;
    const cur = this.quality;
    this.el.veil.innerHTML = on ? `
      <div class="box" role="dialog" aria-modal="true" aria-label="${t.pause}">
        <h2>${t.pause}</h2>
        <p class="ctl">${this.mode === 'duo' ? t.controlsDuo : t.controlsSolo}</p>
        <div class="opt"><span>${t.quality}</span><div class="seg">${(['auto', 'high', 'low'] as const).map((k) => `<button type="button" data-act="quality" data-v="${k}" aria-pressed="${k === cur}">${t[k]}</button>`).join('')}</div></div>
        <button type="button" class="btn main" data-act="resume">${t.resume}</button>
        <div class="row"><button type="button" class="btn" data-act="restart">${t.restart}</button><button type="button" class="btn" data-act="home">${t.home}</button></div>
      </div>` : '';
    this.el.veil.classList.toggle('on', on);
    if (on) this.el.veil.querySelector<HTMLElement>('[data-act="resume"]')?.focus();
  }
  private quality: Quality | 'auto' = 'auto';

  private how(): void {
    const t = this.t;
    this.el.veil.innerHTML = `
      <div class="box" role="dialog" aria-modal="true" aria-label="${t.howTo}">
        <h2>${t.howTo}</h2>
        <ol>${t.rules.map((r) => `<li>${r}</li>`).join('')}</ol>
        <p class="ctl">${t.controlsSolo}</p><p class="ctl">${t.controlsDuo}</p>
        <button type="button" class="btn main" data-act="closeHow">${t.close}</button>
      </div>`;
    this.el.veil.classList.add('on');
    this.el.veil.querySelector<HTMLElement>('button')?.focus();
  }
  private platesBox(): void {
    const t = this.t;
    this.el.veil.innerHTML = `
      <div class="box" role="dialog" aria-modal="true" aria-label="${t.plates}">
        <h2>${t.plates}</h2>
        ${[0, 1].map((i) => `
          <div class="plate p${i}">
            <label class="pick" title="${t.platePick}"><input type="file" accept="image/*" data-file="${i}" aria-label="${t.plateSlots[i]} ${t.platePick}" />${ICON.face}<span class="face" data-face="${i}"></span></label>
            <label class="name"><span>${t.plateSlots[i]}</span><input type="text" data-name="${i}" maxlength="${NAME_MAX * 2}" placeholder="${t.plateName}" autocomplete="off" spellcheck="false" enterkeyhint="done" /></label>
            <button type="button" class="link" data-act="plateClear" data-v="${i}" aria-label="${t.plateSlots[i]} ${t.plateClear}">${t.plateClear}</button>
          </div>`).join('')}
        <p class="ctl" data-tip>${t.platesTip}</p>
        <button type="button" class="btn main" data-act="closeHow">${t.done}</button>
      </div>`;
    this.el.veil.querySelectorAll<HTMLInputElement>('[data-name]').forEach((e) => { e.value = this.plates[Number(e.dataset.name)].name; });
    this.paintFaces(this.el.veil);
    this.el.veil.classList.add('on');
  }
  private setPlate(i: number, change: { name?: string; img?: string }): void {
    Object.assign(this.own[i], change);
    Object.assign(this.plates[i], change);
    savePlates(this.own);
    this.paintFaces();
  }
  private async takePicture(e: HTMLInputElement): Promise<void> {
    const file = e.files?.[0];
    e.value = '';
    if (!file) return;
    const tip = this.el.veil.querySelector('[data-tip]');
    let img = '';
    try { img = await readPicture(file); } catch { /* not a picture */ }
    if (img) this.setPlate(Number(e.dataset.file), { img });
    if (tip) tip.textContent = img ? this.t.platesTip : this.t.plateBad;
  }
  private closeVeil(): void {
    this.el.veil.classList.remove('on'); this.el.veil.innerHTML = '';
    if (this.phase === 'select') this.select();
  }

  // ---------- input ----------
  private keyDir(i: number): { x: number; y: number } {
    const k = this.keys;
    const wasd = i === 0;
    const arrows = this.mode === 'duo' ? i === 1 : i === 0;
    const on = (a: string, b: string) => ((wasd && k.has(a)) || (arrows && k.has(b)) ? 1 : 0);
    let x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
    let y = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown');
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  private dashKey(code: string): number {
    if (this.mode === 'duo') return code === 'KeyF' || code === 'Space' ? 0 : code === 'KeyK' || code === 'Enter' ? 1 : -1;
    return code === 'Space' || code === 'KeyF' || code === 'KeyK' ? 0 : -1;
  }
  private specialKey(code: string): number {
    if (this.mode === 'duo') return code === 'KeyG' || code === 'KeyE' ? 0 : code === 'KeyL' ? 1 : -1;
    return code === 'KeyE' || code === 'KeyG' || code === 'KeyL' || code === 'Enter' ? 0 : -1;
  }

  private bind(): void {
    addEventListener('resize', () => this.layout());
    document.addEventListener('visibilitychange', () => {
      this.last = performance.now();
      if (this.mode === 'demo') return;
      if (document.hidden) { this.setPaused(true); this.audio.suspend(true); } else if (!this.paused) this.audio.suspend(false);
    });
    addEventListener('blur', () => { this.keys.clear(); });
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      this.audio.unlock();
      const c = e.code;
      const field = e.target instanceof HTMLInputElement;
      if (field && c === 'Enter' && !e.isComposing && (e.target as HTMLInputElement).type === 'text') { this.closeVeil(); e.preventDefault(); return; }
      if (field && c !== 'Escape') return;
      if (c === 'Escape' || c === 'KeyP') {
        if (this.el.veil.querySelector('[data-act="closeHow"]')) this.closeVeil(); else this.setPaused(!this.paused);
        return;
      }
      if (c === 'KeyM' && !e.repeat) { this.act('mute'); return; }
      if (this.paused || this.mode === 'demo' || this.el.veil.classList.contains('on')) return;
      const onButton = (e.target as HTMLElement).closest?.('button, a');
      if (this.phase === 'launch' || this.phase === 'fight') {
        if (c.startsWith('Arrow') || c === 'Space' || c === 'Enter') { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.(); }
        this.keys.add(c);
        if (e.repeat) return;
        const d = this.dashKey(c);
        const s = this.specialKey(c);
        if (d >= 0) { if (this.phase === 'launch') this.pullStart(d); else this.tap[d].dash = true; }
        if (s >= 0 && this.phase === 'fight') this.tap[s].special = true;
      } else if (this.phase === 'select' && (c === 'ArrowLeft' || c === 'ArrowRight' || c === 'KeyA' || c === 'KeyD')) {
        e.preventDefault();
        const n = TOP_IDS.length;
        const step = c === 'ArrowRight' || c === 'KeyD' ? 1 : n - 1;
        this.act('top', TOP_IDS[(TOP_IDS.indexOf(this.picks[this.pickTurn]) + step) % n]);
      } else if ((c === 'Enter' || c === 'Space') && !onButton && !e.repeat) {
        // Guard against a leftover dash press skipping the result screen.
        if (this.phase === 'result' && performance.now() - this.overlayAt < 700) return;
        e.preventDefault();
        if (this.phase === 'title') this.act('solo');
        else if (this.phase === 'select') this.act('go');
        else if (this.phase === 'result') this.act('again');
      }
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      const d = this.dashKey(e.code);
      if (d >= 0) this.pullEnd(d);
    });

    const stage = document.getElementById('stage')!;
    const seat = (e: PointerEvent) => (this.mode !== 'duo' ? 0 : this.portrait ? (e.clientY < innerHeight / 2 ? 1 : 0) : e.clientX < innerWidth / 2 ? 0 : 1);
    stage.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      if (e.pointerType === 'touch' && !document.body.classList.contains('touch')) { document.body.classList.add('touch'); this.inset(); }
      if (this.paused || this.mode === 'demo') return;
      const i = seat(e);
      if (this.ais[i] || this.pads[i] || (this.phase !== 'launch' && this.phase !== 'fight')) return;
      this.pads[i] = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
      try { stage.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      this.pullStart(i);
    });
    stage.addEventListener('pointermove', (e) => { for (const p of this.pads) if (p?.id === e.pointerId) { p.x = e.clientX; p.y = e.clientY; } });
    const up = (e: PointerEvent) => this.pads.forEach((p, i) => { if (p?.id === e.pointerId) { this.pads[i] = null; this.pullEnd(i); } });
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    addEventListener('contextmenu', (e) => { if ((e.target as HTMLElement).closest?.('#stage, .pad')) e.preventDefault(); });

    // Battle buttons act on press, menus on click.
    this.ui.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      const b = (e.target as HTMLElement).closest<HTMLElement>('.act');
      if (!b || this.paused) return;
      e.preventDefault();
      const i = Number(b.dataset.p);
      if (this.phase === 'fight') this.tap[i][b.dataset.act as 'dash' | 'special'] = true;
      else if (this.phase === 'launch' && b.dataset.act === 'dash') {
        this.pullStart(i);
        const end = () => { this.pullEnd(i); b.removeEventListener('pointerup', end); b.removeEventListener('pointercancel', end); };
        b.addEventListener('pointerup', end);
        b.addEventListener('pointercancel', end);
      }
    });
    this.ui.addEventListener('change', (e) => { const f = e.target as HTMLInputElement; if (f.dataset.file) void this.takePicture(f); });
    this.ui.addEventListener('input', (e) => { const f = e.target as HTMLInputElement; if (f.dataset.name) this.setPlate(Number(f.dataset.name), { name: cleanName(f.value) }); });
    this.ui.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (!b || b.classList.contains('act')) return;
      this.audio.unlock();
      this.audio.tick();
      this.act(b.dataset.act!, b.dataset.v);
    });
  }

  private act(name: string, v?: string): void {
    switch (name) {
      case 'solo': case 'duo':
        this.mode = name;
        this.pickTurn = 0;
        this.select();
        break;
      case 'how': this.how(); break;
      case 'plates': this.platesBox(); break;
      case 'plateClear': this.setPlate(Number(v), { name: '', img: '' }); this.el.veil.querySelector<HTMLInputElement>(`[data-name="${v}"]`)!.value = ''; break;
      case 'items': this.withItems = !this.withItems; store.set(ITEMS_KEY, { on: this.withItems }); this.select(); break;
      case 'closeHow': this.closeVeil(); break;
      case 'top': this.picks[this.pickTurn] = v as TopId; this.audio.tick(); this.select(); break;
      case 'diff': if (this.diff !== v) this.streak = 0; this.diff = v as Difficulty; this.select(); break;
      case 'arena': this.arenaChoice = v as ArenaChoice; this.select(); break;
      case 'go':
        if (this.mode === 'duo' && this.pickTurn === 0) { this.pickTurn = 1; this.select(); return; }
        if (this.mode === 'solo') this.picks[1] = this.rng.pick(TOP_IDS.filter((x) => x !== this.picks[0]));
        this.startMatch();
        break;
      case 'again': this.again(); break;
      case 'change': this.pickTurn = 0; this.select(); break;
      case 'resume': this.setPaused(false); break;
      case 'restart': this.setPaused(false); this.startMatch(false); break;
      case 'home': this.setPaused(false); for (const i of [0, 1]) this.view.aim(i, false, 0, 0, 0, 0); this.el.banner.classList.remove('on'); this.cue(''); this.title(); break;
      case 'pause': this.setPaused(!this.paused); break;
      case 'mute': this.audio.setMuted(!this.audio.muted); this.renderMute(); break;
      case 'quality':
        this.quality = v as Quality | 'auto';
        this.view.setQuality(this.quality);
        this.el.veil.querySelectorAll('[data-act="quality"]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.v === v)));
        break;
      case 'lang': {
        // Only offered on the title and selection screens, where nothing is in progress.
        this.locale = LOCALES[(LOCALES.indexOf(this.locale) + 1) % LOCALES.length];
        saveLocale(this.locale);
        this.t = COPY[this.locale];
        this.build();
        if (this.phase === 'select') this.select(); else this.title();
        break;
      }
    }
  }
}

const IDLE: TopInput = blank();
function blank(): TopInput { return { x: 0, z: 0, dash: false, special: false }; }
function newPull(): Pull { return { state: 'idle', t: 0, pull: 0, aim: 0, tick: -1 }; }
function esc(s: string): string { return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`); }
function clamp(v: number, a: number, b: number): number { return Math.max(a, Math.min(b, v)); }
document.documentElement.style.setProperty('--sweet', `${PERFECT_PULL * 100}%`);

try {
  new App();
} catch (err) {
  console.error(err);
  const m = document.createElement('p');
  m.className = 'fatal';
  m.textContent = '這台裝置無法啟動 3D 畫面（WebGL2）。 / 3D graphics (WebGL2) are not available on this device.';
  document.body.append(m);
}
