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
  PETTING_PUNISHMENT_LABELS,
  ROOM_THEME_LABELS,
  detectInitialLocale,
  formatSkinScore,
  getSkinTitle,
} from './i18n/locales';
import {
  RoomStyle,
  TimeOfDay,
  loadSavedRoomTheme,
  saveRoomTheme,
} from './skins/cat/roomThemes';
import { resolveSkinFromQuery } from './skins/registry';
import {
  GameSceneAdapter,
  GameSkinDefinition,
  PettingStyle,
  QualityTier,
  SceneMetrics,
  SkinItemVisual,
} from './skins/types';
import { trackEvent } from './ui/analytics';
import { GameSoundEngine } from './ui/audio';
import {
  RankingResponse,
  displayPercentile,
  getPersonalBest,
  submitRoundAndRank,
} from './ui/ranking';
import { copyShareText } from './ui/shareCopy';
import { ShareCardInput, downloadShareCard } from './ui/shareCard';

const LOCALE_ORDER: Locale[] = ['zh-TW', 'en', 'ja'];
const LOCALE_LABELS: Record<Locale, string> = {
  'zh-TW': '繁中',
  en: 'EN',
  ja: '日本語',
};

const TIME_ORDER: TimeOfDay[] = ['day', 'sunset', 'night'];
const QUALITY_ORDER: QualityTier[] = ['high', 'medium', 'low'];
/** Shown when clipboard/share is unavailable or denied (not part of the skin copy). */
const COPY_FAILED_TOAST: Record<Locale, string> = {
  'zh-TW': '無法自動複製，請在下方手動選取複製',
  en: 'Could not copy automatically. Select and copy the text below.',
  ja: '自動コピーできませんでした。下の文章を選んでコピーしてください',
};
const MANUAL_COPY_HINT: Record<Locale, string> = {
  'zh-TW': '手動複製：',
  en: 'Copy by hand:',
  ja: '手動でコピー：',
};
const QUALITY_SHORT: Record<QualityTier, string> = {
  high: 'HD',
  medium: 'MD',
  low: 'LD',
};
const QUALITY_TOOLTIP: Record<Locale, Record<QualityTier, string>> = {
  'zh-TW': {
    high: '高畫質 (HD) · 含光暈與細緻陰影',
    medium: '均衡畫質 (MD) · 內顯推薦流暢',
    low: '極速省電 (LD) · 老電腦／低階顯卡超順',
  },
  en: {
    high: 'High Quality (HD) · Bloom & Shadows',
    medium: 'Balanced (MD) · Smooth on Integrated GPU',
    low: 'Fast Mode (LD) · Best for Low-End GPUs',
  },
  ja: {
    high: '高画質 (HD) · ブルーム＆影あり',
    medium: '標準画質 (MD) · 内蔵GPU向け',
    low: '軽量モード (LD) · 低スペックPC快適',
  },
};
const QUALITY_AUTO_TOAST: Record<Locale, Record<QualityTier, string>> = {
  'zh-TW': {
    high: '已切換至高畫質 (HD)',
    medium: '已自動切換「均衡流暢 (MD)」以保持順暢',
    low: '已自動切換「極速省電 (LD)」以消除卡頓',
  },
  en: {
    high: 'Switched to High Quality (HD)',
    medium: 'Auto-tuned to Balanced (MD) for smoother FPS',
    low: 'Auto-tuned to Fast Mode (LD) for smooth gameplay',
  },
  ja: {
    high: '高画質 (HD) に切り替えました',
    medium: '快適動作のため標準画質 (MD) に自動調整しました',
    low: 'カクつき防止のため軽量モード (LD) に自動調整しました',
  },
};

const ENDING_SVG_ICONS: Record<string, string> = {
  perfect_escape: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
  caught_red_pawed: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/></svg>`,
  viral_star: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/><polygon points="10 8 15 11 10 14 10 8" fill="currentColor" stroke="none"/></svg>`,
  empty_desk: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`,
  balcony_timeout: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/><path d="M3 12h18"/><circle cx="8" cy="7.5" r="1.2" fill="currentColor" stroke="none"/></svg>`,
  revenge_can: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.66 3.13 3 7 3s7-1.34 7-3V6"/><path d="M5 12c0 1.66 3.13 3 7 3s7-1.34 7-3"/></svg>`,
  secret_cat: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5Z"/><path d="M8 14v.5"/><path d="M16 14v.5"/><path d="M11.25 16.25h1.5L12 17l-.75-.75Z"/></svg>`,
  teacher_eats: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/><path d="M8 15c1.2 1.2 2.5 1.8 4 1.8s2.8-.6 4-1.8"/></svg>`,
  called_on: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>`,
};

