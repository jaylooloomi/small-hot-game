import { DIFFICULTY, MODES, QUALITY, STORAGE_KEY } from './config.js';
import { BOT_DIFFICULTY } from './ai.js';

const $ = (id) => document.getElementById(id);
const PLAYERS = {
  solo: { label: '1P · 單人', desc: '單人限時衝分 · 突破自己的極限' },
  bot: { label: '1P vs 電腦', desc: '單人挑戰 AI 電腦蛇 · 可選簡單／中等／困難，支援 WASD 或方向鍵' },
  versus: { label: '2P · 雙人對戰', desc: '同畫面雙人搶吃搶分 · 90 秒後分數高者獲勝，可平手' },
};
const MODE_DESC = {
  classic: '實心邊界 · 純粹反射神經',
  wrap: '穿越邊界 · 流動走位',
  zen: '無水晶障礙 · 自在奔馳',
};

export class UI {
  constructor(handlers) {
    this.h = handlers;
    this.el = {
      hud: $('hud'), hint: $('hint'), toast: $('toast'), countdown: $('countdown'),
      spinBanner: $('spin-banner'), spinTitle: $('spin-title'), spinSub: $('spin-sub'),
      spinBarFill: $('spin-bar-fill'), spinAngleBadge: $('spin-angle-badge'),
      score: $('score'), score2: $('score2'), best: $('best'), p1Label: $('p1-label'),
      comboWrap: $('combo-wrap'), comboX: $('combo-x'), comboFill: $('combo-fill'),
      length: $('length'), speed: $('speed'), time: $('time'),
      vTime: $('v-time'), vLength: $('v-length'), vSpeed: $('v-speed'), vFood: $('v-food'),
      p2Chain: $('p2-chain'),
      energySolo: $('energy-fill'), energyBarSolo: $('energy-bar-solo'),
      energyP1: $('energy-fill-p1'), energyBarP1: $('energy-bar-p1'),
      energyP2: $('energy-fill-p2'), energyBarP2: $('energy-bar-p2'),
      bladeP1: $('blade-p1'), bladeStateP1: $('blade-state-p1'), bladeFillP1: $('blade-fill-p1'),
      bladeP2: $('blade-p2'), bladeStateP2: $('blade-state-p2'), bladeFillP2: $('blade-fill-p2'),
      vsP2Tag: $('vs-p2-tag'), p2ScoreLabel: $('p2-score-label'),
      p2EnergyLabel: $('p2-energy-label'), p2BladeLabel: $('p2-blade-label'),
      ctrlP2Box: $('ctrl-p2-box'),
      vFinalP2Label: $('v-final-p2-label'), vFinalL2Label: $('v-final-l2-label'),
      btnCamera: $('btn-camera'), btnAudio: $('btn-audio'), btnPause: $('btn-pause'),
      menu: $('menu'), pause: $('pause'), over: $('over'),
      playerChips: $('player-chips'), playerDesc: $('player-desc'),
      botDiffChips: $('bot-diff-chips'), botDiffDesc: $('bot-diff-desc'),
      modeChips: $('mode-chips'), modeDesc: $('mode-desc'),
      diffChips: $('diff-chips'), qualChips: $('qual-chips'),
      cause: $('cause'), overTitle: $('over-title'), retryLabel: $('retry-label'),
      recordBadge: $('record-badge'),
      finalScore: $('final-score'), finalLength: $('final-length'),
      finalCombo: $('final-combo'), finalTime: $('final-time'), finalBest: $('final-best'),
      winnerTag: $('winner-tag'), vFinalP1: $('v-final-p1'), vFinalP2: $('v-final-p2'),
      vFinalTime: $('v-final-time'), vFinalL1: $('v-final-l1'), vFinalL2: $('v-final-l2'),
      vFinalCrashes: $('v-final-crashes'), finalBestV: $('final-best-v'),
    };

    this.store = this.loadStore();
    this.players = PLAYERS[this.store.players] ? this.store.players : 'bot';
    this.botDiff = BOT_DIFFICULTY[this.store.botDiff] ? this.store.botDiff : 'medium';
    this.mode = this.store.mode || 'classic';
    this.diff = this.store.diff || 'standard';
    this.quality = window.innerWidth < 760 ? 'performance' : 'medium';
    this.displayScores = [0, 0];
    this.toastTimer = null;

    this.buildChips();
    this.bind();
    this.refreshBest();
    this.applyPlayerMode();
  }

