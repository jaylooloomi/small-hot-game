import './bubbleRush.css';
import { generateSeed } from '../engine/prng';
import { BubbleAudio } from './audio';
import { BUBBLE_COUNT, BUBBLE_KEYS, LevelKind } from './levels';
import { BubbleScene } from './scene3d';
import { designLook, freshSeed, lookKey } from './houses';
import { BubbleSimulation, GameMode, MAX_LIVES, SimEvent, multiplierFor } from './simulation';

const BEST_LEVEL_KEY = 'pawty_best_bubble';
const BEST_SCORE_KEY = 'pawty_best_bubble_score';
const LAST_LOOK_KEY = 'bubble_rush_last_look';
const MUTE_KEY = 'bubble_rush_muted';

const KIND_TEXT: Record<LevelKind, readonly [string, string]> = {
  classic: ['亮就按', '把亮的泡泡全部按掉'],
  waves: ['連環燈', '按完一組，馬上再亮一組'],
  memory: ['記憶燈', '先記住位置，熄燈後再按'],
  trap: ['小心地雷', '有 ✕ 的不要按'],
  chase: ['追燈', '一次只亮一顆，跟上它'],
  double: ['按兩下', '有兩個點的要按兩次'],
  boss: ['魔王關', '四組連打，過關補一顆心'],
};

const RANKS: readonly (readonly [number, string])[] = [
  [40, '這不是手，是機關槍'], [30, '泡泡看到你會自己凹下去'], [20, '夜市老闆請你不要再來'],
  [12, '手速已超過同桌朋友'], [6, '拇指暖機完成'], [0, '泡泡：就這？'],
];

const q = new URLSearchParams(location.search);
const seedParam = Number(q.get('seed'));

function store(key: string, value?: number): number {
  try {
    if (value !== undefined) localStorage.setItem(key, String(value));
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0; // 無痕模式禁用儲存時照常能玩
  }
}

document.getElementById('bubble-ui')!.innerHTML = `
  <header class="hud">
    <a class="chip back" href="${import.meta.env.BASE_URL}" aria-label="回遊戲大廳">← 大廳</a>
    <div class="stat"><small>關卡</small><b id="h-level">1</b></div>
    <div class="stat"><small>分數</small><b id="h-score">0</b></div>
    <div class="stat lives" id="h-lives"></div>
    <button class="chip" id="b-pause" aria-label="暫停">❚❚</button>
    <div class="timer"><i id="h-time"></i></div>
  </header>
  <div class="banner" id="banner" role="status"><em></em><strong></strong><span></span></div>
  <div class="combo" id="combo"><b></b><span>連擊</span><i></i></div>
  <div class="doors" id="doors" aria-hidden="true" hidden><i></i><i></i><b id="door-name"></b></div>
  <div class="floats" id="floats" aria-hidden="true"></div>
  <section class="title" id="title">
    <div class="logo"><h1>啵啵快手機</h1><p>亮哪顆，按哪顆。每次進場換一間房子。</p></div>
    <div class="menu">
      <button class="big" data-mode="challenge"><b>開始挑戰</b><span>三顆心，看你撐到第幾關</span></button>
      <div class="pair">
        <button data-mode="zen"><b>紓壓模式</b><span>不計時、不會輸</span></button>
        <button data-mode="auto"><b>自動播放</b><span>讓機器自己一直玩</span></button>
      </div>
      <p class="keys">手機直接點，鍵盤用這十顆鍵<br /><kbd>W</kbd><kbd>E</kbd><kbd>R</kbd> <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd> <kbd>Z</kbd><kbd>X</kbd><kbd>C</kbd></p>
    </div>
  </section>
  <section class="sheet" id="sheet" role="dialog" aria-modal="true" hidden>
    <div class="card">
      <p class="tag" id="s-tag"></p><h2 id="s-head"></h2><p class="rank" id="s-rank"></p>
      <dl id="s-stats"></dl>
      <button class="big" id="s-go"><b></b></button>
      <button class="ghost" id="s-home">回主畫面</button>
    </div>
  </section>
  <div class="debug" id="debug" hidden></div>`;

