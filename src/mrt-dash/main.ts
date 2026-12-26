import './mrtDash.css';
import { MrtSoundEngine } from './audio';
import { MrtDashScene3D } from './scene3d';
import { MrtDashSimulation, formatStopwatch } from './simulation';
import { CROWD_SPECS, MrtInputState, MrtSnapshot } from './types';

const BEST_TIME_KEY = 'pawty_best_mrt';
const BEST_DODGED_KEY = 'pawty_best_mrt_dodged';

const ICONS = {
  back: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="2"/><rect x="13.8" y="5" width="4.2" height="14" rx="2"/></svg>`,
  commuter: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="12" cy="7.5" r="4"/><path d="M5 20c0-3.6 3.1-6.2 7-6.2s7 2.6 7 6.2v1H5v-1z"/></svg>`,
  upArrow: `<svg class="push-up-arrow" viewBox="0 0 36 36" fill="none"><path d="M18 4L30 17H22.5V31H13.5V17H6L18 4Z" fill="#5ce6a0" stroke="#1d563c" stroke-width="3" stroke-linejoin="round"/></svg>`,
};

class MrtDashApp {
  private stageEl: HTMLElement;
  private uiEl: HTMLElement;
  private sim = new MrtDashSimulation();
  private sound = new MrtSoundEngine();
  private scene: MrtDashScene3D;