  loadStore() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); }
    catch { return {}; }
  }

  saveStore() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.store)); }
    catch { /* ignore */ }
  }

  get versus() { return this.players === 'versus' || this.players === 'bot'; }
  get isBotMatch() { return this.players === 'bot'; }
  get activeBotDiff() { return this.isBotMatch ? this.botDiff : null; }

  refreshBest() {
    const best = (this.store.best || 0).toLocaleString();
    this.el.best.textContent = best;
    this.el.finalBest.textContent = best;
    this.el.finalBestV.textContent = best;
  }

  applyPlayerMode() {
    const botLabel = BOT_DIFFICULTY[this.botDiff].label;
    document.body.classList.toggle('versus', this.versus);
    document.body.classList.toggle('bot-match', this.isBotMatch);
    this.el.p1Label.textContent = this.versus ? 'P1 · 青色' : '分數';
    this.el.playerDesc.textContent = PLAYERS[this.players].desc;
    if (this.el.botDiffDesc) {
      this.el.botDiffDesc.textContent = BOT_DIFFICULTY[this.botDiff].desc;
    }
    if (this.el.vsP2Tag) this.el.vsP2Tag.textContent = this.isBotMatch ? `AI·${botLabel}` : 'P2';
    if (this.el.p2ScoreLabel) this.el.p2ScoreLabel.textContent = this.isBotMatch ? `電腦（${botLabel}）分數` : 'P2 分數';
    if (this.el.p2EnergyLabel) {
      this.el.p2EnergyLabel.innerHTML = this.isBotMatch ? '電腦超頻 <span>AUTO</span>' : 'P2 超頻 <kbd>空白鍵</kbd>';
    }
    if (this.el.p2BladeLabel) {
      this.el.p2BladeLabel.innerHTML = this.isBotMatch ? '⚔ 電腦刀光' : '⚔ 刀光 <kbd>/</kbd>';
    }
    if (this.el.vFinalP2Label) {
      this.el.vFinalP2Label.textContent = this.isBotMatch ? `電腦 · ${botLabel}` : 'P2 · 洋紅';
    }
    if (this.el.vFinalL2Label) {
      this.el.vFinalL2Label.textContent = this.isBotMatch ? '電腦長度' : 'P2 長度';
    }
    if (this.el.ctrlP2Box) {
      this.el.ctrlP2Box.innerHTML = this.isBotMatch
        ? `<span class="ctrl-p2">電腦 · ${botLabel} AI</span><span>自動操控洋紅蛇搶分與施放刀光 · P1 亦可用方向鍵與空白鍵</span>`
        : '<span class="ctrl-p2">P2 · 洋紅</span><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd><kbd>空白</kbd><kbd class="kbd-blade">/</kbd><span>轉向 / 超頻 / ⚔ 刀光 (或 Enter)</span>';
    }
    this.el.hint.innerHTML = this.isBotMatch
      ? `<span><b class="p1-c">P1</b> WASD / ↑↓←→ · SHIFT / 空白 加速 · <kbd class="kbd-blade">E</kbd> ⚔刀光</span><span><b class="p2-c">電腦 (${botLabel})</b> AI 對戰中</span><span><kbd>C</kbd> 視角</span><span><kbd>P</kbd> 暫停</span>`
      : this.versus
        ? '<span><b class="p1-c">P1</b> WASD · SHIFT 加速 · <kbd class="kbd-blade">E</kbd> ⚔刀光</span><span><b class="p2-c">P2</b> 方向鍵 · 空白 加速 · <kbd class="kbd-blade">/</kbd> ⚔刀光</span><span><kbd>C</kbd> 視角</span><span><kbd>P</kbd> 暫停</span>'
        : '<span><kbd>WASD</kbd> / <kbd>↑↓←→</kbd> 轉向</span><span><kbd>SHIFT</kbd> 超頻</span><span><kbd class="kbd-blade">E</kbd> ⚔刀光</span><span><kbd>C</kbd> 視角</span>';
  }

  buildChips() {
    const make = (container, dict, current, onPick) => {
      container.innerHTML = '';
      for (const [key, def] of Object.entries(dict)) {
        const b = document.createElement('button');
        b.className = 'chip' + (key === current ? ' active' : '');
        b.textContent = def.label;
        b.addEventListener('click', () => {
          onPick(key);
          for (const c of container.children) c.classList.remove('active');
          b.classList.add('active');
          this.h.onUI?.();
        });
        container.appendChild(b);
      }
    };
    make(this.el.playerChips, PLAYERS, this.players, (k) => {
      this.players = k;
      this.store.players = k;
      this.saveStore();
      this.applyPlayerMode();
      this.h.onPlayerMode?.(this.versus, this.activeBotDiff);
    });
    if (this.el.botDiffChips) {
      make(this.el.botDiffChips, BOT_DIFFICULTY, this.botDiff, (k) => {
        this.botDiff = k;
        this.store.botDiff = k;
        this.saveStore();
        this.applyPlayerMode();
      });
    }
    make(this.el.modeChips, MODES, this.mode, (k) => {
      this.mode = k;
      this.store.mode = k;
      this.saveStore();
      this.el.modeDesc.textContent = MODE_DESC[k] || MODES[k].subtitle;
    });
    make(this.el.diffChips, DIFFICULTY, this.diff, (k) => {
      this.diff = k;
      this.store.diff = k;
      this.saveStore();
    });
    make(this.el.qualChips, QUALITY, this.quality, (k) => {
      this.quality = k;
      this.store.quality = k;
      this.saveStore();
      this.h.onQuality?.(k, true);
    });
    this.el.modeDesc.textContent = MODE_DESC[this.mode] || MODES[this.mode].subtitle;
  }

  bind() {
    $('btn-start').addEventListener('click', () =>
      this.h.onStart?.(this.mode, this.diff, this.versus, this.activeBotDiff)
    );
    $('btn-retry').addEventListener('click', () => this.h.onRestart?.());
    $('btn-resume').addEventListener('click', () => this.h.onResume?.());
    $('btn-pause-restart').addEventListener('click', () => this.h.onRestart?.());
    $('btn-pause-menu').addEventListener('click', () => this.h.onMenu?.());
    $('btn-over-menu').addEventListener('click', () => this.h.onMenu?.());
    this.el.btnPause.addEventListener('click', () => this.h.onPauseToggle?.());
    this.el.btnAudio.addEventListener('click', () => this.h.onAudioToggle?.());
    this.el.btnCamera.addEventListener('click', () => this.h.onCameraToggle?.());

    for (const b of document.querySelectorAll('#mobile-pad [data-dir]')) {
      const dir = b.dataset.dir;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.h.onDirection?.(dir, 0); });
    }
    const boost = $('pad-boost');
    boost.addEventListener('pointerdown', (e) => { e.preventDefault(); this.h.onBoost?.(true, 0); });
    boost.addEventListener('pointerup', () => this.h.onBoost?.(false, 0));
    boost.addEventListener('pointercancel', () => this.h.onBoost?.(false, 0));
    boost.addEventListener('pointerleave', () => this.h.onBoost?.(false, 0));
    const bladeBtn = $('pad-blade');
    if (bladeBtn) {
      bladeBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); this.h.onBlade?.(0); });
    }
  }

  showMenu() {
    this.applyPlayerMode();
    this.el.menu.classList.remove('hidden');
    this.el.pause.classList.add('hidden');
    this.el.over.classList.add('hidden');
    this.el.countdown.classList.add('hidden');
    if (this.el.spinBanner) this.el.spinBanner.classList.add('hidden');
    if (this.el.spinAngleBadge) this.el.spinAngleBadge.classList.add('hidden');
    this.el.hud.classList.remove('active');
    this.el.hint.classList.remove('active');
  }

  showPlaying() {
    this.applyPlayerMode();
    this.el.menu.classList.add('hidden');
    this.el.pause.classList.add('hidden');
    this.el.over.classList.add('hidden');
    this.el.hud.classList.add('active');
    this.el.hint.classList.add('active');
    this.displayScores = [0, 0];
  }

  setCountdown(value) {
    if (value === null) {
      this.el.countdown.classList.add('hidden');
    } else {
      this.el.countdown.textContent = value > 0 ? String(Math.ceil(value)) : '開始！';
      this.el.countdown.classList.remove('hidden');
    }
  }

  showPause() {
    this.el.pause.classList.remove('hidden');
    this.el.hint.classList.remove('active');
  }

  hidePause() {
    this.el.pause.classList.add('hidden');
    this.el.hint.classList.add('active');
  }

  showOver(game) {
    const bestScore = Math.max(...game.players.map((p) => p.score));
    const isRecord = bestScore > (this.store.best || 0);
    if (isRecord) {
      this.store.best = bestScore;
      this.saveStore();
    }
    this.refreshBest();
    this.applyPlayerMode();
    this.setCountdown(null);

    if (game.versus) {
      const p1 = game.players[0];
      const p2 = game.players[1];
      const p2Name = game.isBotMatch
        ? `電腦（${BOT_DIFFICULTY[game.botDiff]?.label || '中等'}）`
        : 'P2';
      this.el.overTitle.textContent = game.isBotMatch ? '人機對戰結束' : '對戰結束';
      this.el.retryLabel.textContent = '再來一局';
      this.el.cause.textContent = '90 秒分數決勝';
      this.el.winnerTag.textContent =
        game.winner === 'draw' ? '平手' : game.winner === 0 ? 'P1 獲勝' : `${p2Name} 獲勝`;
      this.el.winnerTag.className = 'winner-tag' + (game.winner === 1 ? ' p2' : game.winner === 'draw' ? ' draw' : '');
      this.el.vFinalP1.textContent = p1.score.toLocaleString();
      this.el.vFinalP2.textContent = p2.score.toLocaleString();
      this.el.vFinalL1.textContent = String(p1.cells.length || 0).padStart(2, '0');
      this.el.vFinalL2.textContent = String(p2.cells.length || 0).padStart(2, '0');
      this.el.vFinalCrashes.textContent = `${p1.crashes} : ${p2.crashes}`;
      this.el.recordBadge.classList.add('hidden');
    } else {
      const p = game.players[0];
      this.el.overTitle.textContent = '時間到';
      this.el.retryLabel.textContent = '再來一局';
      this.el.cause.textContent = '90 秒衝分結算';
      this.el.recordBadge.classList.toggle('hidden', !isRecord);
      this.el.finalScore.textContent = p.score.toLocaleString();
      this.el.finalLength.textContent = String(p.cells.length || 0).padStart(2, '0');
      this.el.finalCombo.textContent = '×' + (1 + Math.max(0, p.maxCombo - 1) * 0.25).toFixed(2);
      this.el.finalTime.textContent = formatTime(90);
    }
    this.el.over.classList.remove('hidden');
    this.el.hint.classList.remove('active');
  }

  setQuality(key) {
    this.quality = key;
    for (const c of this.el.qualChips.children) c.classList.toggle('active', c.textContent === QUALITY[key].label);
    this.toast('效能自動調整 · ' + QUALITY[key].label, 1400);
  }

  setMuted(m) {
    this.el.btnAudio.textContent = m ? '✕' : '♪';
    this.el.btnAudio.classList.toggle('off', m);
  }

  setCamera(mode) {
    const labels = { dynamic: '視角 · 2.5D 立體', tactical: '視角 · 俯視', orbit: '視角 · 自由 3D' };
    this.el.btnCamera.textContent = labels[mode] || '視角';
  }

  toast(text, ms = 1400) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), ms);
  }

  update(game, dt) {
    const p1 = game.players[0];
    const p2 = game.players[1];
    this.displayScores[0] += (p1.score - this.displayScores[0]) * Math.min(1, dt * 12);
    this.el.score.textContent = Math.round(this.displayScores[0]).toLocaleString();
    const p1Mult = 1 + Math.max(0, p1.combo - 1) * 0.25;
    const remaining = formatTime(Math.ceil(game.remaining));
    const urgent = game.remaining <= 10;
    this.el.vTime.classList.toggle('urgent', urgent);
    this.el.time.classList.toggle('urgent', urgent);

    const updateBladeHud = (p, box, stateEl, fillEl) => {
      if (!box || !stateEl || !fillEl || !p) return;
      const active = p.bladeTimer > 0;
      const ready = p.bladeCharges > 0 && !active;
      box.classList.toggle('ready', ready);
      box.classList.toggle('active', active);
      box.classList.toggle('spent', !ready && !active);
      if (active) {
        stateEl.textContent = `發動 ${p.bladeTimer.toFixed(1)}s`;
        fillEl.style.width = `${Math.min(100, (p.bladeTimer / 3.5) * 100).toFixed(1)}%`;
      } else if (ready) {
        stateEl.textContent = `就緒 ×${p.bladeCharges}`;
        fillEl.style.width = '100%';
      } else {
        stateEl.textContent = '已使用';
        fillEl.style.width = '0%';
      }
    };
    updateBladeHud(p1, this.el.bladeP1, this.el.bladeStateP1, this.el.bladeFillP1);
    if (game.versus && p2) {
      updateBladeHud(p2, this.el.bladeP2, this.el.bladeStateP2, this.el.bladeFillP2);
    }

    // Whole-table spin banner + 0.5s reaction countdown & persistent rotation angle pill
    const totalDeg = ((game.tableTurns % 4) + 4) % 4 * 90;
    if (this.el.spinAngleBadge) {
      const showPill = game.status === 'playing' && totalDeg !== 0;
      this.el.spinAngleBadge.classList.toggle('hidden', !showPill);
      if (showPill) this.el.spinAngleBadge.textContent = `🌀 桌面 ${totalDeg}°`;
    }
    if (this.el.spinBanner) {
      const spinning = game.status === 'playing' && game.spinPhase === 'spinning';
      const reacting = game.status === 'playing' && game.spinPhase === 'reacting';
      this.el.spinBanner.classList.toggle('hidden', !spinning && !reacting);
      this.el.spinBanner.classList.toggle('reacting', reacting);
      if (spinning) {
        const pct = Math.min(100, (game.spinAnimElapsed / Math.max(0.01, game.spinAnimDuration)) * 100);
        this.el.spinTitle.textContent = `🌀 整桌旋轉 ${game.spinDeltaDeg}°！`;
        this.el.spinSub.textContent = '方向即將反轉，轉完給 0.5 秒反應時間！';
        this.el.spinBarFill.style.width = `${pct.toFixed(1)}%`;
      } else if (reacting) {
        const dirHintMap = {
          0: 'W / ↑ 回歸「畫面上」',
          90: 'W / ↑ 現在往「畫面右」→',
          180: 'W / ↑ 現在往「畫面下」↓',
          270: 'W / ↑ 現在往「畫面左」←',
        };
        const pct = Math.min(100, (game.spinReactionTimer / 0.5) * 100);
        this.el.spinTitle.textContent = `⚡ 準備接管！${game.spinReactionTimer.toFixed(1)}s`;
        this.el.spinSub.textContent = `${dirHintMap[totalDeg] || ''}（可先按方向鍵預轉）`;
        this.el.spinBarFill.style.width = `${pct.toFixed(1)}%`;
      }
    }

    if (game.versus && p2) {
      this.displayScores[1] += (p2.score - this.displayScores[1]) * Math.min(1, dt * 12);
      this.el.score2.textContent = Math.round(this.displayScores[1]).toLocaleString();
      this.el.p2Chain.textContent = p2.alive
        ? '×' + (1 + Math.max(0, p2.combo - 1) * 0.25).toFixed(2)
        : `重生 ${Math.max(0.1, p2.respawnTimer).toFixed(1)}s`;
      this.el.vTime.textContent = remaining;
      this.el.vLength.textContent =
        (p1.alive ? String(p1.cells.length).padStart(2, '0') : '重生')
        + ' : '
        + (p2.alive ? String(p2.cells.length).padStart(2, '0') : '重生');
      this.el.vFood.textContent = String(game.foods.length).padStart(2, '0');
      this.el.energyP1.style.width = (p1.energy * 100).toFixed(1) + '%';
      this.el.energyP2.style.width = (p2.energy * 100).toFixed(1) + '%';
      this.el.energyBarP1.classList.toggle('boosting', p1.boosting);
      this.el.energyBarP2.classList.toggle('boosting', p2.boosting);
    } else {
      this.el.length.textContent = String(p1.cells.length).padStart(2, '0');
      this.el.speed.textContent = (game.diff.baseStep / Math.max(0.03, p1.stepDuration)).toFixed(2);
      this.el.time.textContent = remaining;
      this.el.comboX.textContent = '×' + p1Mult.toFixed(2);
      this.el.comboFill.style.width = (p1.combo > 0 ? Math.min(100, (p1.comboTimer / 4.8) * 100) : 0) + '%';
      this.el.comboWrap.classList.toggle('hot', p1.combo >= 2);
      this.el.energySolo.style.width = (p1.energy * 100).toFixed(1) + '%';
      this.el.energyBarSolo.classList.toggle('boosting', p1.boosting);
    }
  }
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