const $ = (id: string): HTMLElement => document.getElementById(id)!;
const el = {
  level: $('h-level'), score: $('h-score'), lives: $('h-lives'), time: $('h-time'), banner: $('banner'), combo: $('combo'),
  floats: $('floats'), title: $('title'), sheet: $('sheet'), doors: $('doors'), doorName: $('door-name'), sheetGo: $('s-go'), debug: $('debug'),
};

const qualityParam = q.get('q');
const scene = new BubbleScene($('bubble-stage'), qualityParam === null ? null : Math.max(0, Math.min(2, Number(qualityParam) || 0)));
const audio = new BubbleAudio();
const sim = new BubbleSimulation();

let seed = 1;
let attract = true;
let paused = false;
let runs = 0;
let lastLook = readLastLook();
let houseName = '';
let lastTick = 99;
let shownScore = 0;
let bannerMs = 0;

audio.setMuted(store(MUTE_KEY) === 1);

function readLastLook(): string {
  try {
    return localStorage.getItem(LAST_LOOK_KEY) ?? '';
  } catch {
    return '';
  }
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

function begin(mode: GameMode, asAttract = false): void {
  attract = asAttract;
  paused = false;
  shownScore = 0;
  lastTick = 99;
  // 每次進場都跟上一次不同；上次的外觀存在本機，重新整理也不會撞
  seed = seedParam > 0 && runs === 0 ? seedParam : freshSeed(generateSeed, lastLook);
  lastLook = lookKey(seed);
  try {
    localStorage.setItem(LAST_LOOK_KEY, lastLook);
  } catch {
    // 不能存就只在這次開啟期間避免重複
  }
  el.title.hidden = !attract;
  el.sheet.hidden = true;
  document.body.dataset.mode = attract ? 'attract' : mode;
  el.banner.classList.remove('on');
  sim.start(mode, seed);
  if (!attract) {
    audio.unlock();
    audio.startMusic();
    (document.activeElement as HTMLElement | null)?.blur();
  }
}

function goHome(): void {
  audio.stopMusic();
  runs++;
  begin('auto', true);
}

function setPaused(p: boolean): void {
  if (attract || sim.phase === 'over' || p === paused) return;
  paused = p;
  if (p) {
    audio.stopMusic();
    showSheet('暫停中', `第 ${sim.level} 關`, '', [], '繼續');
  } else {
    el.sheet.hidden = true;
    audio.startMusic();
  }
}

function showSheet(tag: string, head: string, rank: string, stats: readonly (readonly [string, string])[], go: string): void {
  setText($('s-tag'), tag);
  setText($('s-head'), head);
  setText($('s-rank'), rank);
  $('s-stats').innerHTML = stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  setText(el.sheetGo.firstElementChild as HTMLElement, go);
  el.sheet.hidden = false;
  el.sheetGo.focus({ preventScroll: true });
}

function showBanner(small: string, big: string, note: string, ms: number, tone = ''): void {
  const [a, b, c] = el.banner.children as unknown as HTMLElement[];
  setText(a, small);
  setText(b, big);
  setText(c, note);
  el.banner.className = `banner on ${tone}`;
  bannerMs = ms;
}

function float(i: number, text: string, tone = ''): void {
  if (el.floats.childElementCount > 14) el.floats.firstElementChild!.remove();
  const p = scene.project(i);
  const s = document.createElement('span');
  s.className = tone;
  s.textContent = text;
  s.style.left = `${p.x}px`;
  s.style.top = `${p.y}px`;
  s.addEventListener('animationend', () => s.remove());
  el.floats.append(s);
}

function gameOver(): void {
  audio.stopMusic();
  audio.over();
  runs++;
  const prev = store(BEST_LEVEL_KEY);
  const record = sim.level > prev;
  if (record) store(BEST_LEVEL_KEY, sim.level);
  store(BEST_SCORE_KEY, Math.max(store(BEST_SCORE_KEY), sim.score));
  showSheet(
    record ? '新紀錄' : `個人最佳：第 ${prev} 關`,
    `撐到第 ${sim.level} 關`,
    RANKS.find(([lv]) => sim.level >= lv)![1],
    [['分數', sim.score.toLocaleString()], ['按了幾下', String(sim.pops)], ['最高連擊', String(sim.bestCombo)]],
    '再來一局',
  );
}

function handle(e: SimEvent): void {
  const quiet = attract;
  switch (e.type) {
    case 'level': {
      const { spec } = e;
      if (e.swapShell) {
        const look = designLook(seed, spec.shellIndex);
        houseName = look.house.name;
        setText(el.doorName, houseName);
        scene.setLook(look);
        if (!quiet && spec.level > 1) audio.flip();
      }
      scene.setLevel(spec);
      audio.setGroove(seed, spec.shellIndex, spec.level);
      lastTick = 99;
      if (!quiet) {
        const [name, note] = KIND_TEXT[spec.kind];
        showBanner(`第 ${spec.level} 關・${houseName}`, name, note, (e.swapShell ? 1500 : 750) + spec.showMs * 0.6, spec.kind === 'boss' || spec.kind === 'trap' ? 'hot' : '');
      }
      break;
    }
    case 'go':
      if (!quiet) audio.go();
      break;
    case 'pop':
      scene.popBubble(e.index, multiplierFor(e.combo));
      if (!quiet) {
        audio.pop(e.combo);
        float(e.index, `+${e.points}`, multiplierFor(e.combo) > 1 ? 'x' : '');
        if (sim.mode !== 'auto') navigator.vibrate?.(12);
        el.combo.classList.remove('bump');
        void el.combo.offsetWidth;
        el.combo.classList.add('bump');
      }
      break;
    case 'miss':
    case 'trap':
      scene.missBubble(e.index, e.type === 'trap');
      if (e.type === 'trap') audio.trap();
      else audio.dud();
      float(e.index, sim.mode === 'zen' ? '不是這顆' : e.type === 'trap' ? '−1.2 秒' : '−0.4 秒', 'bad');
      navigator.vibrate?.(e.type === 'trap' ? [40, 30, 60] : 35);
      break;
    case 'wave':
      if (!quiet) audio.wave();
      break;
    case 'tier':
      if (!quiet) {
        audio.tier(e.mult);
        showBanner('連擊加成', `分數 ×${e.mult}`, '', 700, 'gold');
      }
      break;
    case 'clear': {
      const big = sim.spec.kind === 'boss';
      scene.celebrate(big);
      if (!quiet) {
        audio.clear(big);
        showBanner(e.perfect ? '零失誤' : '過關', `+${e.bonus}`, e.lifeUp ? '補回一顆心' : '', 700, 'gold');
      }
      break;
    }
    case 'timeout':
      scene.failFlash();
      if (!quiet) {
        audio.timeout();
        showBanner('時間到', sim.mode === 'challenge' ? `剩 ${e.lives} 顆心` : '再試一次', e.lives > 0 ? '同一關，換一組燈' : '', 1000, 'hot');
      }
      break;
    case 'over':
      gameOver();
      break;
  }
}

function press(i: number): void {
  if (attract || paused || sim.mode === 'auto') return;
  sim.press(i);
}

function toggleMute(): void {
  audio.unlock();
  audio.setMuted(!audio.muted);
  store(MUTE_KEY, audio.muted ? 1 : 0);
  showBanner('', audio.muted ? '靜音' : '聲音開啟', '', 600);
}

/** 機身上的三顆實體按鈕：選單、電源（重新開局）、聲音。 */
function deviceButton(i: number): void {
  scene.pressButton(i);
  if (i === 2) toggleMute();
  else if (i === 0) setPaused(true);
  else begin(attract ? 'challenge' : sim.mode);
  audio.ui();
}

scene.canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (paused || sim.phase === 'over') return;
  const hit = scene.pick(e.clientX, e.clientY);
  if (hit?.kind === 'button') deviceButton(hit.index);
  else if (hit) press(hit.index);
});
scene.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

