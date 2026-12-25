import './style.css';
import { QualityTier, Scene01Studio, SceneMetrics } from './scene/Scene01Studio';

const stage = document.getElementById('stage-container');
const ui = document.getElementById('ui-layer');
if (!stage || !ui) {
  throw new Error('Missing #stage-container or #ui-layer');
}

const params = new URLSearchParams(window.location.search);
const showDebugInitial = params.get('debug') === '1';
const qualityParam = params.get('quality') as QualityTier | null;

ui.innerHTML = `
  <div class="loading-veil" id="loading-veil">
    <div class="spinner"></div>
    <div>載入寫實 3D 場景與骨骼模型中…</div>
  </div>

  <header class="hud-top">
    <div class="hud-pill" id="hud-timer" aria-label="Countdown Timer">
      <svg class="clock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5"></circle>
        <polyline points="12 7 12 12 15.5 14"></polyline>
      </svg>
      <span>01:00</span>
    </div>
    <div class="hud-pill" id="hud-score" aria-label="Total Damage">NT$0</div>
  </header>

  <aside class="debug-panel ${showDebugInitial ? 'visible' : ''}" id="debug-panel">
    <div id="debug-stats">Loading metrics...</div>
    <div class="debug-tier-row">
      <button type="button" class="tier-btn" data-tier="high">High</button>
      <button type="button" class="tier-btn" data-tier="medium">Med</button>
      <button type="button" class="tier-btn" data-tier="low">Low</button>
    </div>
  </aside>

  <footer class="hud-bottom">
    <div class="hint-pill" id="hud-hint">按住＝推　放開＝裝乖</div>
  </footer>
`;

const loadingVeil = document.getElementById('loading-veil')!;
const debugPanel = document.getElementById('debug-panel')!;
const debugStats = document.getElementById('debug-stats')!;
const hintPill = document.getElementById('hud-hint')!;
const tierBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.tier-btn'));

const studio = new Scene01Studio(stage, {
  quality: qualityParam ?? undefined,
  onMetrics(m: SceneMetrics) {
    debugStats.innerHTML = [
      `FPS: <b>${m.fps}</b> (${m.frameTimeMs} ms)`,
      `Draw Calls: <b>${m.drawCalls}</b>`,
      `Triangles: <b>${m.triangles.toLocaleString()}</b>`,
      `Geom / Tex: ${m.geometries} / ${m.textures}`,
      `DPR: ${m.pixelRatio} | Tier: ${m.qualityTier}`,
      `JS Heap: ${m.jsHeapMB !== null ? `${m.jsHeapMB} MB` : 'N/A'}`,
    ].join('<br/>');
    tierBtns.forEach((b) => b.classList.toggle('active', b.dataset.tier === m.qualityTier));
  },
});

tierBtns.forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const tier = btn.dataset.tier as QualityTier;
    studio.setQualityTier(tier);
  });
});

// Interactive hold preview (hold screen / mouse / Space -> cat paw reaches toward mug!)
let dismissedHint = false;
const setHold = (holding: boolean) => {
  studio.setPushing(holding);
  if (holding && !dismissedHint) {
    dismissedHint = true;
    hintPill.classList.add('hidden');
  }
};

stage.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  e.preventDefault();
  setHold(true);
});
window.addEventListener('pointerup', () => setHold(false));
window.addEventListener('pointercancel', () => setHold(false));
window.addEventListener('blur', () => setHold(false));

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyD') {
    debugPanel.classList.toggle('visible');
    return;
  }
  if (e.code === 'Space' && !e.repeat) {
    e.preventDefault();
    setHold(true);
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') setHold(false);
});

studio
  .loadAssets()
  .then(() => {
    loadingVeil.classList.add('done');
  })
  .catch((err) => {
    console.error('Failed to load Scene 01 assets:', err);
    loadingVeil.innerHTML = `<div style="color:#fca5a5">資源載入失敗：${String(err)}</div>`;
  });