  private input: MrtInputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    dragDx: 0,
    dragDz: 0,
  };

  private pointerActive = false;
  private pointerId = -1;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private hitstopTimer = 0;
  private bestSec = 0;
  private bestDodged = 0;
  private isNewRecord = false;
  private resultShown = false;
  private resultDelayTimer: number | null = null;
  private toastTimer: number | null = null;
  private lastTs = performance.now();

  // DOM refs
  private btnPortalEl!: HTMLAnchorElement;
  private bestBadgeEl!: HTMLElement;
  private dodgedPillEl!: HTMLElement;
  private dodgedValEl!: HTMLElement;
  private punchedPillEl!: HTMLElement;
  private punchedValEl!: HTMLElement;
  private btnPunchEl!: HTMLButtonElement;
  private punchCdMaskEl!: HTMLElement;
  private comicPopLayerEl!: HTMLElement;
  private topClockEl!: HTMLElement;
  private btnMuteEl!: HTMLButtonElement;
  private btnPauseEl!: HTMLButtonElement;
  private dangerVignetteEl!: HTMLElement;
  private playGuideEl!: HTMLElement;
  private loseLineHintEl!: HTMLElement;
  private pushUpAnchorEl!: HTMLElement;
  private titleOverlayEl!: HTMLElement;
  private pauseOverlayEl!: HTMLElement;
  private resultOverlayEl!: HTMLElement;
  private culpritBubbleEl!: HTMLElement;
  private toastEl!: HTMLElement;

  // Result card fields
  private bestRibbonEl!: HTMLElement;
  private resClockEl!: HTMLElement;
  private resHeadlineEl!: HTMLElement;
  private resTimeEl!: HTMLElement;
  private resDodgedEl!: HTMLElement;
  private resPunchedEl!: HTMLElement;
  private resCauseEl!: HTMLElement;
  private rankTitleEl!: HTMLElement;
  private rankCommentEl!: HTMLElement;
  private resNextHintEl!: HTMLElement;
  private resBestLineEl!: HTMLElement;

  constructor() {
    const stage = document.getElementById('mrt-stage');
    const ui = document.getElementById('mrt-ui');
    if (!stage || !ui) throw new Error('Missing #mrt-stage or #mrt-ui');
    this.stageEl = stage;
    this.uiEl = ui;

    this.loadBest();
    this.scene = new MrtDashScene3D(this.stageEl);
    this.mountUI();
    this.bindInputs();
    this.syncTitleView();

    (window as unknown as { __MRT_DASH__?: { sim: MrtDashSimulation; app: MrtDashApp } }).__MRT_DASH__ = {
      sim: this.sim,
      app: this,
    };

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.lastTs = performance.now();
    });
    requestAnimationFrame((t) => this.loop(t));
  }

  private loadBest(): void {
    try {
      const t = Number(window.localStorage.getItem(BEST_TIME_KEY) || '0');
      const d = Number(window.localStorage.getItem(BEST_DODGED_KEY) || '0');
      this.bestSec = Number.isFinite(t) && t > 0 ? t : 0;
      this.bestDodged = Number.isFinite(d) && d > 0 ? d : 0;
    } catch {
      this.bestSec = 0;
      this.bestDodged = 0;
    }
  }

  private saveBest(sec: number, dodged: number): boolean {
    const improved = sec > this.bestSec;
    if (improved) {
      this.bestSec = Number(sec.toFixed(2));
      this.bestDodged = Math.max(this.bestDodged, dodged);
      try {
        window.localStorage.setItem(BEST_TIME_KEY, String(this.bestSec));
        window.localStorage.setItem(BEST_DODGED_KEY, String(this.bestDodged));
      } catch {
        // ignore
      }
    }
    return improved;
  }

  private mountUI(): void {
    const portalHref = import.meta.env.BASE_URL || '/';
    this.uiEl.innerHTML = `
      <div class="danger-vignette" id="danger-vignette"></div>

      <header class="top-hud">
        <div class="top-left-group">
          <a class="pill-dark" id="btn-portal" href="${portalHref}" aria-label="返回大廳">${ICONS.back}<span>大廳</span></a>
          <div class="pill-dark hidden" id="best-badge"></div>
          <div class="dodged-pill hidden" id="dodged-pill">${ICONS.commuter}<span id="dodged-val">0</span></div>
          <div class="punched-pill hidden" id="punched-pill"><span>👊</span><span id="punched-val">0</span></div>
        </div>
        <div class="top-right-group">
          <button type="button" class="icon-circle" id="btn-mute" aria-label="切換音效">${ICONS.soundOn}</button>
          <button type="button" class="icon-circle hidden" id="btn-pause" aria-label="暫停遊戲">${ICONS.pause}</button>
        </div>
      </header>

      <div class="top-clock hidden" id="top-clock">0:00</div>
      <div class="comic-pop-layer" id="comic-pop-layer"></div>

      <button type="button" class="btn-punch hidden" id="btn-punch" aria-label="揮拳揍飛擋路人潮">
        <span class="punch-cd-mask" id="punch-cd-mask"></span>
        <span class="punch-icon">👊</span>
        <span class="punch-text">揍人</span>
        <span class="punch-key-hint">空白鍵</span>
      </button>

      <div class="play-guide" id="play-guide">← → 左右閃避 · 按 ↑ 往前擠<br/>按「空白鍵」或右下角 👊 揍飛擋路人！</div>
      <div class="lose-line-hint" id="lose-line-hint">被擠出黃線外就搭不到這班車！</div>

      <div class="push-up-anchor" id="push-up-anchor">
        ${ICONS.upArrow}
        <span class="push-up-label">往前擠！</span>
      </div>

      <section class="title-overlay" id="title-overlay">
        <div class="title-head">
          <h1 class="title-logo" aria-label="搶上捷運">
            <span>搶</span><span>上</span><span>捷</span><span>運</span>
          </h1>
          <p class="title-sub">閃開湧下車的人潮，擋路的直接一拳揍飛！</p>
        </div>

        <div class="title-cta">
          <button type="button" class="btn-gold" id="btn-start">衝進月台</button>
          <p class="title-controls-note">方向鍵・WASD 移動（可拖曳）· 空白鍵／右下按鈕 👊 揍人</p>
        </div>
      </section>

      <section class="pause-overlay hidden" id="pause-overlay" role="dialog" aria-modal="true">
        <div class="story-card">
          <h2 class="pause-title">暫停擠車</h2>
          <p class="pause-sub">車門逼逼聲暫時靜止中，準備好再繼續硬擠！</p>
          <button type="button" class="btn-gold" id="btn-resume">繼續擠車</button>
          <div class="sub-btn-row">
            <button type="button" class="btn-lavender" id="btn-pause-restart">重新開始</button>
            <button type="button" class="btn-lavender" id="btn-pause-title">回標題</button>
            <a class="btn-lavender" href="${portalHref}">回大廳</a>
          </div>
        </div>
      </section>

      <div class="culprit-bubble" id="culprit-bubble">剛才撞飛你的上班族</div>

      <section class="result-overlay hidden" id="result-overlay" role="dialog" aria-modal="true">
        <div class="story-card">
          <div class="best-ribbon hidden" id="best-ribbon">刷新個人最佳！</div>
          <div class="res-clock" id="res-clock">上午 08:00</div>
          <h2 class="res-headline" id="res-headline">沒擠上車！</h2>

          <div class="res-stats">
            <div>
              <div class="res-stat-val" id="res-time">0:00<small>.00</small></div>
              <div class="res-stat-label">撐住時間</div>
            </div>
            <div class="res-divider"></div>
            <div>
              <div class="res-stat-val" id="res-dodged">0<small> 人</small></div>
              <div class="res-stat-label">閃過人潮</div>
            </div>
            <div class="res-divider"></div>
            <div>
              <div class="res-stat-val" id="res-punched">0<small> 人</small></div>
              <div class="res-stat-label">揍飛路人</div>
            </div>
          </div>

          <div class="res-cause" id="res-cause"></div>

          <div class="rank-box">
            <div class="rank-kicker">你的捷運擠車類型</div>
            <div class="rank-title" id="rank-title">佛系目送車尾型</div>
            <div class="rank-comment" id="rank-comment"></div>
          </div>

          <div class="res-next-hint" id="res-next-hint"></div>
          <div class="res-best-line" id="res-best-line"></div>

          <button type="button" class="btn-gold" id="btn-retry">再衝下一班</button>

          <div class="sub-btn-row">
            <button type="button" class="btn-lavender" id="btn-share">複製戰績</button>
            <button type="button" class="btn-lavender" id="btn-back-title">回標題</button>
            <a class="btn-lavender" href="${portalHref}">回大廳</a>
          </div>
        </div>
      </section>

      <div class="mrt-toast" id="mrt-toast"></div>
    `;

    this.btnPortalEl = document.getElementById('btn-portal') as HTMLAnchorElement;
    this.bestBadgeEl = document.getElementById('best-badge')!;
    this.dodgedPillEl = document.getElementById('dodged-pill')!;
    this.dodgedValEl = document.getElementById('dodged-val')!;
    this.punchedPillEl = document.getElementById('punched-pill')!;
    this.punchedValEl = document.getElementById('punched-val')!;
    this.btnPunchEl = document.getElementById('btn-punch') as HTMLButtonElement;
    this.punchCdMaskEl = document.getElementById('punch-cd-mask')!;
    this.comicPopLayerEl = document.getElementById('comic-pop-layer')!;
    this.topClockEl = document.getElementById('top-clock')!;
    this.btnMuteEl = document.getElementById('btn-mute') as HTMLButtonElement;
    this.btnPauseEl = document.getElementById('btn-pause') as HTMLButtonElement;
    this.dangerVignetteEl = document.getElementById('danger-vignette')!;
    this.playGuideEl = document.getElementById('play-guide')!;
    this.loseLineHintEl = document.getElementById('lose-line-hint')!;
    this.pushUpAnchorEl = document.getElementById('push-up-anchor')!;
    this.titleOverlayEl = document.getElementById('title-overlay')!;
    this.pauseOverlayEl = document.getElementById('pause-overlay')!;
    this.resultOverlayEl = document.getElementById('result-overlay')!;
    this.culpritBubbleEl = document.getElementById('culprit-bubble')!;
    this.toastEl = document.getElementById('mrt-toast')!;

    this.bestRibbonEl = document.getElementById('best-ribbon')!;
    this.resClockEl = document.getElementById('res-clock')!;
    this.resHeadlineEl = document.getElementById('res-headline')!;
    this.resTimeEl = document.getElementById('res-time')!;
    this.resDodgedEl = document.getElementById('res-dodged')!;
    this.resPunchedEl = document.getElementById('res-punched')!;
    this.resCauseEl = document.getElementById('res-cause')!;
    this.rankTitleEl = document.getElementById('rank-title')!;
    this.rankCommentEl = document.getElementById('rank-comment')!;
    this.resNextHintEl = document.getElementById('res-next-hint')!;
    this.resBestLineEl = document.getElementById('res-best-line')!;
  }

  private bindInputs(): void {
    document.getElementById('btn-start')!.addEventListener('click', () => this.startGame());
    document.getElementById('btn-retry')!.addEventListener('click', () => this.startGame());
    document.getElementById('btn-resume')!.addEventListener('click', () => this.resumeGame());
    document.getElementById('btn-pause-restart')!.addEventListener('click', () => this.startGame());
    document.getElementById('btn-pause-title')!.addEventListener('click', () => this.goTitle());
    document.getElementById('btn-back-title')!.addEventListener('click', () => this.goTitle());
    document.getElementById('btn-share')!.addEventListener('click', () => void this.copyShare());
    this.btnPunchEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.handlePunch();
    });

    this.btnPauseEl.addEventListener('click', () => {
      if (this.sim.status === 'playing') this.pauseGame();
      else if (this.sim.status === 'paused') this.resumeGame();
    });

    this.btnMuteEl.addEventListener('click', () => {
      this.sound.unlock();
      const muted = this.sound.toggleMute();
      this.btnMuteEl.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
    });

    // Keyboard: Arrow keys + WASD + Space/Enter quick start/retry + Esc/P pause
    window.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        this.input.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        this.input.right = true;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.input.up = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.input.down = true;
      } else if (
        (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyZ' || e.code === 'KeyF') &&
        this.sim.status === 'playing'
      ) {
        e.preventDefault();
        if (!e.repeat) this.handlePunch();
      } else if ((e.code === 'Space' || e.code === 'Enter') && (this.sim.status === 'title' || (this.sim.status === 'over' && this.resultShown))) {
        e.preventDefault();
        this.startGame();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.sim.status === 'playing') this.pauseGame();
        else if (this.sim.status === 'paused') this.resumeGame();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.input.left = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.input.right = false;
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') this.input.up = false;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.input.down = false;
    });

    window.addEventListener('blur', () => {
      this.clearInputs();
      if (this.sim.status === 'playing') this.pauseGame();
    });

    // Pointer/Touch direct drag steering (1:1 neochi "ドラッグでも" feel!)
    const canvas = this.stageEl;
    canvas.addEventListener('pointerdown', (e) => {
      if (this.sim.status !== 'playing') return;
      this.pointerActive = true;
      this.pointerId = e.pointerId;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.pointerActive || e.pointerId !== this.pointerId || this.sim.status !== 'playing') return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      const scale = Math.max(18, Math.min(window.innerWidth, window.innerHeight) * 0.032);
      this.input.dragDx = Math.max(-1.4, Math.min(1.4, this.input.dragDx * 0.35 + (dx / scale) * 1.15));
      this.input.dragDz = Math.max(-1.4, Math.min(1.4, this.input.dragDz * 0.35 + (dy / scale) * 1.15));
    });

    const endDrag = (e: PointerEvent) => {
      if (e.pointerId !== this.pointerId) return;
      this.pointerActive = false;
      this.pointerId = -1;
      this.input.dragDx = 0;
      this.input.dragDz = 0;
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
  }

  private clearInputs(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.up = false;
    this.input.down = false;
    this.input.dragDx = 0;
    this.input.dragDz = 0;
    this.pointerActive = false;
  }

  startGame(): void {
    if (this.resultDelayTimer !== null) {
      clearTimeout(this.resultDelayTimer);
      this.resultDelayTimer = null;
    }
    this.clearInputs();
    this.resultShown = false;
    this.isNewRecord = false;
    this.sound.playMrtStartChime();
    this.sound.startBgm();
    this.sim.start();

    this.titleOverlayEl.classList.add('hidden');
    this.pauseOverlayEl.classList.add('hidden');
    this.resultOverlayEl.classList.add('hidden');
    this.culpritBubbleEl.classList.remove('visible');

    this.btnPortalEl.classList.add('hidden');
    this.bestBadgeEl.classList.add('hidden');
    this.dodgedPillEl.classList.remove('hidden');
    this.punchedPillEl.classList.remove('hidden');
    this.btnPunchEl.classList.remove('hidden');
    this.topClockEl.classList.remove('hidden');
    this.btnMuteEl.classList.add('hidden');
    this.btnPauseEl.classList.remove('hidden');
    this.comicPopLayerEl.innerHTML = '';
    this.hitstopTimer = 0;
  }

  handlePunch(): void {
    const events = this.sim.triggerPunch();
    if (!events.length) return;
    for (const ev of events) {
      if (ev.type === 'punch_hit') {
        const hits = ev.hitCount ?? 1;
        this.sound.playPunchHit(hits);
        this.scene.spawnPunchImpact(ev.x ?? this.sim.player.x, ev.z ?? this.sim.player.z - 0.8, hits);
        this.hitstopTimer = hits >= 2 ? 0.055 : 0.038;
        const scr = this.scene.projectWorldToScreen(ev.x ?? this.sim.player.x, 1.5, ev.z ?? this.sim.player.z - 0.8);
        const words =
          hits >= 3
            ? ['全壘打！！', '清場神拳！']
            : hits === 2
              ? ['雙殺！', '通通閃開！']
              : ev.koCount === 0
                ? ['震退！', '再補一拳！']
                : ['砰！', '扁飛！', '別擋路！', '讓開啦！'];
        const label = words[Math.floor(Math.random() * words.length)];
        this.spawnComicPop(label, scr.x, scr.y, hits >= 2);
      } else if (ev.type === 'punch_swing') {
        this.sound.playPunchSwing();
      }
    }
  }

  private spawnComicPop(text: string, x: number, y: number, isMulti: boolean): void {
    const el = document.createElement('div');
    el.className = `comic-pop${isMulti ? ' is-multi' : ''}`;
    el.textContent = text;
    el.style.left = `${Math.max(70, Math.min(window.innerWidth - 70, x))}px`;
    el.style.top = `${Math.max(80, Math.min(window.innerHeight - 100, y))}px`;
    this.comicPopLayerEl.appendChild(el);
    window.setTimeout(() => el.remove(), 750);
  }

  pauseGame(): void {
    this.sound.playUiClick();
    this.sim.pause();
    this.clearInputs();
    this.pauseOverlayEl.classList.remove('hidden');
  }

  resumeGame(): void {
    this.sound.playUiClick();
    this.sim.resume();
    this.pauseOverlayEl.classList.add('hidden');
  }

  goTitle(): void {
    if (this.resultDelayTimer !== null) {
      clearTimeout(this.resultDelayTimer);
      this.resultDelayTimer = null;
    }
    this.sound.playUiClick();
    this.sound.stopBgm();
    this.clearInputs();
    this.resultShown = false;
    this.sim.resetToTitle();
    this.syncTitleView();
  }

  private syncTitleView(): void {
    this.titleOverlayEl.classList.remove('hidden');
    this.pauseOverlayEl.classList.add('hidden');
    this.resultOverlayEl.classList.add('hidden');
    this.culpritBubbleEl.classList.remove('visible');
    this.playGuideEl.classList.remove('visible');
    this.loseLineHintEl.classList.remove('visible');
    this.pushUpAnchorEl.classList.remove('visible');
    this.dangerVignetteEl.style.opacity = '0';

    this.btnPortalEl.classList.remove('hidden');
    this.btnMuteEl.classList.remove('hidden');
    this.dodgedPillEl.classList.add('hidden');
    this.punchedPillEl.classList.add('hidden');
    this.btnPunchEl.classList.add('hidden');
    this.topClockEl.classList.add('hidden');
    this.btnPauseEl.classList.add('hidden');

    if (this.bestSec > 0) {
      this.bestBadgeEl.textContent = `🏆 最佳 ${this.bestSec.toFixed(1)} 秒`;
      this.bestBadgeEl.classList.remove('hidden');
    } else {
      this.bestBadgeEl.classList.add('hidden');
    }
  }

  private onGameOver(snap: MrtSnapshot): void {
    this.sound.stopBgm();
    this.sound.playDoorCloseGameOver();
    this.clearInputs();
    this.isNewRecord = this.saveBest(snap.elapsed, snap.dodgedCount);

    this.dodgedPillEl.classList.add('hidden');
    this.punchedPillEl.classList.add('hidden');
    this.btnPunchEl.classList.add('hidden');
    this.topClockEl.classList.add('hidden');
    this.btnPauseEl.classList.add('hidden');
    this.playGuideEl.classList.remove('visible');
    this.loseLineHintEl.classList.remove('visible');
    this.pushUpAnchorEl.classList.remove('visible');

    // Give 0.65s for the hilarious tumble-off-platform animation before switching to the cloud diorama & card!
    this.resultDelayTimer = window.setTimeout(() => {
      if (this.sim.status !== 'over') return;
      this.populateResultCard(this.sim.getSnapshot());
      this.resultOverlayEl.classList.remove('hidden');
      this.culpritBubbleEl.classList.add('visible');
      this.resultShown = true;
    }, 620);
  }

  private populateResultCard(snap: MrtSnapshot): void {
    const culpritSpec = CROWD_SPECS[snap.culpritKind];
    const whole = Math.floor(snap.elapsed);
    const mins = Math.floor(whole / 60);
    const secs = String(whole % 60).padStart(2, '0');
    const hundredths = String(Math.floor((snap.elapsed - whole) * 100)).padStart(2, '0');

    this.bestRibbonEl.classList.toggle('hidden', !this.isNewRecord);
    this.resClockEl.textContent = snap.commuteClockText;
    this.resHeadlineEl.textContent = snap.elapsed >= 60 ? '硬是撐過尖峰！' : '沒擠上車！';
    this.resTimeEl.innerHTML = `${mins}:${secs}<small>.${hundredths}</small>`;
    this.resDodgedEl.innerHTML = `${snap.dodgedCount}<small> 人</small>`;
    this.resPunchedEl.innerHTML = `${snap.punchedCount}<small> 人</small>`;
    this.resCauseEl.textContent = culpritSpec.causeText;
    this.culpritBubbleEl.textContent = culpritSpec.culpritLabel;

    this.rankTitleEl.textContent = snap.rank.title;
    this.rankCommentEl.textContent = snap.rank.comment;
    this.resNextHintEl.textContent = snap.nextRank
      ? `距離下一個稱號「${snap.nextRank.title}」還差 ${snap.nextRank.remainingSec.toFixed(1)} 秒`
      : '恭喜達成最高傳說稱號！台北捷運最強通勤王！';
    this.resBestLineEl.textContent = `個人最佳紀錄：${this.bestSec.toFixed(2)} 秒`;
  }

  private async copyShare(): Promise<void> {
    const snap = this.sim.getSnapshot();
    const culprit = CROWD_SPECS[snap.culpritKind];
    const text = `🚇【搶上捷運】我在早八尖峰硬撐了 ${snap.elapsed.toFixed(2)} 秒、閃過 ${snap.dodgedCount} 位人潮、一拳揍飛 ${snap.punchedCount} 人！稱號：「${snap.rank.title}」（最後${culprit.causeText}）來挑戰我👉 https://jaylooloomi.github.io/vtuber-playbox/games/mrt-dash/`;
    try {
      await navigator.clipboard.writeText(text);
      this.showToast('已複製戰績文案！快貼給朋友挑戰');
    } catch {
      this.showToast('複製失敗，請手動截圖分享戰績！');
    }
  }

  private showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 2200);
  }

  private loop(now: number): void {
    if (document.hidden) {
      this.lastTs = now;
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    const dt = Math.min(0.05, Math.max(0, (now - this.lastTs) / 1000));
    this.lastTs = now;

    // Brief comic hitstop freeze on meaty punch impacts!
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.scene.render(dt * 0.08, this.sim.getSnapshot());
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    // Smoothly decay pointer drag velocity between move events
    if (this.pointerActive) {
      this.input.dragDx *= Math.pow(0.002, dt);
      this.input.dragDz *= Math.pow(0.002, dt);
    }

    const events = this.sim.update(dt, this.input);
    for (const ev of events) {
      if (ev.type === 'bump' && ev.kind) {
        this.sound.playBump(ev.kind);
        this.scene.spawnBumpBurst(ev.x ?? 0, ev.z ?? 0, ev.kind === 'luggage' || ev.kind === 'backpacker');
      } else if (ev.type === 'passed') {
        this.sound.playPassTick();
      } else if (ev.type === 'gameover') {
        this.onGameOver(this.sim.getSnapshot());
      }
    }

    const snap = this.sim.getSnapshot();
    this.scene.render(dt, snap);
    this.syncLiveHud(snap);

    requestAnimationFrame((t) => this.loop(t));
  }

  private syncLiveHud(snap: MrtSnapshot): void {
    if (snap.status === 'playing') {
      this.dodgedValEl.textContent = String(snap.dodgedCount);
      this.punchedValEl.textContent = String(snap.punchedCount);
      this.topClockEl.textContent = formatStopwatch(snap.elapsed);
      this.dangerVignetteEl.style.opacity = String(Math.min(1, snap.dangerRatio * 1.15));

      // Update Punch button cooldown sweep
      const cd = snap.player.punchCooldown;
      const cdMax = Math.max(0.1, snap.player.punchCooldownMax);
      const cooling = cd > 0.01;
      this.btnPunchEl.classList.toggle('is-cooling', cooling);
      this.punchCdMaskEl.style.height = cooling ? `${Math.min(100, (cd / cdMax) * 100).toFixed(1)}%` : '0%';

      const showGuide = snap.elapsed < 3.6;
      this.playGuideEl.classList.toggle('visible', showGuide);
      this.loseLineHintEl.classList.toggle('visible', snap.elapsed < 5.5 || snap.inDangerZone);

      const anchors = this.scene.getScreenAnchors(snap);
      if (snap.inDangerZone && anchors.heroScreen) {
        this.pushUpAnchorEl.style.left = `${anchors.heroScreen.x}px`;
        this.pushUpAnchorEl.style.top = `${Math.max(76, anchors.heroScreen.y - 10)}px`;
        this.pushUpAnchorEl.classList.add('visible');
      } else {
        this.pushUpAnchorEl.classList.remove('visible');
      }
    } else if (snap.status === 'over' && this.resultShown) {
      this.dangerVignetteEl.style.opacity = '0';
      const anchors = this.scene.getScreenAnchors(snap);
      if (anchors.culpritScreen) {
        this.culpritBubbleEl.style.left = `${anchors.culpritScreen.x}px`;
        this.culpritBubbleEl.style.top = `${Math.max(46, anchors.culpritScreen.y - 8)}px`;
      }
    }
  }
}

new MrtDashApp();
