import './catBank.css';
import { generateSeed, SeededRng } from '../engine/prng';
import { BankSound } from './audio';
import type { CoinRest } from './choreography';
import { HouseDesign, parseStyle, parseTheme, pickDesign } from './designs';
import { CatBankScene } from './scene3d';
import { Banter, dailySeed, type Mood } from './banter';
import { GreedChallenge } from './challenge';
import { CatBankSimulation, GOOD_OPEN } from './simulation';

const TOTAL_KEY = 'catbank_total';
const BEST_KEY = 'catbank_best';
const HOUSE_KEY = 'catbank_house';
const params = new URLSearchParams(location.search);
/** ?clean=1：OBS 直播用，隱藏所有介面、只留循環畫面 */
const clean = params.get('clean') === '1';
/** ?seed=數字：重現同一串演出 */
const seedParam = Number(params.get('seed'));
const fixedSeed = Number.isFinite(seedParam) && seedParam > 0;
const seed = fixedSeed ? Math.floor(seedParam) : generateSeed();

function readNum(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

function writeNum(key: string, n: number): void {
  try {
    localStorage.setItem(key, String(n));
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
    <div class="cb-stats" id="cb-stats" aria-live="off">
      <span>吃掉 <b id="cb-eaten">0</b></span>
      <span>卡住 <b id="cb-jams">0</b></span>
      <span>累計 <b id="cb-total">0</b></span>
    </div>
    <button class="cb-pill" id="cb-mute" type="button" aria-pressed="false">🔊 聲音</button>
  </header>
  <div class="cb-hud" id="cb-hud" hidden>
    <div class="cb-time"><i id="cb-time-fill"></i><b id="cb-time-text">60</b></div>
    <div class="cb-score"><b id="cb-score">0</b><span id="cb-mult">×1</span></div>
  </div>
  <p class="cb-say" id="cb-say" aria-hidden="true" hidden></p>
  <p class="cb-hint" id="cb-hint" role="status">載入貓貓中…</p>
  <footer class="cb-bottom" id="cb-game" hidden>
    <button class="cb-btn cb-pick" id="cb-safe" type="button" aria-pressed="true"><b>穩拿 1 枚</b><small>不會卡</small></button>
    <button class="cb-btn cb-pick" id="cb-greed" type="button" aria-pressed="false"><b>貪心 2 枚</b><small>分數 ×2，會卡住</small></button>
    <button class="cb-btn cb-poke" id="cb-poke" type="button" hidden>等門打開…</button>
    <button class="cb-btn cb-quit" id="cb-quit" type="button">結束</button>
  </footer>
  <footer class="cb-bottom" id="cb-free">
    <button class="cb-btn cb-start" id="cb-start" type="button">🏆 60 秒貪心挑戰<small id="cb-best"></small></button>
    <button class="cb-btn" id="cb-daily" type="button">📅 今日同題</button>
    <button class="cb-btn cb-auto" id="cb-auto" type="button" aria-pressed="true"></button>
    <button class="cb-btn" id="cb-one" type="button">投 1 枚</button>
    <button class="cb-btn" id="cb-two" type="button">不小心投 2 枚</button>
    <button class="cb-btn" id="cb-house" type="button">換房子</button>
    <button class="cb-btn cb-push" id="cb-push" type="button">👉 伸手推進去</button>
  </footer>
  <section class="cb-result" id="cb-result" role="dialog" aria-modal="true" aria-labelledby="cb-r-title" hidden>
    <h2 id="cb-r-title"></h2>
    <p class="cb-r-score"><b id="cb-r-score">0</b> 分</p>
    <p id="cb-r-best"></p>
    <dl id="cb-r-list"></dl>
    <div class="cb-r-actions">
      <button class="cb-btn cb-start" id="cb-again" type="button">再玩一次</button>
      <button class="cb-btn" id="cb-share" type="button">複製戰績</button>
      <button class="cb-btn" id="cb-leave" type="button">回去看貓</button>
    </div>
  </section>`;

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
let total = readNum(TOTAL_KEY);
let best = readNum(BEST_KEY);
let game: GreedChallenge | null = null;
let greedy = false;
/** 正在玩每日同題時是當天日期，否則為空 */
let daily = '';
let uiKey = '';

function setText(el: HTMLElement, s: string): void {
  if (el.textContent !== s) el.textContent = s;
}

function refreshUi(): void {
  if (game) return refreshGame(game);
  const key = `${sim.phase}|${sim.auto}|${sim.settled}|${sim.stats.eaten}|${sim.stats.jams}`;
  if (key === uiKey) return;
  uiKey = key;
  setText(eatenEl, String(sim.stats.eaten));
  setText(jamsEl, String(sim.stats.jams));
  setText(totalEl, String(total));
  autoBtn.setAttribute('aria-pressed', String(sim.auto));
  setText(autoBtn, sim.auto ? '∞ 自動循環中' : '▶ 開啟自動循環');
  const canFeed = sim.phase === 'idle';
  oneBtn.disabled = twoBtn.disabled = !canFeed;
  pushBtn.hidden = sim.phase !== 'stuck';
  let hint = '';
  if (sim.phase === 'stuck') hint = '兩枚卡住了！點畫面，伸手把它推進去';
  else if (!sim.auto && canFeed) hint = sim.settled ? '點一枚硬幣餵給貓' : '補充硬幣中…';
  setText(hintEl, hint);
  hintEl.hidden = !hint;
}

function refreshGame(g: GreedChallenge): void {
  const stuck = sim.phase === 'stuck';
  const go = stuck && sim.pinch === 0 && sim.doorOpenness >= GOOD_OPEN;
  setText($('cb-time-text'), String(Math.ceil(g.timeLeft)));
  $('cb-time-fill').style.transform = `scaleX(${g.timeLeft / 60})`;
  $('cb-hud').classList.toggle('is-late', g.timeLeft <= 10 && g.state !== 'ready');
  setText($('cb-score'), String(g.score));
  setText($('cb-mult'), `×${g.multiplier}`);
  $('cb-mult').dataset.m = String(g.multiplier);
  $('cb-safe').setAttribute('aria-pressed', String(!greedy));
  $('cb-greed').setAttribute('aria-pressed', String(greedy));
  $('cb-safe').hidden = $('cb-greed').hidden = stuck;
  const poke = $('cb-poke');
  poke.hidden = !stuck;
  poke.classList.toggle('is-go', go);
  setText(poke, sim.pinch > 0 ? '夾到手了！' : go ? '戳！' : '等門打開…');
  const hint =
    g.state === 'ready' ? '點一枚硬幣開始。粉紅幸運幣值 20 分，壓在底下要先挖出來'
    : g.state === 'last' ? '時間到！等貓吃完最後一口'
    : '';
  setText(hintEl, hint);
  hintEl.hidden = !hint;
}

function act(coins?: 1 | 2): void {
  sound.unlock();
  if (game) {
    if (sim.phase === 'stuck') pokeNow(game);
    else feedNow(game, null);
  } else {
    sim.act(coins);
  }
  refreshUi();
}

function pokeNow(g: GreedChallenge): void {
  const r = sim.poke();
  if (r) g.onPoke(r);
}

function feedNow(g: GreedChallenge, pick: CoinRest | null): void {
  if (g.state !== 'ready' && g.state !== 'running') return;
  if (sim.feed(greedy ? 2 : 1, pick)) g.onFeed();
}

function rankOf(score: number): string {
  if (score >= 750) return '招財貓本人';
  if (score >= 450) return '貓掌操盤手';
  if (score >= 250) return '合格鏟屎官';
  if (score >= 100) return '零錢跑腿';
  return '門夾手練習生';
}

async function boot(): Promise<void> {
  const scene = new CatBankScene(stage, design, clean ? 0 : 96);
  await scene.load();

  const resultEl = $('cb-result');
  const popup = (text: string, cls: string): void => {
    const p = scene.doorPoint();
    const el = document.createElement('span');
    el.className = `cb-pop ${cls}`;
    el.textContent = text;
    el.style.left = `${p.x + (Math.random() - 0.5) * 50}px`;
    el.style.top = `${p.y}px`;
    el.addEventListener('animationend', () => el.remove());
    ui.append(el);
  };
  const showMode = (): void => {
    $('cb-hud').hidden = $('cb-game').hidden = !game;
    $('cb-free').hidden = $('cb-stats').hidden = !!game;
    resultEl.hidden = true;
    setText($('cb-best'), best ? `最高 ${best} 分` : '');
    uiKey = '';
    refreshUi();
  };
  const banter = new Banter();
  const sayEl = $('cb-say');
  let sayLeft = 0;
  let quiet = 0;
  const say = (mood: Mood): void => {
    sayEl.textContent = banter.say(mood);
    sayEl.hidden = false;
    sayLeft = 1.5;
    quiet = 0;
  };
  const startGame = (mode: 'free' | 'daily'): void => {
    sound.unlock();
    game?.dispose();
    greedy = false;
    const today = dailySeed(new Date());
    daily = mode === 'daily' ? today.label : '';
    game = new GreedChallenge(sim, daily ? today.seed : undefined);
    showMode();
  };
  const leaveGame = (): void => {
    game?.dispose();
    game = null;
    sim.auto = true;
    showMode();
  };
  const finishGame = (g: GreedChallenge): void => {
    const isBest = g.score > best;
    if (isBest) writeNum(BEST_KEY, (best = g.score));
    sound.finish(isBest);
    if (isBest) scene.burst(60, [0xffd34d, 0xff5fa2, 0x58c4ff, 0x7bd94e]);
    setText($('cb-r-title'), rankOf(g.score));
    setText($('cb-r-score'), String(g.score));
    setText($('cb-r-best'), isBest ? '新紀錄！' : `最高紀錄 ${best} 分，還差 ${best - g.score} 分`);
    $('cb-r-list').innerHTML = [
      ['餵了', `${sim.stats.eaten} 枚`], ['最長連擊', g.bestStreak], ['完美戳入', g.perfects], ['夾到手', `${g.pinches} 次`],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    setText($('cb-share'), '複製戰績');
    $('cb-game').hidden = true;
    resultEl.hidden = false;
    // 最後一秒還在狂點的人，不該誤觸「再玩一次」
    resultEl.classList.add('is-locked');
    setTimeout(() => {
      resultEl.classList.remove('is-locked');
      if (!resultEl.hidden) $('cb-again').focus();
    }, 600);
  };
  $('cb-start').addEventListener('click', () => startGame('free'));
  $('cb-daily').addEventListener('click', () => startGame('daily'));
  $('cb-again').addEventListener('click', () => startGame(daily ? 'daily' : 'free'));
  $('cb-quit').addEventListener('click', leaveGame);
  $('cb-leave').addEventListener('click', leaveGame);
  $('cb-poke').addEventListener('pointerdown', () => act());
  // 鍵盤按下按鈕時只有 click（detail 為 0），滑鼠與觸控已由 pointerdown 處理
  $('cb-poke').addEventListener('click', (e) => e.detail === 0 && act());
  $('cb-safe').addEventListener('click', () => (greedy = false));
  $('cb-greed').addEventListener('click', () => (greedy = true));
  $('cb-share').addEventListener('click', () => {
    if (!game) return;
    const text = `我在《貓貓存錢屋》${daily ? `${daily} 今日同題` : '60 秒貪心挑戰'}拿到 ${game.score} 分（${rankOf(game.score)}），夾到手 ${game.pinches} 次。換你：${location.origin}${location.pathname}`;
    navigator.clipboard.writeText(text).then(
      () => setText($('cb-share'), '已複製'),
      () => setText($('cb-share'), '無法複製')
    );
  });

  stage.addEventListener('pointerdown', (e) => {
    if (sim.phase === 'stuck') return act();
    const pick = scene.pickCoin(sim, e.clientX, e.clientY);
    if (game) {
      sound.unlock();
      // 挑戰中點空白處不算，避免手滑餵錯
      if (pick) feedNow(game, pick);
      return refreshUi();
    }
    if (!pick || sim.auto) return act();
    sound.unlock();
    sim.feed(1, pick);
    refreshUi();
  });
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
    if (game && (e.key === '1' || e.key === '2')) greedy = e.key === '2';
    // 焦點在按鈕上時，空白鍵交給按鈕自己處理，避免一次觸發兩個動作
    if (e.code !== 'Space' || e.repeat || (e.target as HTMLElement).closest?.('button, a')) return;
    e.preventDefault();
    if (resultEl.hidden) act();
  });
  window.addEventListener('resize', () => scene.resize());

  showMode();
  document.body.classList.add('is-ready');
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    sim.step(dt);
    for (const e of sim.drainEvents()) {
      sound.play(e);
      if (e === 'clink') writeNum(TOTAL_KEY, ++total);
      if (e === 'jam') {
        scene.jolt(0.05);
        if (Math.random() < 0.5) say('jam');
      }
      if (e === 'pop') scene.burst(14, [0xffd34d, 0xffffff]);
    }
    if (game) {
      const before = Math.ceil(game.timeLeft);
      game.step(dt);
      const now2 = Math.ceil(game.timeLeft);
      if (now2 !== before && now2 <= 10 && now2 > 0) sound.tick();
      if (now2 !== before && now2 === 10) say('late');
      if (game.state === 'ready' || game.state === 'running') {
        quiet = sim.phase === 'idle' ? quiet + dt : 0;
        if (quiet > 5) say('bored');
      }
      for (const n of game.drainNotes()) {
        if (n.type === 'score') {
          popup(`+${n.points}`, n.kind === 'lucky' ? 'is-lucky' : '');
          sound.streak(game.streak);
          if (n.kind === 'lucky') {
            scene.burst(40, [0xff5fa2, 0xffd34d, 0xffffff]);
            say('lucky');
          } else if (game.streak === 8) {
            say('fever');
          }
        } else if (n.type === 'perfect') {
          popup(`完美 +${n.points}`, 'is-perfect');
          sound.perfect();
          scene.burst(22, [0x7bd94e, 0xffd34d]);
          scene.react('wow');
          if (Math.random() < 0.4) say('perfect');
        } else if (n.type === 'pinch') {
          popup(`好痛！−${n.seconds} 秒`, 'is-pinch');
          sound.pinch();
          scene.jolt(0.14);
          scene.react('laugh');
          say('pinch');
          if (navigator.vibrate) navigator.vibrate(90);
        } else {
          finishGame(game);
        }
      }
    }
    refreshUi();
    scene.update(sim, dt);
    if (sayLeft > 0) {
      const at = scene.doorPoint();
      sayEl.style.left = `${at.x}px`;
      sayEl.style.top = `${at.y}px`;
      sayLeft -= dt;
      if (sayLeft <= 0 || !resultEl.hidden) sayEl.hidden = true;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot().catch((err: unknown) => {
  console.error(err);
  hintEl.hidden = false;
  hintEl.textContent = '3D 畫面載入失敗，請確認瀏覽器支援 WebGL2 後重新整理。';
});
