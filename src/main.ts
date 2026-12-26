import './style.css';
import {
  EngineEvent,
  EngineSnapshot,
  HideSightEngine,
  generateSeed,
} from './engine';
import {
  LOCALES,
  Locale,
  detectInitialLocale,
  formatSkinScore,
  getSkinTitle,
} from './i18n/locales';
import { QualityTier, RealisticCatStudio, SceneMetrics } from './scene/RealisticCatStudio';
import {
  CAT_COUNTRY_BENCHMARKS,
  CAT_ENGINE_CONFIG,
  CAT_FAIL_ENDINGS,
  CAT_ITEM_MAP,
  CAT_ITEMS,
} from './skins/cat/tuning';
import { GameSkinDefinition, SkinItemVisual } from './skins/types';
import { trackEvent } from './ui/analytics';
import { GameSoundEngine } from './ui/audio';
import { RankingResponse, submitRoundAndRank } from './ui/ranking';
import { ShareCardInput, downloadShareCard } from './ui/shareCard';

const LOCALE_ORDER: Locale[] = ['zh-TW', 'en', 'ja'];
const LOCALE_LABELS: Record<Locale, string> = {
  'zh-TW': '繁中',
  en: 'EN',
  ja: '日本語',
};

const REALISTIC_CAT_SKIN: GameSkinDefinition = {
  id: 'cat',
  engineConfig: CAT_ENGINE_CONFIG,
  items: CAT_ITEMS,
  itemMap: CAT_ITEM_MAP,
  countryBenchmarks: CAT_COUNTRY_BENCHMARKS,
  medianScore: 25_000,
  totalEndingsCount: CAT_FAIL_ENDINGS.length + 1,
  createScene() {
    throw new Error('Handled directly by RealisticCatStudio');
  },
};