el.title.addEventListener('click', (e) => {
  const mode = (e.target as HTMLElement).closest<HTMLElement>('[data-mode]')?.dataset.mode as GameMode | undefined;
  if (!mode) return;
  begin(mode);
  audio.ui();
});
el.sheetGo.addEventListener('click', () => {
  if (paused) setPaused(false);
  else begin('challenge');
});
$('s-home').addEventListener('click', goHome);
$('b-pause').addEventListener('click', () => setPaused(true));

addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const i = (BUBBLE_KEYS as readonly string[]).indexOf(e.code);
  if (i >= 0) press(i);
  else if (e.code === 'KeyM') toggleMute();
  else if (e.code === 'KeyP' || e.code === 'Escape') setPaused(!paused);
  else if ((e.code === 'Space' || e.code === 'Enter') && attract && !(e.target instanceof HTMLButtonElement)) begin('challenge');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && sim.mode !== 'auto') setPaused(true);
});

function syncHud(dt: number): void {
  const door = scene.door;
  el.doors.hidden = door <= 0;
  el.doors.style.setProperty('--open', String(1 - door));
  // 跟遊戲時鐘走而不是 setTimeout，掉幀時提示才不會比關卡先消失
  if (bannerMs > 0 && (bannerMs -= dt * 1000) <= 0) el.banner.classList.remove('on');
  if (attract) return;
  shownScore += (sim.score - shownScore) * Math.min(1, dt * 14);
  if (sim.score - shownScore < 1) shownScore = sim.score;
  setText(el.level, String(sim.level));
  setText(el.score, Math.round(shownScore).toLocaleString());
  const lives = sim.mode === 'challenge' ? '♥'.repeat(sim.lives) + '♡'.repeat(MAX_LIVES - sim.lives) : sim.mode === 'zen' ? '紓壓' : '自動';
  setText(el.lives, lives);
  const ratio = sim.mode === 'zen' ? 1 : Math.max(0, sim.timeLeft / sim.spec.timeMs);
  el.time.style.transform = `scaleX(${ratio.toFixed(3)})`;
  el.time.classList.toggle('low', ratio < 0.3);
  el.combo.classList.toggle('on', sim.combo >= 3);
  setText(el.combo.children[0] as HTMLElement, String(sim.combo));
  const mult = multiplierFor(sim.combo);
  setText(el.combo.children[2] as HTMLElement, mult > 1 ? `×${mult}` : '');
  if (sim.mode === 'challenge' && sim.phase === 'play') {
    const tick = Math.ceil(sim.timeLeft / 400);
    if (tick < lastTick && ratio < 0.3) audio.tick();
    lastTick = tick;
  }
}

let last = performance.now();
function frame(now: number): void {
  requestAnimationFrame(frame);
  const raw = now - last;
  last = now;
  const dt = Math.min(raw, 50);
  if (!paused) {
    sim.update(dt);
    sim.drain().forEach(handle);
  }
  for (let i = 0; i < BUBBLE_COUNT; i++) scene.setBubble(i, sim.isLit(i), sim.trap[i], sim.need[i]);
  scene.update(dt / 1000);
  scene.render(raw);
  syncHud(dt / 1000);
  if (!el.debug.hidden) setText(el.debug, `${scene.stats} seed ${seed} ${sim.phase} ${sim.spec.kind}`);
}

if (q.has('debug')) {
  el.debug.hidden = false;
  Object.assign(window, { bubbleSim: sim, bubbleScene: scene, designLook });
}
begin('auto', true);
requestAnimationFrame(frame);
