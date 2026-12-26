import './catBank.css';
import { generateSeed, SeededRng } from '../engine/prng';
import { BankSound } from './audio';
import { HouseDesign, parseStyle, parseTheme, pickDesign } from './designs';
import { CatBankScene } from './scene3d';
import { CatBankSimulation } from './simulation';

const TOTAL_KEY = 'catbank_total';
const HOUSE_KEY = 'catbank_house';
const params = new URLSearchParams(location.search);
/** ?clean=1：OBS 直播用，隱藏所有介面、只留循環畫面 */
const clean = params.get('clean') === '1';
/** ?seed=數字：重現同一串演出 */
const seedParam = Number(params.get('seed'));
const fixedSeed = Number.isFinite(seedParam) && seedParam > 0;
const seed = fixedSeed ? Math.floor(seedParam) : generateSeed();

function readTotal(): number {
  try {
    return Number(localStorage.getItem(TOTAL_KEY)) || 0;
  } catch {
    return 0;
  }
}

function writeTotal(n: number): void {
  try {
    localStorage.setItem(TOTAL_KEY, String(n));
  } catch {
    // 無痕模式或 OBS 可能禁用儲存，不影響遊玩
  }
}

function lastHouse(): HouseDesign | null {
  try {
    const [s, t] = (localStorage.getItem(HOUSE_KEY) ?? '').split('/');
    const style = parseStyle(s);
    const theme = parseTheme(t);
    return style && theme ? { style, theme } : null;
  } catch {
    return null;
  }
}

function rememberHouse(d: HouseDesign): void {
  try {
    localStorage.setItem(HOUSE_KEY, `${d.style}/${d.theme}`);
  } catch {
    // 不能儲存時仍會隨機，只是無法保證跟上次不同
  }
}

const designRng = new SeededRng(seed ^ 0x5bd1e995);
/** 每次進場都換一棟；指定 seed 時只看 seed，才能重現同一個畫面。?house= 與 ?color= 可固定造型或顏色 */
let design = pickDesign(designRng, fixedSeed ? null : lastHouse());
design = {
  style: parseStyle(params.get('house')) ?? design.style,
  theme: parseTheme(params.get('color')) ?? design.theme,
};
rememberHouse(design);

const stage = document.getElementById('bank-stage')!;
const ui = document.getElementById('bank-ui')!;
if (clean) document.body.classList.add('is-clean');

ui.innerHTML = `
  <header class="cb-top">
    <a class="cb-pill" href="${import.meta.env.BASE_URL}">← 大廳</a>
    <div class="cb-stats" aria-live="off">
      <span>吃掉 <b id="cb-eaten">0</b></span>
      <span>卡住 <b id="cb-jams">0</b></span>
      <span>累計 <b id="cb-total">0</b></span>
    </div>
    <button class="cb-pill" id="cb-mute" type="button" aria-pressed="false">🔊 聲音</button>
  </header>
  <p class="cb-hint" id="cb-hint" role="status">載入貓貓中…</p>
  <footer class="cb-bottom">
    <button class="cb-btn cb-auto" id="cb-auto" type="button" aria-pressed="true"></button>
    <button class="cb-btn" id="cb-one" type="button">投 1 枚</button>
    <button class="cb-btn" id="cb-two" type="button">不小心投 2 枚</button>
    <button class="cb-btn" id="cb-house" type="button">換房子</button>
    <button class="cb-btn cb-push" id="cb-push" type="button">👉 伸手推進去</button>
  </footer>`;

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const eatenEl = $('cb-eaten');
const jamsEl = $('cb-jams');
const totalEl = $('cb-total');
const hintEl = $('cb-hint');
const autoBtn = $<HTMLButtonElement>('cb-auto');
const oneBtn = $<HTMLButtonElement>('cb-one');
const twoBtn = $<HTMLButtonElement>('cb-two');
const pushBtn = $<HTMLButtonElement>('cb-push');
const muteBtn = $<HTMLButtonElement>('cb-mute');

const sim = new CatBankSimulation(seed);
const sound = new BankSound();
const baseTotal = readTotal();
let uiKey = '';

function setText(el: HTMLElement, s: string): void {
  if (el.textContent !== s) el.textContent = s;
}

function refreshUi(): void {
  const key = `${sim.phase}|${sim.auto}|${sim.settled}|${sim.stats.eaten}|${sim.stats.jams}`;
  if (key === uiKey) return;
  uiKey = key;
  setText(eatenEl, String(sim.stats.eaten));
  setText(jamsEl, String(sim.stats.jams));
  setText(totalEl, String(baseTotal + sim.stats.eaten));
  autoBtn.setAttribute('aria-pressed', String(sim.auto));
  setText(autoBtn, sim.auto ? '∞ 自動循環中' : '▶ 開啟自動循環');
  const canFeed = sim.phase === 'idle';
  oneBtn.disabled = twoBtn.disabled = !canFeed;
  pushBtn.hidden = sim.phase !== 'stuck';
  let hint = '';
  if (sim.phase === 'stuck') hint = '兩枚卡住了！點畫面，伸手把它推進去';
  else if (!sim.auto && canFeed) hint = sim.settled ? '點畫面投一枚硬幣' : '補充硬幣中…';
  setText(hintEl, hint);
  hintEl.hidden = !hint;
}

function act(coins?: 1 | 2): void {
  sound.unlock();
  sim.act(coins);
  refreshUi();
}

async function boot(): Promise<void> {
  const scene = new CatBankScene(stage, design);
  await scene.load();

  stage.addEventListener('pointerdown', () => act());
  oneBtn.addEventListener('click', () => act(1));
  twoBtn.addEventListener('click', () => act(2));
  pushBtn.addEventListener('click', () => act());
  $('cb-house').addEventListener('click', () => {
    design = pickDesign(designRng, design);
    rememberHouse(design);
    scene.setHouse(design);
  });
  autoBtn.addEventListener('click', () => {
    sound.unlock();
    sim.auto = !sim.auto;
    refreshUi();
  });
  muteBtn.addEventListener('click', () => {
    sound.unlock();
    sound.setMuted(!sound.muted);
    muteBtn.setAttribute('aria-pressed', String(sound.muted));
    muteBtn.textContent = sound.muted ? '🔇 靜音' : '🔊 聲音';
  });
  // 滑鼠點完按鈕就放掉焦點，否則接著按空白鍵會重複觸發那顆按鈕而不是投幣
  ui.addEventListener('click', (e) => {
    if (e.detail > 0) (e.target as HTMLElement).closest('button')?.blur();
  });
  window.addEventListener('keydown', (e) => {
    // 焦點在按鈕上時，空白鍵交給按鈕自己處理，避免一次觸發兩個動作
    if (e.code !== 'Space' || e.repeat || (e.target as HTMLElement).closest?.('button, a')) return;
    e.preventDefault();
    act();
  });
  window.addEventListener('resize', () => scene.resize());

  document.body.classList.add('is-ready');
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    sim.step(dt);
    for (const e of sim.drainEvents()) {
      sound.play(e);
      if (e === 'clink') writeTotal(baseTotal + sim.stats.eaten);
    }
    refreshUi();
    scene.update(sim, dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot().catch((err: unknown) => {
  console.error(err);
  hintEl.hidden = false;
  hintEl.textContent = '3D 畫面載入失敗，請確認瀏覽器支援 WebGL2 後重新整理。';
});