const SVG_ICONS = {
  portal: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
  studio: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M9 21v-6h6v6"/></svg>`,
  girls: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c1.8 2.4 2.5 4.2 1.2 6.2 2.4-.9 4.5-.2 6.3 1.3-2.1 1.6-3.9 2.3-6 1.5 1.1 2.2.8 4.4-.5 6.5-1.9-1.9-2.8-3.7-2.2-5.9-2.1 1.1-4.3.9-6.3-.3 1.7-2 3.5-3 5.7-2.5-1.1-2-.9-4.3.3-6.4.6-.2 1-.3 1.5-.4z"/><circle cx="12" cy="11.5" r="1.5" fill="currentColor"/></svg>`,
  day: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
  sunset: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10V3"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h20"/><path d="M6 22h12"/><path d="m19.07 10.93-1.41 1.41"/><path d="M16 18a4 4 0 0 0-8 0"/></svg>`,
  night: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
};

class DontLookBackApp {
  private skin: GameSkinDefinition;
  private locale: Locale = detectInitialLocale();
  private roomTheme = loadSavedRoomTheme();
  private engine: HideSightEngine;
  private sound = new GameSoundEngine();
  private scene: GameSceneAdapter;

  private pointerHeld = false;
  private keyHeld = false;
  private endedAtMs = 0;
  private fakeoutBannerUntil = 0;
  private slowMoUntil = 0;
  private pettingShowActive = false;
  private pettingEndElapsedSec = 2.95;
  private pettingMaxElapsedSec = 4.8;
  private pettingNextAutoPopSec = 0.85;
  private pettingPopToggle = false;
  private resolvePettingWait: (() => void) | null = null;
  private lastPettingSummary: { style: PettingStyle; struggleCount: number } | null = null;
  private lastSceneSnapshotUrl: string | null = null;
  private snapshotCapturedThisRound = false;
  private lastRanking: RankingResponse | null = null;
  private lastShareCardInput: ShareCardInput | null = null;
  private lastRenderedItemId = '';
  private lastRenderedNextId = '';
  private lastRenderedScore = -1;
  private lastFrameTime = performance.now();
  private toastTimer: number | null = null;

  // DOM refs
  private stageEl: HTMLElement;
  private uiLayer: HTMLElement;
  private topBarEl!: HTMLElement;
  private vignetteEl!: HTMLElement;
  private fxLayer!: HTMLElement;
  private hudScoreEl!: HTMLElement;
  private damagePillEl!: HTMLElement;
  private hudItemsEl!: HTMLElement;
  private hudTimerEl!: HTMLElement;
  private hudPhaseEl!: HTMLElement;
  private watcherBannerEl!: HTMLElement;
  private bottomHudEl!: HTMLElement;
  private triggerBarWrapEl!: HTMLElement;
  private triggerBarLabelEl!: HTMLElement;
  private triggerBarFillEl!: HTMLElement;
  private itemCardEl!: HTMLElement;
  private itemEmojiEl!: HTMLElement;
  private itemNameEl!: HTMLElement;
  private itemTierEl!: HTMLElement;
  private itemPriceEl!: HTMLElement;
  private nextItemPillEl!: HTMLElement;
  private progressFillEl!: HTMLElement;
  private actionHintEl!: HTMLElement;
  private btnRoomEl!: HTMLButtonElement;
  private btnTimeEl!: HTMLButtonElement;
  private btnQualityEl!: HTMLButtonElement;
  private btnMuteEl!: HTMLButtonElement;
  private btnLangEl!: HTMLButtonElement;
  private debugOverlayEl: HTMLElement | null = null;
  private debugEnabled = false;
  private themePickerEl!: HTMLElement;
  private startOverlayEl!: HTMLElement;
  private resultOverlayEl!: HTMLElement;
  private pettingHudEl!: HTMLElement;
  private pettingKickerEl!: HTMLElement;
  private pettingStyleEl!: HTMLElement;
  private pettingMeterLabelEl!: HTMLElement;
  private pettingMeterFillEl!: HTMLElement;
  private pettingStruggleBtnEl!: HTMLButtonElement;
  private pettingSkipBtnEl!: HTMLButtonElement;
  private toastEl!: HTMLElement;

  constructor(initialSkin: GameSkinDefinition) {
    this.skin = initialSkin;
    this.engine = new HideSightEngine(this.skin.engineConfig);

    const stage = document.getElementById('stage-container');
    const ui = document.getElementById('ui-layer');
    if (!stage || !ui) {
      throw new Error('Missing #stage-container or #ui-layer');
    }
    this.stageEl = stage;
    this.uiLayer = ui;

    this.scene = this.skin.createScene(this.stageEl, (spec) => {
      this.sound.playImpact(spec.soundKind);
    });
    this.scene.onQualityChange?.((tier, auto) => {
      this.syncQualityControl();
      if (auto) {
        this.showToast(QUALITY_AUTO_TOAST[this.locale][tier]);
      }
    });

    this.mountUI();
    this.bindInputs();
    this.applyRoomTheme(this.roomTheme.room, this.roomTheme.time, false);
    this.syncQualityControl();
    this.renderLocalizedStaticCopy();
    this.syncHud(this.engine.getSnapshot());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        this.lastFrameTime = performance.now();
      }
    });
    requestAnimationFrame((t) => this.loop(t));
  }

  private syncQualityControl(): void {
    const isCat = this.skin.id === 'cat' && Boolean(this.scene.getQualityTier);
    this.btnQualityEl.style.display = isCat ? '' : 'none';
    if (isCat && this.scene.getQualityTier) {
      const q = this.scene.getQualityTier();
      this.btnQualityEl.textContent = QUALITY_SHORT[q];
      this.btnQualityEl.dataset.quality = q;
      this.btnQualityEl.title = QUALITY_TOOLTIP[this.locale][q];
    }
  }

  private applyRoomTheme(room: RoomStyle, time: TimeOfDay, persist = true): void {
    this.roomTheme = { room, time };
    if (persist) saveRoomTheme(this.roomTheme);
    this.scene.setRoomTheme?.(room, time);
    this.syncThemeControls();
  }

  private syncThemeControls(): void {
    const isCat = this.skin.id === 'cat';
    this.themePickerEl.style.display = isCat ? '' : 'none';
    this.btnRoomEl.style.display = isCat ? '' : 'none';
    this.btnTimeEl.style.display = isCat ? '' : 'none';
    this.btnRoomEl.innerHTML = this.roomTheme.room === 'girls' ? SVG_ICONS.girls : SVG_ICONS.studio;
    this.btnTimeEl.innerHTML = SVG_ICONS[this.roomTheme.time];
    this.btnRoomEl.classList.toggle('is-girls', this.roomTheme.room === 'girls');
    this.btnTimeEl.dataset.time = this.roomTheme.time;

    this.themePickerEl.querySelectorAll<HTMLButtonElement>('[data-room]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.room === this.roomTheme.room);
    });
    this.themePickerEl.querySelectorAll<HTMLButtonElement>('[data-time]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.time === this.roomTheme.time);
    });
  }

  private mountUI(): void {
    this.uiLayer.innerHTML = `
      <div class="tension-vignette" id="tension-vignette"></div>
      <div class="fx-layer" id="fx-layer"></div>

      <header class="top-bar is-idle" id="top-bar">
        <div class="hud-left-stack">
          <a class="portal-back-pill" id="btn-back-portal" href="${import.meta.env.BASE_URL || '/'}" aria-label="Back to Game Portal">${SVG_ICONS.portal}<span id="back-portal-label">大廳</span></a>
          <div class="hud-stats">
            <div class="damage-pill" id="damage-pill">
              <span class="damage-label" id="hud-damage-label"></span>
              <span class="damage-value" id="hud-score">NT$0</span>
            </div>
            <div class="items-chip" id="hud-items">💥 0</div>
          </div>
        </div>

        <div class="hud-right">
          <div class="timer-wrap">
            <div class="timer-pill" id="hud-timer">60.0</div>
            <div class="phase-badge" id="hud-phase"></div>
          </div>
          <div class="top-controls">
            <button type="button" class="icon-btn" id="btn-room-toggle" aria-label="Switch Room Style">${SVG_ICONS.studio}</button>
            <button type="button" class="icon-btn" id="btn-time-toggle" aria-label="Switch Time of Day">${SVG_ICONS.sunset}</button>
            <button type="button" class="icon-btn icon-btn-quality" id="btn-quality" aria-label="Switch Graphics Quality">HD</button>
            <button type="button" class="icon-btn" id="btn-mute" aria-label="Toggle Sound">${SVG_ICONS.soundOn}</button>
            <button type="button" class="icon-btn icon-btn-lang" id="btn-lang" aria-label="Switch Language"></button>
          </div>
        </div>
      </header>

      <div class="watcher-banner-wrap">
        <div class="watcher-banner" id="hud-watcher-banner" role="status" aria-live="polite"></div>
      </div>

      <aside class="crash-pip-frame" id="crash-pip-frame" aria-hidden="true">
        <div class="crash-pip-bar">
          <span class="crash-pip-rec"><span class="crash-pip-dot"></span>FLOOR CAM</span>
          <span class="crash-pip-item" id="crash-pip-item">☕</span>
        </div>
        <div class="crash-pip-viewport" id="crash-pip-viewport">
          <span class="crash-pip-stamp">💥 SMASH!</span>
        </div>
      </aside>

      <footer class="bottom-hud hidden" id="bottom-hud">
        <div class="trigger-bar-wrap hidden" id="hud-trigger-wrap">
          <span class="trigger-label" id="hud-trigger-label">🔊</span>
          <div class="trigger-track">
            <div class="trigger-fill" id="hud-trigger-fill"></div>
          </div>
        </div>

        <div class="item-card" id="hud-item-card">
          <div class="item-row">
            <div class="item-title-group">
              <span class="item-emoji" id="hud-item-emoji">☕</span>
              <span class="item-name" id="hud-item-name"></span>
              <span class="item-tier-tag" id="hud-item-tier" style="display:none"></span>
            </div>
            <span class="item-price" id="hud-item-price"></span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="hud-progress-fill"></div>
          </div>
          <div class="next-item-row">
            <span class="next-item-pill" id="hud-next-item"></span>
          </div>
        </div>
        <div class="action-hint" id="hud-action-hint"></div>
      </footer>

      <section class="overlay-backdrop start-backdrop" id="start-overlay" aria-label="Start Screen">
        <div class="start-hero-top">
          <div class="series-kicker" id="start-series"></div>
          <h1 class="game-title" id="start-title"></h1>
          <p class="game-subtitle" id="start-subtitle"></p>
        </div>

        <div class="start-dock">
          <div class="rules-strip">
            <span class="rule-pill">🐾 <span id="rule-hold"></span></span>
            <span class="rule-pill">😇 <span id="rule-release"></span></span>
          </div>
          <div class="theme-picker" id="theme-picker">
            <div class="theme-row">
              <button type="button" class="theme-pill" data-room="studio" id="pill-room-studio"></button>
              <button type="button" class="theme-pill" data-room="girls" id="pill-room-girls"></button>
            </div>
            <div class="theme-row">
              <button type="button" class="theme-pill" data-time="day" id="pill-time-day"></button>
              <button type="button" class="theme-pill" data-time="sunset" id="pill-time-sunset"></button>
              <button type="button" class="theme-pill" data-time="night" id="pill-time-night"></button>
            </div>
          </div>
          <div class="best-strip" id="start-best" style="display:none"></div>
          <button type="button" class="primary-btn" id="btn-start"></button>
          <button type="button" class="skin-swap-btn" id="btn-switch-skin"></button>
        </div>
      </section>

      <section class="petting-hud hidden" id="petting-hud" aria-label="Petting Punishment">
        <div class="petting-banner">
          <div class="petting-kicker" id="petting-kicker"></div>
          <div class="petting-style-title" id="petting-style-title"></div>
        </div>
        <div class="petting-bottom">
          <div class="petting-meter-wrap">
            <span class="petting-meter-label" id="petting-meter-label"></span>
            <div class="petting-meter-track">
              <div class="petting-meter-fill" id="petting-meter-fill"></div>
            </div>
          </div>
          <div class="petting-actions-row">
            <button type="button" class="petting-struggle-btn" id="btn-pet-struggle"></button>
            <button type="button" class="petting-skip-btn" id="btn-pet-skip"></button>
          </div>
        </div>
      </section>

      <section class="overlay-backdrop result-backdrop hidden" id="result-overlay" aria-label="Result Screen">
        <div class="result-card" id="result-modal"></div>
      </section>

      <div class="toast" id="toast" role="status"></div>
    `;

    this.topBarEl = document.getElementById('top-bar')!;
    this.vignetteEl = document.getElementById('tension-vignette')!;
    this.fxLayer = document.getElementById('fx-layer')!;
    this.hudScoreEl = document.getElementById('hud-score')!;
    this.damagePillEl = document.getElementById('damage-pill')!;
    this.hudItemsEl = document.getElementById('hud-items')!;
    this.hudTimerEl = document.getElementById('hud-timer')!;
    this.hudPhaseEl = document.getElementById('hud-phase')!;
    this.watcherBannerEl = document.getElementById('hud-watcher-banner')!;
    this.bottomHudEl = document.getElementById('bottom-hud')!;
    this.triggerBarWrapEl = document.getElementById('hud-trigger-wrap')!;
    this.triggerBarLabelEl = document.getElementById('hud-trigger-label')!;
    this.triggerBarFillEl = document.getElementById('hud-trigger-fill')!;
    this.itemCardEl = document.getElementById('hud-item-card')!;
    this.itemEmojiEl = document.getElementById('hud-item-emoji')!;
    this.itemNameEl = document.getElementById('hud-item-name')!;
    this.itemTierEl = document.getElementById('hud-item-tier')!;
    this.itemPriceEl = document.getElementById('hud-item-price')!;
    this.nextItemPillEl = document.getElementById('hud-next-item')!;
    this.progressFillEl = document.getElementById('hud-progress-fill')!;
    this.actionHintEl = document.getElementById('hud-action-hint')!;
    this.btnRoomEl = document.getElementById('btn-room-toggle') as HTMLButtonElement;
    this.btnTimeEl = document.getElementById('btn-time-toggle') as HTMLButtonElement;
    this.btnQualityEl = document.getElementById('btn-quality') as HTMLButtonElement;
    this.btnMuteEl = document.getElementById('btn-mute') as HTMLButtonElement;
    this.btnLangEl = document.getElementById('btn-lang') as HTMLButtonElement;

    this.debugEnabled =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('debug') === '1';
    if (this.debugEnabled) {
      const dbg = document.createElement('div');
      dbg.className = 'debug-metrics-pill';
      dbg.id = 'debug-metrics-pill';
      this.uiLayer.appendChild(dbg);
      this.debugOverlayEl = dbg;
    }
    this.themePickerEl = document.getElementById('theme-picker')!;
    this.startOverlayEl = document.getElementById('start-overlay')!;
    this.resultOverlayEl = document.getElementById('result-overlay')!;
    this.pettingHudEl = document.getElementById('petting-hud')!;
    this.pettingKickerEl = document.getElementById('petting-kicker')!;
    this.pettingStyleEl = document.getElementById('petting-style-title')!;
    this.pettingMeterLabelEl = document.getElementById('petting-meter-label')!;
    this.pettingMeterFillEl = document.getElementById('petting-meter-fill')!;
    this.pettingStruggleBtnEl = document.getElementById('btn-pet-struggle') as HTMLButtonElement;
    this.pettingSkipBtnEl = document.getElementById('btn-pet-skip') as HTMLButtonElement;
    this.toastEl = document.getElementById('toast')!;

    this.pettingStruggleBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handlePetStruggle();
    });

    this.pettingSkipBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.finishPettingShow();
    });

    document.getElementById('btn-start')!.addEventListener('click', (e) => {
      e.stopPropagation();
      this.startRound();
    });

    document.getElementById('btn-switch-skin')!.addEventListener('click', (e) => {
      e.stopPropagation();
      const base = import.meta.env.BASE_URL || '/';
      const normalized = base.endsWith('/') ? base : `${base}/`;
      const targetRoute =
        this.skin.id === 'cat' ? `${normalized}games/snack-sneak/` : `${normalized}games/pawty-crasher/`;
      window.location.href = targetRoute;
    });

    this.btnRoomEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextRoom: RoomStyle = this.roomTheme.room === 'studio' ? 'girls' : 'studio';
      this.applyRoomTheme(nextRoom, this.roomTheme.time);
    });

    this.btnTimeEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = TIME_ORDER.indexOf(this.roomTheme.time);
      const nextTime = TIME_ORDER[(idx + 1) % TIME_ORDER.length];
      this.applyRoomTheme(this.roomTheme.room, nextTime);
    });

    this.btnQualityEl.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.scene.getQualityTier || !this.scene.setQualityTier) return;
      const cur = this.scene.getQualityTier();
      const next = QUALITY_ORDER[(QUALITY_ORDER.indexOf(cur) + 1) % QUALITY_ORDER.length];
      this.scene.setQualityTier(next);
      this.syncQualityControl();
      this.showToast(QUALITY_TOOLTIP[this.locale][next]);
    });

    this.themePickerEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.theme-pill');
      if (!btn) return;
      if (btn.dataset.room === 'studio' || btn.dataset.room === 'girls') {
        this.applyRoomTheme(btn.dataset.room, this.roomTheme.time);
      } else if (
        btn.dataset.time === 'day' ||
        btn.dataset.time === 'sunset' ||
        btn.dataset.time === 'night'
      ) {
        this.applyRoomTheme(this.roomTheme.room, btn.dataset.time);
      }
    });

    this.btnMuteEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const muted = this.sound.toggleMute();
      this.btnMuteEl.innerHTML = muted ? SVG_ICONS.soundOff : SVG_ICONS.soundOn;
      this.btnMuteEl.classList.toggle('is-muted', muted);
    });

    this.btnLangEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = LOCALE_ORDER.indexOf(this.locale);
      this.locale = LOCALE_ORDER[(idx + 1) % LOCALE_ORDER.length];
      window.localStorage.setItem('pawty_locale', this.locale);
      trackEvent('locale_change', { locale: this.locale });
      this.renderLocalizedStaticCopy();
      this.syncQualityControl();
      this.lastRenderedItemId = '';
      this.lastRenderedNextId = '';
      this.lastRenderedScore = -1;
      const snap = this.engine.getSnapshot();
      this.syncHud(snap);
      if (snap.status === 'ended' && this.lastRanking) {
        this.renderResultModal(snap, this.lastRanking);
      }
    });
  }

  private bindInputs(): void {
    const syncActing = () => {
      const next = this.pointerHeld || this.keyHeld;
      const prev = this.engine.getSnapshot().acting;
      this.engine.setActing(next);
      if (prev && !next && this.engine.getSnapshot().status === 'playing') {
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
      if (this.pettingShowActive) {
        e.preventDefault();
        this.sound.unlock();
        this.handlePetStruggle();
        return;
      }
      if (this.engine.getSnapshot().status !== 'playing') return;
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
      if (document.hidden) releaseAll();
    });

    window.addEventListener('keydown', (e) => {
      const isActionKey = e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';
      if (!isActionKey) return;
      e.preventDefault();
      if (e.repeat) return;

      const status = this.engine.getSnapshot().status;
      if (status === 'idle') {
        this.startRound();
        return;
      }
      if (status === 'ended') {
        if (this.pettingShowActive) {
          this.sound.unlock();
          this.handlePetStruggle();
          return;
        }
        // 1.0s input lock per docs/game-spec-cat.md §2 so players don't accidentally skip the ending
        if (performance.now() - this.endedAtMs > 1_000) {
          this.startRound();
        }
        return;
      }

      this.sound.unlock();
      this.keyHeld = true;
      syncActing();
    });

    window.addEventListener('keyup', (e) => {
      const isActionKey = e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';
      if (!isActionKey) return;
      if (!this.keyHeld) return;
      this.keyHeld = false;
      syncActing();
    });
  }

  private renderLocalizedStaticCopy(): void {
    const t = LOCALES[this.locale][this.skin.id];
    document.title = `${t.title} — ${t.seriesTag}`;
    this.btnLangEl.textContent = LOCALE_LABELS[this.locale];
    document.getElementById('hud-damage-label')!.textContent = t.scoreLabel;
    this.hudPhaseEl.textContent = t.phaseSprint;
    document.getElementById('start-series')!.textContent = t.seriesTag;
    document.getElementById('start-title')!.textContent = t.title;
    document.getElementById('start-subtitle')!.textContent = t.subtitle;
    document.getElementById('rule-hold')!.textContent = t.howToHold;
    document.getElementById('rule-release')!.textContent = t.howToRelease;
    document.getElementById('btn-start')!.textContent = t.startButton;
    // The snack-skin entry is hidden from the official cat start screen. It stays reachable via ?skin=snack.
    const switchSkinBtn = document.getElementById('btn-switch-skin')!;
    switchSkinBtn.textContent = t.switchSkinLabel;
    switchSkinBtn.style.display = this.skin.id === 'cat' ? 'none' : '';

    const backLabel = document.getElementById('back-portal-label');
    if (backLabel) {
      backLabel.textContent = this.locale === 'zh-TW' ? '大廳' : this.locale === 'ja' ? '一覧' : 'Games';
    }
    const tl = ROOM_THEME_LABELS[this.locale];
    document.getElementById('pill-room-studio')!.textContent = tl.rooms.studio;
    document.getElementById('pill-room-girls')!.textContent = tl.rooms.girls;
    document.getElementById('pill-time-day')!.textContent = tl.times.day;
    document.getElementById('pill-time-sunset')!.textContent = tl.times.sunset;
    document.getElementById('pill-time-night')!.textContent = tl.times.night;
    this.syncThemeControls();

    if (this.skin.engineConfig.triggerBar?.enabled && t.triggerBarLabel) {
      this.triggerBarWrapEl.classList.remove('hidden');
      this.triggerBarLabelEl.textContent = t.triggerBarLabel;
    } else {
      this.triggerBarWrapEl.classList.add('hidden');
    }

    const best = getPersonalBest(this.skin.id);
    const bestEl = document.getElementById('start-best')!;
    if (best > 0) {
      bestEl.style.display = 'block';
      const colon = this.locale === 'en' ? ': ' : '：';
      bestEl.textContent = `🏆 ${t.bestLabel}${colon}${formatSkinScore(best, this.skin.id, this.locale)}`;
    } else {
      bestEl.style.display = 'none';
    }
  }

  private startRound(): void {
    this.sound.unlock();
    this.pointerHeld = false;
    this.keyHeld = false;
    this.fakeoutBannerUntil = 0;
    this.slowMoUntil = 0;
    this.finishPettingShow(true);
    this.lastPettingSummary = null;
    this.lastSceneSnapshotUrl = null;
    this.snapshotCapturedThisRound = false;
    this.lastRanking = null;
    this.lastShareCardInput = null;
    this.lastRenderedItemId = '';
    this.lastRenderedNextId = '';
    this.lastRenderedScore = -1;

    this.scene.clearFallingFX();
    const seed = generateSeed();
    const initEvents = this.engine.start(seed);
    this.handleEngineEvents(initEvents);

    this.topBarEl.classList.remove('is-idle');
    this.startOverlayEl.classList.add('hidden');
    this.resultOverlayEl.classList.add('hidden');
    this.bottomHudEl.classList.remove('hidden');
    this.vignetteEl.className = 'tension-vignette';
    this.watcherBannerEl.className = 'watcher-banner';
    this.watcherBannerEl.textContent = '';

    trackEvent('round_start', { locale: this.locale, skin: this.skin.id });
    this.syncHud(this.engine.getSnapshot());
  }

  private loop(now: number): void {
    // Pause GPU/CPU work completely while tab is hidden (0% background GPU usage!)
    if (document.hidden) {
      this.lastFrameTime = now;
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    const rawDelta = Math.min(60, Math.max(0, now - this.lastFrameTime));
    this.lastFrameTime = now;

    // Subtle 0.3s dramatic slow-mo polish on Close Call ("千鈞一髮")
    const visualDelta = now < this.slowMoUntil ? rawDelta * 0.45 : rawDelta;

    const events = this.engine.update(rawDelta);
    if (events.length > 0) {
      this.handleEngineEvents(events);
    }

    const snap = this.engine.getSnapshot();
    if (snap.status === 'playing' && snap.acting && snap.spawnCooldownMs === 0) {
      this.sound.playActionTick(snap.itemProgress, this.skin.id === 'snack');
    }

    if (this.pettingShowActive) {
      this.tickPettingShow();
    }

    this.scene.render(visualDelta / 1000, snap);
    this.syncHud(snap);

    requestAnimationFrame((t) => this.loop(t));
  }

  private handleEngineEvents(events: EngineEvent[]): void {
    const t = LOCALES[this.locale][this.skin.id];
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
        this.scene.launchCompletedItem(ev.item.id);
        const isBig = ev.item.tier === 'jackpot' || ev.item.tier === 'rare';
        this.spawnFloatPop(
          `+${formatSkinScore(ev.value, this.skin.id, this.locale)}!`,
          isBig ? 'kind-jackpot' : 'kind-score',
          64,
          48
        );
        this.damagePillEl.classList.remove('pop');
        void this.damagePillEl.offsetWidth;
        this.damagePillEl.classList.add('pop');
        setTimeout(() => this.damagePillEl.classList.remove('pop'), 150);
      } else if (ev.type === 'close_call') {
        this.sound.playCloseCall();
        this.scene.triggerCloseCallFX?.();
        this.slowMoUntil = performance.now() + 300;
        this.spawnFloatPop(t.closeCall, 'kind-close', 38, 38);
      } else if (ev.type === 'game_ended') {
        this.endedAtMs = performance.now();
        this.pointerHeld = false;
        this.keyHeld = false;
        if (ev.reason === 'caught') {
          this.sound.playCaught();
          this.scene.triggerCaughtShake();
        } else {
          this.sound.playVictory();
          this.lastSceneSnapshotUrl = this.scene.captureSnapshotDataUrl?.() ?? null;
          this.snapshotCapturedThisRound = true;
        }
        void this.showResultFlow(this.engine.getSnapshot());
      }
    }
  }

  private syncHud(snap: EngineSnapshot): void {
    const t = LOCALES[this.locale][this.skin.id];

    if (snap.score !== this.lastRenderedScore) {
      this.lastRenderedScore = snap.score;
      this.hudScoreEl.textContent = formatSkinScore(snap.score, this.skin.id, this.locale);
      this.hudItemsEl.textContent = `💥 ${t.itemsUnit(snap.itemsCompleted)}`;
    }

    const sec = (snap.remainingMs / 1000).toFixed(1);
    const isPlayingWarn =
      snap.status === 'playing' &&
      (snap.watcherState === 'tell' || snap.watcherState === 'turning');
    const isPlayingLook = snap.status === 'playing' && snap.watcherState === 'look';
    this.hudTimerEl.textContent = isPlayingWarn ? `⚠ ${sec}` : sec;
    const isUrgent = snap.status === 'playing' && snap.remainingMs <= 20_000;
    this.hudTimerEl.classList.toggle('is-urgent', isUrgent && !isPlayingWarn && !isPlayingLook);
    this.hudTimerEl.classList.toggle('is-warning', isPlayingWarn);
    this.hudTimerEl.classList.toggle('is-looking', isPlayingLook);
    this.hudPhaseEl.classList.toggle('visible', isUrgent);

    if (this.debugEnabled && this.debugOverlayEl) {
      const m = (window as unknown as { __SCENE_METRICS__?: SceneMetrics }).__SCENE_METRICS__;
      if (m) {
        this.debugOverlayEl.textContent = `${m.qualityTier.toUpperCase()} · ${m.fps} FPS · DC ${m.drawCalls} · ${(m.triangles / 1000).toFixed(0)}k tri${m.jsHeapMB !== null ? ` · ${m.jsHeapMB}MB` : ''}`;
      }
    }

    // Optional trigger bar (e.g. chewing noise in Snack Sneak)
    if (this.skin.engineConfig.triggerBar?.enabled) {
      const noisePct = Math.round(snap.triggerLevel * 100);
      this.triggerBarFillEl.style.width = `${noisePct}%`;
      this.triggerBarFillEl.classList.toggle('is-danger', noisePct >= 70);
    }

    // Watcher vignette & telegraph banner
    if (snap.status === 'playing') {
      const isWarn = snap.watcherState === 'tell' || snap.watcherState === 'turning';
      this.vignetteEl.className =
        snap.watcherState === 'look'
          ? 'tension-vignette is-looking'
          : isWarn
            ? 'tension-vignette is-warning'
            : 'tension-vignette';

      if (isWarn) {
        this.watcherBannerEl.textContent = t.tellLabels[snap.tellVariant] ?? t.warnDefault;
        this.watcherBannerEl.className = 'watcher-banner visible state-warning';
      } else if (snap.watcherState === 'look') {
        this.watcherBannerEl.textContent = t.lookText;
        this.watcherBannerEl.className = 'watcher-banner visible state-looking';
      } else if (performance.now() < this.fakeoutBannerUntil) {
        this.watcherBannerEl.textContent = t.fakeoutText;
        this.watcherBannerEl.className = 'watcher-banner visible state-fakeout';
      } else {
        this.watcherBannerEl.className = 'watcher-banner';
        this.watcherBannerEl.textContent = '';
      }
    } else {
      this.vignetteEl.className =
        snap.status === 'ended' && snap.endReason === 'caught'
          ? 'tension-vignette is-looking'
          : 'tension-vignette';
      this.watcherBannerEl.className = 'watcher-banner';
      this.watcherBannerEl.textContent = '';
    }

    const spec: SkinItemVisual | undefined = this.skin.itemMap.get(snap.currentItem.id);
    if (spec && this.lastRenderedItemId !== spec.id) {
      this.lastRenderedItemId = spec.id;
      this.itemEmojiEl.textContent = spec.emoji;
      this.itemNameEl.textContent = t.items[spec.id] ?? spec.id;
      this.itemPriceEl.textContent = formatSkinScore(spec.value, this.skin.id, this.locale);
      this.itemCardEl.className = `item-card tier-${spec.tier}`;

      if (spec.tier === 'jackpot') {
        this.itemTierEl.style.display = 'inline-block';
        this.itemTierEl.className = 'item-tier-tag';
        this.itemTierEl.textContent = t.jackpotTag;
      } else if (spec.tier === 'rare') {
        this.itemTierEl.style.display = 'inline-block';
        this.itemTierEl.className = 'item-tier-tag rare';
        this.itemTierEl.textContent = t.rareTag;
      } else {
        this.itemTierEl.style.display = 'none';
      }
    }

    const nextSpec = this.skin.itemMap.get(snap.nextItem.id);
    if (nextSpec && this.lastRenderedNextId !== nextSpec.id) {
      this.lastRenderedNextId = nextSpec.id;
      const colon = this.locale === 'en' ? ': ' : '：';
      const nextName = t.items[nextSpec.id] ?? nextSpec.id;
      this.nextItemPillEl.textContent = `${t.nextLabel}${colon}${nextSpec.emoji} ${nextName} (${formatSkinScore(nextSpec.value, this.skin.id, this.locale)})`;
    }

    const pct = Math.round(snap.itemProgress * 100);
    this.progressFillEl.style.width = `${pct}%`;
    this.progressFillEl.classList.toggle('near-edge', pct >= 68);

    if (snap.status === 'playing') {
      if (snap.acting) {
        this.actionHintEl.textContent = t.hintActing;
        this.actionHintEl.className = 'action-hint is-pushing';
      } else if (snap.watcherState === 'look') {
        this.actionHintEl.textContent = t.hintInnocent;
        this.actionHintEl.className = 'action-hint is-innocent';
      } else {
        this.actionHintEl.textContent = t.hintHold;
        this.actionHintEl.className = 'action-hint';
      }
    }
  }

  private spawnFloatPop(text: string, kind: string, leftPct: number, topPct: number): void {
    const el = document.createElement('div');
    el.className = `float-pop ${kind}`;
    el.textContent = text;
    el.style.left = `${leftPct + (Math.random() - 0.5) * 8}%`;
    el.style.top = `${topPct + (Math.random() - 0.5) * 5}%`;
    this.fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 980);
  }

  private syncPettingHudText(style: PettingStyle, intensity: number, struggleCount: number): void {
    const pCopy = PETTING_PUNISHMENT_LABELS[this.locale];
    this.pettingKickerEl.textContent = pCopy.kicker;
    this.pettingStyleEl.textContent = pCopy.styles[style];
    this.pettingMeterLabelEl.textContent = pCopy.meterLabel;
    this.pettingSkipBtnEl.textContent = pCopy.skipLabel;
    this.pettingStruggleBtnEl.textContent =
      struggleCount > 0 ? pCopy.struggleEscalated(struggleCount) : pCopy.strugglePrompt;
    const pct = Math.min(100, Math.max(36, Math.round((intensity / 2.4) * 100)));
    this.pettingMeterFillEl.style.width = `${pct}%`;
  }

  private handlePetStruggle(): void {
    if (!this.pettingShowActive || !this.scene.triggerPetStruggle) return;
    const res = this.scene.triggerPetStruggle();
    if (!res) return;

    this.sound.playStruggleMeow(res.struggleCount);
    const curElapsed = this.scene.getPettingState?.()?.elapsed ?? 0.8;
    this.pettingEndElapsedSec = Math.min(
      this.pettingMaxElapsedSec,
      Math.max(this.pettingEndElapsedSec, curElapsed + 0.75)
    );

    this.syncPettingHudText(res.style, res.intensity, res.struggleCount);
    this.pettingStruggleBtnEl.classList.remove('is-bounced');
    void this.pettingStruggleBtnEl.offsetWidth;
    this.pettingStruggleBtnEl.classList.add('is-bounced');
    setTimeout(() => this.pettingStruggleBtnEl.classList.remove('is-bounced'), 90);

    const pCopy = PETTING_PUNISHMENT_LABELS[this.locale];
    const catLine = pCopy.catPops[res.struggleCount % pCopy.catPops.length];
    const ownerLine = pCopy.ownerPops[res.struggleCount % pCopy.ownerPops.length];
    this.spawnFloatPop(catLine, 'kind-pet-anger', 40 + (Math.random() - 0.5) * 14, 52);
    this.spawnFloatPop(ownerLine, 'kind-pet-love', 62 + (Math.random() - 0.5) * 14, 34);
  }

  private tickPettingShow(): void {
    const state = this.scene.getPettingState?.();
    if (!state) {
      this.finishPettingShow();
      return;
    }

    const elapsed = state.elapsed;

    if (elapsed >= 0.4 && this.pettingHudEl.classList.contains('hidden')) {
      this.syncPettingHudText(state.style, state.intensity, state.struggleCount);
      this.pettingHudEl.classList.remove('hidden');
    }

    if (elapsed >= 0.72) {
      this.sound.playPetRubTick(state.intensity);
      if (elapsed >= this.pettingNextAutoPopSec) {
        const pCopy = PETTING_PUNISHMENT_LABELS[this.locale];
        this.pettingPopToggle = !this.pettingPopToggle;
        if (this.pettingPopToggle) {
          const txt = pCopy.ownerPops[Math.floor(Math.random() * pCopy.ownerPops.length)];
          this.spawnFloatPop(txt, 'kind-pet-love', 58 + (Math.random() - 0.5) * 18, 32);
        } else {
          const txt = pCopy.catPops[Math.floor(Math.random() * pCopy.catPops.length)];
          this.spawnFloatPop(txt, 'kind-pet-anger', 42 + (Math.random() - 0.5) * 18, 54);
        }
        this.pettingNextAutoPopSec = elapsed + Math.max(0.36, 0.62 / state.intensity);
      }
    }

    if (elapsed >= 1.15 && !this.snapshotCapturedThisRound) {
      this.snapshotCapturedThisRound = true;
      this.lastSceneSnapshotUrl = this.scene.captureSnapshotDataUrl?.() ?? null;
    }

    if (elapsed >= this.pettingEndElapsedSec) {
      this.finishPettingShow();
    }
  }

  private finishPettingShow(aborted = false): void {
    if (!aborted && !this.snapshotCapturedThisRound) {
      this.snapshotCapturedThisRound = true;
      this.lastSceneSnapshotUrl = this.scene.captureSnapshotDataUrl?.() ?? null;
    }
    if (!aborted && this.scene.getPettingState) {
      const st = this.scene.getPettingState();
      if (st) {
        this.lastPettingSummary = { style: st.style, struggleCount: st.struggleCount };
      }
    }
    this.pettingShowActive = false;
    this.pettingHudEl.classList.add('hidden');
    const resolver = this.resolvePettingWait;
    this.resolvePettingWait = null;
    if (!aborted && resolver) resolver();
  }

  private async showResultFlow(snap: EngineSnapshot): Promise<void> {
    this.bottomHudEl.classList.add('hidden');
    const escaped = snap.endReason === 'timeout';
    const endingKey = escaped ? 'perfect_escape' : snap.failEndingId;

    const usePettingShow = !escaped && this.skin.id === 'cat' && Boolean(this.scene.getPettingState);
    let waitPromise: Promise<void>;
    if (usePettingShow) {
      this.pettingShowActive = true;
      this.pettingEndElapsedSec = 2.95;
      this.pettingMaxElapsedSec = 4.8;
      this.pettingNextAutoPopSec = 0.85;
      this.pettingPopToggle = false;
      waitPromise = new Promise<void>((resolve) => {
        this.resolvePettingWait = resolve;
      });
    } else {
      const beatMs = escaped ? 550 : 1_100;
      waitPromise = new Promise<void>((resolve) => setTimeout(resolve, beatMs));
    }

    const [ranking] = await Promise.all([
      submitRoundAndRank({
        skin: this.skin,
        seed: snap.seed,
        inputs: this.engine.getInputLog(),
        endingKey,
      }),
      waitPromise,
    ]);

    if (this.engine.getSnapshot().status !== 'ended') return;
    this.lastRanking = ranking;
    this.renderLocalizedStaticCopy();
    this.renderResultModal(snap, ranking);
    this.resultOverlayEl.classList.remove('hidden');

    trackEvent('round_end', {
      skin: this.skin.id,
      score: ranking.verifiedScore,
      items: snap.itemsCompleted,
      escaped,
      percentile: displayPercentile(ranking.percentile) ?? 'none',
    });
  }

  private renderResultModal(snap: EngineSnapshot, ranking: RankingResponse): void {
    const t = LOCALES[this.locale][this.skin.id];
    const escaped = snap.endReason === 'timeout';
    const failCopy = !escaped && snap.failEndingId ? t.endings[snap.failEndingId] : undefined;

    const endingEmoji = escaped ? '😼' : (failCopy?.emoji ?? '🙀');
    const endingTitle = escaped ? t.escapeTitle : (failCopy?.title ?? t.caughtHeader);
    const endingDesc = escaped ? t.escapeDesc : (failCopy?.desc ?? '');
    const endingKicker = escaped ? t.escapeBadge : (failCopy?.badge ?? t.caughtHeader);
    const titleRank = getSkinTitle(ranking.verifiedScore, this.skin.id, this.locale);

    const counts = new Map<string, number>();
    for (const id of snap.completedItemIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    const grouped = [...counts.entries()]
      .map(([id, count]) => ({ spec: this.skin.itemMap.get(id), count }))
      .filter((r): r is { spec: SkinItemVisual; count: number } => Boolean(r.spec))
      .sort((a, b) => b.spec.value - a.spec.value);

    const receiptHtml =
      grouped.length === 0
        ? `<div class="receipt-chip">${t.noItemsText}</div>`
        : grouped
            .map(
              (r) =>
                `<span class="receipt-chip">${r.spec.emoji} ${t.items[r.spec.id] ?? r.spec.id} ×${r.count}</span>`
            )
            .join('');

    const colon = this.locale === 'en' ? ': ' : '：';
    // Regional averages are shown only when the server returned real data for that country.
    const personalBestText = formatSkinScore(ranking.personalBest, this.skin.id, this.locale);
    const countryHtml = this.skin.countryBenchmarks
      .filter((c) => ranking.countryAverages[c.code] !== undefined)
      .map(
        (c) =>
          `<span class="country-item"><span class="cc-badge">${c.code}</span> ${c.names[this.locale]} <strong>${formatSkinScore(ranking.countryAverages[c.code] ?? 0, this.skin.id, this.locale)}</strong></span>`
      )
      .join('');
    const countryStripHtml = countryHtml
      ? `<div class="country-strip"><span class="country-label">${t.countryAvgLabel}${colon}</span>${countryHtml}</div>`
      : '';

    this.lastShareCardInput = {
      skinId: this.skin.id,
      locale: this.locale,
      score: ranking.verifiedScore,
      itemsCompleted: snap.itemsCompleted,
      completedItemIds: snap.completedItemIds,
      itemMap: this.skin.itemMap,
      closeCalls: snap.closeCalls,
      percentile: displayPercentile(ranking.percentile),
      personalBest: ranking.personalBest,
      escaped,
      endingEmoji,
      endingTitle,
      sceneSnapshotUrl: this.lastSceneSnapshotUrl,
    };

    const modal = document.getElementById('result-modal')!;
    const pCopy = PETTING_PUNISHMENT_LABELS[this.locale];
    const pettingSummaryHtml =
      !escaped && this.skin.id === 'cat' && this.lastPettingSummary
        ? `<div class="petting-result-pill">${pCopy.resultSummary(
            pCopy.styles[this.lastPettingSummary.style],
            this.lastPettingSummary.struggleCount
          )}</div>`
        : '';

    const polaroidHtml = this.lastSceneSnapshotUrl
      ? `
        <div class="polaroid-wrap">
          <div class="polaroid-frame">
            <img class="polaroid-img" src="${this.lastSceneSnapshotUrl}" alt="${endingTitle}" />
            <span class="polaroid-stamp ${escaped ? 'is-escaped' : ''}">${escaped ? 'ESCAPED!' : 'CAUGHT!'}</span>
          </div>
        </div>
      `
      : '';

    const endingKey = escaped ? 'perfect_escape' : (snap.failEndingId ?? 'caught_red_pawed');
    const endingAvatarHtml = ENDING_SVG_ICONS[endingKey] ?? endingEmoji;

    modal.innerHTML = `
      ${polaroidHtml}
      <div class="result-header">
        <div class="ending-avatar ${escaped ? 'is-escaped' : ''}">${endingAvatarHtml}</div>
        <div class="ending-meta">
          <div class="ending-tag-row">
            <span class="ending-kicker ${escaped ? 'is-escaped' : ''}">${endingKicker}</span>
            <span class="ending-collection">
              ${t.endingProgress(ranking.collectedEndings.length, this.skin.totalEndingsCount)}
              ${ranking.isNewEnding ? `<strong class="new-badge">${t.newEndingTag}</strong>` : ''}
            </span>
          </div>
          <h2 class="ending-title">${endingTitle}</h2>
          <p class="ending-desc">${endingDesc}</p>
        </div>
      </div>
      ${pettingSummaryHtml}

      <div class="result-hero">
        <div class="result-hero-label">
          ${t.totalScoreLabel}
          ${snap.perfectEscapeBonusApplied ? ` · ${t.perfectBonusTag}` : ''}
          ${ranking.isNewBest ? ' ✨ NEW BEST!' : ''}
        </div>
        <div class="result-hero-amount" id="result-damage-value">${formatSkinScore(ranking.verifiedScore, this.skin.id, this.locale)}</div>
        <div class="title-rank-pill">🏷️ ${titleRank}</div>
        <div class="result-substats">
          <span>💥 ${t.itemsCountLabel(snap.itemsCompleted)}</span>
          <span>·</span>
          <span>⚡ ${t.closeCallsLabel(snap.closeCalls)}</span>
        </div>
        <div class="percentile-banner">${
          displayPercentile(ranking.percentile) !== null
            ? t.percentileText(displayPercentile(ranking.percentile)!)
            : t.personalBestText(personalBestText)
        }</div>
        ${countryStripHtml}
      </div>

      <div class="receipt-box">
        <div class="receipt-heading">🧾 ${t.receiptTitle}</div>
        <div class="receipt-items">${receiptHtml}</div>
      </div>

      <div class="result-actions">
        <button type="button" class="primary-btn" id="btn-play-again">${t.playAgain}</button>
        <div class="secondary-row">
          <button type="button" class="secondary-btn" id="btn-save-card">📸 ${t.saveCard}</button>
          <button type="button" class="secondary-btn" id="btn-copy-share">🔗 ${t.copyShare}</button>
        </div>
      </div>
    `;

    // Smooth animated score roll-up for satisfying dopamine punch!
    const dmgEl = document.getElementById('result-damage-value');
    if (dmgEl && ranking.verifiedScore > 0) {
      const targetVal = ranking.verifiedScore;
      const startTs = performance.now();
      const durationMs = 520;
      const tickCountUp = (now: number) => {
        const progress = Math.min(1, (now - startTs) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        const cur = Math.round(targetVal * eased);
        dmgEl.textContent = formatSkinScore(cur, this.skin.id, this.locale);
        if (progress < 1) requestAnimationFrame(tickCountUp);
      };
      requestAnimationFrame(tickCountUp);
    }

    document.getElementById('btn-play-again')!.addEventListener('click', (e) => {
      e.stopPropagation();
      this.startRound();
    });

    document.getElementById('btn-save-card')!.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!this.lastShareCardInput) return;
      const ok = await downloadShareCard(this.lastShareCardInput);
      if (ok) {
        trackEvent('share_card_download', { score: ranking.verifiedScore, skin: this.skin.id });
        this.showToast(t.cardSavedToast);
      }
    });

    document.getElementById('btn-copy-share')!.addEventListener('click', async (e) => {
      e.stopPropagation();
      const shareText = t.shareTemplate(
        formatSkinScore(ranking.verifiedScore, this.skin.id, this.locale),
        snap.itemsCompleted,
        t.shareProof(
          displayPercentile(ranking.percentile),
          formatSkinScore(ranking.personalBest, this.skin.id, this.locale)
        ),
        escaped
      );
      const url = typeof window !== 'undefined' ? window.location.href : '';
      const outcome = await copyShareText(
        { title: t.title, text: shareText, url },
        {
          isMobile: /Mobi|Android|iPhone/i.test(navigator.userAgent),
          share: navigator.share ? (data) => navigator.share(data) : undefined,
          writeText: navigator.clipboard
            ? (text) => navigator.clipboard.writeText(text)
            : undefined,
          track: () => trackEvent('share_copy', { score: ranking.verifiedScore, skin: this.skin.id }),
        }
      );

      if (outcome === 'shared' || outcome === 'copied') {
        this.showToast(t.copiedToast);
      } else if (outcome === 'failed') {
        // Copy did not work (no clipboard, or permission denied): say so and offer the text to select by hand.
        this.showToast(COPY_FAILED_TOAST[this.locale]);
        this.showManualCopyBox(`${shareText}\n${url}`);
      }
      // 'cancelled': the user closed the share sheet; no message.
    });
  }

  private showManualCopyBox(text: string): void {
    const modal = document.getElementById('result-modal');
    if (!modal) return;
    let box = document.getElementById('share-manual-text') as HTMLTextAreaElement | null;
    if (!box) {
      const wrap = document.createElement('div');
      wrap.className = 'manual-copy-wrap';
      wrap.innerHTML = `<div class="manual-copy-hint">${MANUAL_COPY_HINT[this.locale]}</div>`;
      box = document.createElement('textarea');
      box.id = 'share-manual-text';
      box.className = 'manual-copy-box';
      box.readOnly = true;
      box.rows = 4;
      wrap.appendChild(box);
      modal.appendChild(wrap);
    }
    box.value = text;
    box.focus();
    box.select();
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

new DontLookBackApp(resolveSkinFromQuery());