function formatClock(ms: number): string {
  const totalSec = Math.ceil(Math.max(0, ms) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

class RealisticPawtyApp {
  private locale: Locale = detectInitialLocale();
  private engine = new HideSightEngine(CAT_ENGINE_CONFIG);
  private sound = new GameSoundEngine();
  private studio: RealisticCatStudio;

  private assetsReady = false;
  private paused = false;
  private pointerHeld = false;
  private keyHeld = false;
  private endedAtMs = 0;
  private fakeoutBannerUntil = 0;
  private slowMoUntil = 0;
  private lastFrameTs = performance.now();

  private lastRenderedScore = -1;
  private lastRenderedClock = '';
  private lastRenderedItemId = '';
  private lastRenderedNextId = '';
  private lastRanking: RankingResponse | null = null;
  private lastEndingSnapshotUrl: string | null = null;
  private lastShareCardInput: ShareCardInput | null = null;
  private toastTimer: number | null = null;

  // DOM
  private stageEl: HTMLElement;
  private uiLayer: HTMLElement;
  private loadingVeil!: HTMLElement;
  private vignetteEl!: HTMLElement;
  private fxLayer!: HTMLElement;
  private timerPillEl!: HTMLElement;
  private timerTextEl!: HTMLElement;
  private scorePillEl!: HTMLElement;
  private btnMuteEl!: HTMLButtonElement;
  private btnLangEl!: HTMLButtonElement;
  private tellChipEl!: HTMLElement;
  private hintPillEl!: HTMLElement;
  private playItemBarEl!: HTMLElement;
  private playItemNameEl!: HTMLElement;
  private playItemPriceEl!: HTMLElement;
  private progressFillEl!: HTMLElement;
  private nextItemTextEl!: HTMLElement;
  private resultOverlayEl!: HTMLElement;
  private resultModalEl!: HTMLElement;
  private debugPanelEl!: HTMLElement;
  private debugStatsEl!: HTMLElement;
  private toastEl!: HTMLElement;

  constructor() {
    const stage = document.getElementById('stage-container');
    const ui = document.getElementById('ui-layer');
    if (!stage || !ui) throw new Error('Missing #stage-container or #ui-layer');
    this.stageEl = stage;
    this.uiLayer = ui;

    const params = new URLSearchParams(window.location.search);
    const showDebug = params.get('debug') === '1';
    const qualityParam = params.get('quality') as QualityTier | null;

    this.mountUI(showDebug);

    this.studio = new RealisticCatStudio(this.stageEl, {
      quality: qualityParam ?? undefined,
      onCrashImpact: (spec) => this.sound.playImpact(spec.soundKind),
      onMetrics: (m) => this.renderMetrics(m),
    });

    this.bindInputs();
    this.renderLocalizedChrome();
    this.syncHud(this.engine.getSnapshot());

    this.studio
      .loadAssets()
      .then(() => {
        this.assetsReady = true;
        this.loadingVeil.classList.add('done');
        requestAnimationFrame((t) => this.loop(t));
      })
      .catch((err) => {
        console.error('Failed to initialize RealisticCatStudio:', err);
        this.loadingVeil.innerHTML = `<div style="color:#fca5a5">資源載入失敗：${String(err)}</div>`;
      });
  }

  private mountUI(showDebug: boolean): void {
    this.uiLayer.innerHTML = `
      <div class="loading-veil" id="loading-veil">
        <div class="spinner"></div>
        <div>載入寫實 3D 場景與物理引擎中…</div>
      </div>

      <div class="tension-vignette" id="tension-vignette"></div>
      <div class="fx-layer" id="fx-layer"></div>

      <header class="hud-top">
        <div class="hud-pill" id="hud-timer" aria-label="Countdown Timer">
          <svg class="clock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5"></circle>
            <polyline points="12 7 12 12 15.5 14"></polyline>
          </svg>
          <span class="warn-icon" aria-hidden="true">⚠️</span>
          <span id="hud-timer-text">01:00</span>
        </div>

        <div class="hud-right-col">
          <div class="hud-pill" id="hud-score" aria-label="Total Damage">NT$0</div>
          <div class="micro-controls">
            <button type="button" class="micro-btn" id="btn-mute" aria-label="Toggle Sound">🔊</button>
            <button type="button" class="micro-btn" id="btn-lang" aria-label="Switch Language">繁中</button>
          </div>
        </div>
      </header>

      <div class="tell-chip" id="hud-tell-chip" role="status" aria-live="polite"></div>

      <aside class="debug-panel ${showDebug ? 'visible' : ''}" id="debug-panel">
        <div id="debug-stats">Loading metrics...</div>
        <div class="debug-tier-row">
          <button type="button" class="tier-btn" data-tier="high">High</button>
          <button type="button" class="tier-btn" data-tier="medium">Med</button>
          <button type="button" class="tier-btn" data-tier="low">Low</button>
        </div>
      </aside>

      <footer class="hud-bottom">
        <div class="play-item-bar hidden" id="play-item-bar">
          <div class="play-item-top">
            <span id="play-item-name">☕ 馬克杯</span>
            <span class="play-item-price" id="play-item-price">NT$300</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="play-progress-fill"></div>
          </div>
          <div class="next-item-text" id="play-next-item"></div>
        </div>

        <div class="hint-pill" id="hud-hint">按住＝推　放開＝裝乖</div>
      </footer>

      <section class="result-backdrop hidden" id="result-overlay" aria-label="Result Card">
        <div class="result-card" id="result-modal"></div>
      </section>

      <div class="toast" id="toast" role="status"></div>
    `;

    this.loadingVeil = document.getElementById('loading-veil')!;
    this.vignetteEl = document.getElementById('tension-vignette')!;
    this.fxLayer = document.getElementById('fx-layer')!;
    this.timerPillEl = document.getElementById('hud-timer')!;
    this.timerTextEl = document.getElementById('hud-timer-text')!;
    this.scorePillEl = document.getElementById('hud-score')!;
    this.btnMuteEl = document.getElementById('btn-mute') as HTMLButtonElement;
    this.btnLangEl = document.getElementById('btn-lang') as HTMLButtonElement;
    this.tellChipEl = document.getElementById('hud-tell-chip')!;
    this.hintPillEl = document.getElementById('hud-hint')!;
    this.playItemBarEl = document.getElementById('play-item-bar')!;
    this.playItemNameEl = document.getElementById('play-item-name')!;
    this.playItemPriceEl = document.getElementById('play-item-price')!;
    this.progressFillEl = document.getElementById('play-progress-fill')!;
    this.nextItemTextEl = document.getElementById('play-next-item')!;
    this.resultOverlayEl = document.getElementById('result-overlay')!;
    this.resultModalEl = document.getElementById('result-modal')!;
    this.debugPanelEl = document.getElementById('debug-panel')!;
    this.debugStatsEl = document.getElementById('debug-stats')!;
    this.toastEl = document.getElementById('toast')!;

    this.btnMuteEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const muted = this.sound.toggleMute();
      this.btnMuteEl.textContent = muted ? '🔇' : '🔊';
    });

    this.btnLangEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = LOCALE_ORDER.indexOf(this.locale);
      this.locale = LOCALE_ORDER[(idx + 1) % LOCALE_ORDER.length];
      window.localStorage.setItem('pawty_locale', this.locale);
      trackEvent('locale_change', { locale: this.locale });
      this.renderLocalizedChrome();
      this.lastRenderedScore = -1;
      this.lastRenderedItemId = '';
      this.lastRenderedNextId = '';
      const snap = this.engine.getSnapshot();
      this.syncHud(snap);
      if (snap.status === 'ended' && this.lastRanking) {
        this.renderResultModal(snap, this.lastRanking);
      }
    });

    document.querySelectorAll<HTMLButtonElement>('.tier-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.studio.setQualityTier(btn.dataset.tier as QualityTier);
      });
    });
  }

  private renderMetrics(m: SceneMetrics): void {
    this.debugStatsEl.innerHTML = [
      `FPS: <b>${m.fps}</b> (${m.frameTimeMs} ms)`,
      `Draw Calls: <b>${m.drawCalls}</b>`,
      `Triangles: <b>${m.triangles.toLocaleString()}</b>`,
      `Geom / Tex: ${m.geometries} / ${m.textures}`,
      `DPR: ${m.pixelRatio} | Tier: ${m.qualityTier}`,
      `JS Heap: ${m.jsHeapMB !== null ? `${m.jsHeapMB} MB` : 'N/A'}`,
    ].join('<br/>');
    document.querySelectorAll<HTMLButtonElement>('.tier-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tier === m.qualityTier);
    });
  }

  private renderLocalizedChrome(): void {
    const t = LOCALES[this.locale].cat;
    document.title = `${t.title} — ${t.seriesTag}`;
    this.btnLangEl.textContent = LOCALE_LABELS[this.locale];
    this.hintPillEl.textContent = t.quickHook;
  }

  private startNewRound(startActingImmediately = false): void {
    this.sound.unlock();
    this.fakeoutBannerUntil = 0;
    this.slowMoUntil = 0;
    this.lastRanking = null;
    this.lastEndingSnapshotUrl = null;
    this.lastShareCardInput = null;
    this.lastRenderedScore = -1;
    this.lastRenderedItemId = '';
    this.lastRenderedNextId = '';

    this.studio.resetRoundFX();
    const initEvents = this.engine.start(generateSeed());
    this.handleEvents(initEvents);

    this.hintPillEl.classList.add('hidden');
    this.resultOverlayEl.classList.add('hidden');
    this.playItemBarEl.classList.remove('hidden');

    if (startActingImmediately) {
      this.engine.setActing(true);
    }

    trackEvent('round_start', { locale: this.locale, skin: 'cat' });
    this.syncHud(this.engine.getSnapshot());
  }

  private bindInputs(): void {
    const syncActing = () => {
      const next = this.pointerHeld || this.keyHeld;
      const snap = this.engine.getSnapshot();
      if (snap.status === 'idle' && next && this.assetsReady) {
        // First hold immediately starts the round & hides the 1-line prompt (Section 2 & spec §1!)
        this.startNewRound(true);
        return;
      }
      if (snap.status !== 'playing') return;
      const prev = snap.acting;
      this.engine.setActing(next);
      if (prev && !next) {
        this.sound.playInnocent();
      }
    };

    const releaseAll = () => {
      this.pointerHeld = false;
      this.keyHeld = false;
      syncActing();
    };

    this.stageEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (!this.assetsReady) return;
      if (this.engine.getSnapshot().status === 'ended') return;
      e.preventDefault();
      this.sound.unlock();
      this.pointerHeld = true;
      syncActing();
    });

    window.addEventListener('pointerup', () => {
      if (!this.pointerHeld) return;
      this.pointerHeld = false;
      syncActing();
    });

    window.addEventListener('pointercancel', releaseAll);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', () => {
      this.paused = document.hidden;
      if (document.hidden) releaseAll();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyD') {
        this.debugPanelEl.classList.toggle('visible');
        return;
      }
      const isAction = e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';
      if (!isAction || !this.assetsReady) return;
      e.preventDefault();
      if (e.repeat) return;

      const snap = this.engine.getSnapshot();
      if (snap.status === 'ended') {
        // 1.0s post-end input lock (spec §2)
        if (performance.now() - this.endedAtMs > 1_000) {
          this.startNewRound(false);
        }
        return;
      }

      this.sound.unlock();
      this.keyHeld = true;
      syncActing();
    });

    window.addEventListener('keyup', (e) => {
      const isAction = e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';
      if (!isAction || !this.keyHeld) return;
      this.keyHeld = false;
      syncActing();
    });
  }

  private loop(now: number): void {
    requestAnimationFrame((t) => this.loop(t));
    if (this.paused) {
      this.lastFrameTs = now;
      return;
    }

    const rawDeltaMs = Math.min(60, Math.max(1, now - this.lastFrameTs));
    this.lastFrameTs = now;

    // 0.3s dramatic slow-motion pulse on Close Call ("千鈞一髮")
    const visualDeltaMs = now < this.slowMoUntil ? rawDeltaMs * 0.42 : rawDeltaMs;

    const events = this.engine.update(rawDeltaMs);
    if (events.length > 0) this.handleEvents(events);

    const snap = this.engine.getSnapshot();
    if (snap.status === 'playing' && snap.acting && snap.spawnCooldownMs === 0) {
      this.sound.playActionTick(snap.itemProgress, false);
    }

    this.studio.render(visualDeltaMs / 1000, snap);
    this.syncHud(snap);
  }

  private handleEvents(events: EngineEvent[]): void {
    const t = LOCALES[this.locale].cat;
    const snap = this.engine.getSnapshot();

    for (const ev of events) {
      if (ev.type === 'watcher_state_change') {
        if (ev.to === 'tell') {
          this.sound.playTell(ev.tellVariant, snap.phase, ev.isDoubleCheck);
        } else if (
          (ev.from === 'tell' && ev.to === 'work' && ev.turnOutcome === 'fakeout') ||
          (ev.from === 'turning' && ev.to === 'return' && ev.turnOutcome === 'fake_turn')
        ) {
          this.sound.playFakeout();
          this.fakeoutBannerUntil = performance.now() + 750;
        } else if (ev.to === 'look') {
          this.sound.playLook();
        }
      } else if (ev.type === 'item_completed') {
        this.studio.launchCompletedItem(ev.item.id);
        const isBig = ev.item.tier === 'jackpot' || ev.item.tier === 'rare';
        this.spawnFloatPop(
          `+${formatSkinScore(ev.value, 'cat', this.locale)}`,
          isBig ? 'kind-jackpot' : 'kind-score',
          76,
          50
        );
        this.scorePillEl.classList.remove('pop');
        void this.scorePillEl.offsetWidth;
        this.scorePillEl.classList.add('pop');
        setTimeout(() => this.scorePillEl.classList.remove('pop'), 150);
      } else if (ev.type === 'close_call') {
        this.sound.playCloseCall();
        this.slowMoUntil = performance.now() + 300;
        this.spawnFloatPop(t.closeCall, 'kind-close', 44, 42);
      } else if (ev.type === 'game_ended') {
        this.endedAtMs = performance.now();
        this.pointerHeld = false;
        this.keyHeld = false;
        if (ev.reason === 'caught') {
          this.sound.playCaught();
          this.studio.triggerCaughtFX();
        } else {
          this.sound.playVictory();
        }
        void this.showResultFlow(this.engine.getSnapshot());
      }
    }
  }

  private syncHud(snap: EngineSnapshot): void {
    const t = LOCALES[this.locale].cat;

    const clockStr = formatClock(snap.remainingMs);
    if (clockStr !== this.lastRenderedClock) {
      this.lastRenderedClock = clockStr;
      this.timerTextEl.textContent = clockStr;
    }

    if (snap.score !== this.lastRenderedScore) {
      this.lastRenderedScore = snap.score;
      this.scorePillEl.textContent = formatSkinScore(snap.score, 'cat', this.locale);
    }

    const isWarn =
      snap.status === 'playing' &&
      (snap.watcherState === 'tell' || snap.watcherState === 'turning');
    const isLook = snap.status === 'playing' && snap.watcherState === 'look';

    this.timerPillEl.classList.toggle('is-warn', isWarn);
    this.timerPillEl.classList.toggle('is-look', isLook);

    this.vignetteEl.className = isLook
      ? 'tension-vignette is-look'
      : isWarn
        ? 'tension-vignette is-warn'
        : 'tension-vignette';

    if (isWarn) {
      this.tellChipEl.textContent = t.tellLabels[snap.tellVariant] ?? t.warnDefault;
      this.tellChipEl.className = 'tell-chip visible state-warn';
    } else if (isLook) {
      this.tellChipEl.textContent = t.lookText;
      this.tellChipEl.className = 'tell-chip visible state-look';
    } else if (snap.status === 'playing' && performance.now() < this.fakeoutBannerUntil) {
      this.tellChipEl.textContent = t.fakeoutText;
      this.tellChipEl.className = 'tell-chip visible state-fake';
    } else {
      this.tellChipEl.className = 'tell-chip';
    }

    const spec = CAT_ITEM_MAP.get(snap.currentItem.id);
    if (spec && this.lastRenderedItemId !== spec.id) {
      this.lastRenderedItemId = spec.id;
      this.playItemNameEl.textContent = `${spec.emoji} ${t.items[spec.id] ?? spec.id}`;
      this.playItemPriceEl.textContent = formatSkinScore(spec.value, 'cat', this.locale);
      this.playItemBarEl.className = `play-item-bar ${snap.status === 'playing' ? '' : 'hidden'} tier-${spec.tier}`;
    }

    const nextSpec = CAT_ITEM_MAP.get(snap.nextItem.id);
    if (nextSpec && this.lastRenderedNextId !== nextSpec.id) {
      this.lastRenderedNextId = nextSpec.id;
      const colon = this.locale === 'en' ? ': ' : '：';
      this.nextItemTextEl.textContent = `${t.nextLabel}${colon}${nextSpec.emoji} ${t.items[nextSpec.id] ?? nextSpec.id} (${formatSkinScore(nextSpec.value, 'cat', this.locale)})`;
    }

    this.progressFillEl.style.width = `${Math.round(snap.itemProgress * 100)}%`;
    (window as unknown as { __PAWTY_STATE__?: EngineSnapshot }).__PAWTY_STATE__ = snap;
  }

  private spawnFloatPop(text: string, kind: string, leftPct: number, topPct: number): void {
    const el = document.createElement('div');
    el.className = `float-pop ${kind}`;
    el.textContent = text;
    el.style.left = `${leftPct + (Math.random() - 0.5) * 6}%`;
    el.style.top = `${topPct + (Math.random() - 0.5) * 4}%`;
    this.fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 1020);
  }

  private async showResultFlow(snap: EngineSnapshot): Promise<void> {
    this.playItemBarEl.classList.add('hidden');
    const escaped = snap.endReason === 'timeout';
    const endingKey = escaped ? 'perfect_escape' : snap.failEndingId;

    // Wait until the 0.4s eye-contact freeze + full owner scoop-up-cat lift finishes!
    const minBeatMs = escaped ? 550 : 1_300;
    const waitBeat = new Promise<void>((resolve) => {
      const startWall = performance.now();
      const check = () => {
        const wallElapsed = performance.now() - startWall;
        const animDone = escaped || this.studio.getCaughtElapsedSec() >= 1.15;
        if ((wallElapsed >= minBeatMs && animDone) || wallElapsed >= 12_000) {
          resolve();
          return;
        }
        window.setTimeout(check, 80);
      };
      check();
    });

    const [ranking] = await Promise.all([
      submitRoundAndRank({
        skin: REALISTIC_CAT_SKIN,
        seed: snap.seed,
        inputs: this.engine.getInputLog(),
        endingKey,
      }),
      waitBeat,
    ]);

    // Capture a real live WebGL2 snapshot of the ending pose right before opening the modal!
    this.lastEndingSnapshotUrl = this.studio.captureEndingSnapshot();
    this.lastRanking = ranking;
    this.renderResultModal(snap, ranking);
    this.resultOverlayEl.classList.remove('hidden');

    // Default focus on largest CTA ("再來一次" per Section 9!)
    const playBtn = document.getElementById('btn-play-again');
    playBtn?.focus();

    trackEvent('round_end', {
      skin: 'cat',
      score: ranking.verifiedScore,
      items: snap.itemsCompleted,
      escaped,
      percentile: ranking.percentile,
    });
  }

  private renderResultModal(snap: EngineSnapshot, ranking: RankingResponse): void {
    const t = LOCALES[this.locale].cat;
    const escaped = snap.endReason === 'timeout';
    const failCopy = !escaped && snap.failEndingId ? t.endings[snap.failEndingId] : undefined;

    const endingEmoji = escaped ? '😼' : (failCopy?.emoji ?? '🙀');
    const endingTitle = escaped ? t.escapeTitle : (failCopy?.title ?? t.caughtHeader);
    const endingDesc = escaped ? t.escapeDesc : (failCopy?.desc ?? '');
    const endingKicker = escaped ? t.escapeBadge : (failCopy?.badge ?? t.caughtHeader);
    const titleRank = getSkinTitle(ranking.verifiedScore, 'cat', this.locale);

    const counts = new Map<string, number>();
    for (const id of snap.completedItemIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    const grouped = [...counts.entries()]
      .map(([id, count]) => ({ spec: CAT_ITEM_MAP.get(id), count }))
      .filter((r): r is { spec: SkinItemVisual; count: number } => Boolean(r.spec))
      .sort((a, b) => b.spec.value - a.spec.value);

    const receiptHtml =
      grouped.length === 0
        ? `<span class="receipt-chip">${t.noItemsText}</span>`
        : grouped
            .map(
              (r) =>
                `<span class="receipt-chip">${r.spec.emoji} ${t.items[r.spec.id] ?? r.spec.id} ×${r.count}</span>`
            )
            .join('');

    const colon = this.locale === 'en' ? ': ' : '：';
    const countryHtml = ranking.countryBenchmarks
      .map(
        (c) =>
          `<span class="country-chip">${c.flag} ${c.names[this.locale]} ${formatSkinScore(c.avgScore, 'cat', this.locale)}</span>`
      )
      .join('');

    this.lastShareCardInput = {
      skinId: 'cat',
      locale: this.locale,
      score: ranking.verifiedScore,
      itemsCompleted: snap.itemsCompleted,
      completedItemIds: snap.completedItemIds,
      itemMap: CAT_ITEM_MAP,
      closeCalls: snap.closeCalls,
      percentile: ranking.percentile,
      escaped,
      endingEmoji,
      endingTitle,
      endingSnapshotUrl: this.lastEndingSnapshotUrl,
    };

    const thumbHtml = this.lastEndingSnapshotUrl
      ? `<img class="ending-thumb" src="${this.lastEndingSnapshotUrl}" alt="${endingTitle}" />`
      : `<div class="ending-thumb" style="display:flex;align-items:center;justify-content:center;font-size:36px">${endingEmoji}</div>`;

    this.resultModalEl.innerHTML = `
      <div class="result-top-row">
        ${thumbHtml}
        <div class="ending-info">
          <div class="ending-badges">
            <span class="ending-kicker ${escaped ? 'is-escaped' : ''}">${endingKicker}</span>
            <span class="ending-progress">
              ${t.endingProgress(ranking.collectedEndings.length, REALISTIC_CAT_SKIN.totalEndingsCount)}
              ${ranking.isNewEnding ? `<span class="new-tag">${t.newEndingTag}</span>` : ''}
            </span>
          </div>
          <h2 class="ending-title">${endingTitle}</h2>
          <p class="ending-desc">${endingDesc}</p>
        </div>
      </div>

      <div class="result-hero">
        <div class="hero-label">
          ${t.totalScoreLabel}${snap.perfectEscapeBonusApplied ? ` · ${t.perfectBonusTag}` : ''}${ranking.isNewBest ? ' ✨ NEW BEST!' : ''}
        </div>
        <div class="hero-amount" id="result-damage-value">${formatSkinScore(ranking.verifiedScore, 'cat', this.locale)}</div>
        <div class="title-pill">🏷️ ${titleRank}</div>
        <div class="hero-sub">💥 ${t.itemsCountLabel(snap.itemsCompleted)} · ⚡ ${t.closeCallsLabel(snap.closeCalls)}</div>
        <div class="percentile-pill">${t.percentileText(ranking.percentile)}</div>
        <div class="country-row"><span>${t.countryAvgLabel}${colon}</span>${countryHtml}</div>
      </div>

      <div class="receipt-box">
        <div class="receipt-title">🧾 ${t.receiptTitle}</div>
        <div class="receipt-list">${receiptHtml}</div>
      </div>

      <div class="result-actions">
        <button type="button" class="primary-btn" id="btn-play-again">${t.playAgain}</button>
        <div class="secondary-row">
          <button type="button" class="secondary-btn" id="btn-save-card">📸 ${t.saveCard}</button>
          <button type="button" class="secondary-btn" id="btn-copy-share">🔗 ${t.copyShare}</button>
        </div>
      </div>
    `;

    document.getElementById('btn-play-again')!.addEventListener('click', (e) => {
      e.stopPropagation();
      this.startNewRound(false);
    });

    document.getElementById('btn-save-card')!.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!this.lastShareCardInput) return;
      const ok = await downloadShareCard(this.lastShareCardInput);
      if (ok) {
        trackEvent('share_card_download', { score: ranking.verifiedScore });
        this.showToast(t.cardSavedToast);
      }
    });

    document.getElementById('btn-copy-share')!.addEventListener('click', async (e) => {
      e.stopPropagation();
      const shareText = t.shareTemplate(
        formatSkinScore(ranking.verifiedScore, 'cat', this.locale),
        snap.itemsCompleted,
        ranking.percentile,
        escaped
      );
      const url = typeof window !== 'undefined' ? window.location.href : '';
      try {
        if (navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
          await navigator.share({ title: t.title, text: shareText, url });
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(`${shareText}\n${url}`);
        }
        trackEvent('share_copy', { score: ranking.verifiedScore });
        this.showToast(t.copiedToast);
      } catch {
        this.showToast(t.copiedToast);
      }
    });
  }

  private showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('visible');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
    }, 2400);
  }
}

new RealisticPawtyApp();
