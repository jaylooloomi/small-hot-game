import './bubbleRush.css';
import { generateSeed } from '../engine/prng';
import { BubbleAudio } from './audio';
import { CARD_W, dailyKey, dailySeed, drawCard, duelUrl, parseDuel } from './challenge';
import { Tester } from './tester';
import { BUBBLE_COUNT, BUBBLE_KEYS, LevelKind } from './levels';
import { BubbleScene } from './scene3d';
import { designLook, freshSeed, lookKey } from './houses';
import { BubbleSimulation, GameMode, MAX_LIVES, SimEvent, multiplierFor } from './simulation';

const BEST_LEVEL_KEY = 'pawty_best_bubble_v2'; // v2：難度重調後舊紀錄不可比
const BEST_SCORE_KEY = 'pawty_best_bubble_score_v2';
const DAILY_KEY = 'bubble_rush_daily_';
const LAST_LOOK_KEY = 'bubble_rush_last_look';
const MUTE_KEY = 'bubble_rush_muted';

const KIND_TEXT: Record<LevelKind, readonly [string, string]> = {
  classic: ['亮就按', '把亮的泡泡全部按掉'],
  waves: ['連環燈', '按完一組，馬上再亮一組'],
  memory: ['記憶燈', '先記住位置，熄燈後再按'],
  trap: ['小心地雷', '有 ✕ 的不要按'],
  chase: ['追燈', '一次只亮一顆，跟上它'],
  double: ['按兩下', '有兩個點的要按兩次'],
  boss: ['魔王關', '打滿四回合，過關補一顆心'],
};

const RANKS: readonly (readonly [number, string])[] = [
  [40, '這不是手，是機關槍'], [30, '泡泡看到你會自己凹下去'], [22, '夜市老闆請你不要再來'],
  [15, '手速已超過同桌朋友'], [8, '拇指暖機完成'], [0, '泡泡：就這？'],
];

/** 每種玩法輸掉時的嘲諷，直播時最容易被觀眾拿來笑 */
const ROAST: Record<LevelKind, string> = {
  classic: '全亮著給你按，還是沒按完', waves: '被下一波燈淹沒', memory: '記憶力只剩三秒',
  trap: '在地雷堆裡迷路', chase: '燈跑得比你快', double: '說好的按兩下呢', boss: '魔王連眼睛都沒眨',
};

/** 本局來源：一般隨機、每日同組、別人下的戰帖 */
type Track = 'normal' | 'daily' | 'duel';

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
    <a class="chip back" href="${import.meta.env.BASE_URL}" aria-label="回遊戲大廳">←<span> 大廳</span></a>
    <div class="stat"><small>關卡</small><b id="h-level">1</b></div>
    <div class="stat"><small>分數</small><b id="h-score">0</b></div>
    <div class="stat lives" id="h-lives"></div>
    <button class="chip" id="b-pause" aria-label="暫停">❚❚</button>
    <div class="timer"><i id="h-time"></i></div>
  </header>
  <div class="banner" id="banner" role="status"><em></em><strong></strong><span></span></div>
  <div class="hp" id="hp" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <div class="clutch" id="clutch" aria-hidden="true">千鈞一髮！</div>
  <div class="combo" id="combo"><b></b><span>連擊</span><i></i></div>
  <div class="doors" id="doors" aria-hidden="true" hidden><i></i><i></i><b id="door-name"></b></div>
  <div class="floats" id="floats" aria-hidden="true"></div>
  <section class="title" id="title">
    <div class="logo"><h1>啵啵快手機</h1><p>亮哪顆，按哪顆。每次進場換一間房子。</p></div>
    <div class="menu">
      <button class="big" data-mode="challenge"><b id="t-go">開始挑戰</b><span id="t-note">三顆心，看你撐到第幾關</span></button>
      <div class="pair">
        <button data-mode="challenge" data-track="daily"><b>每日挑戰</b><span id="t-daily">今天大家同一組</span></button>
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
      <div class="row"><button class="ghost" id="s-share">下戰帖</button><button class="ghost" id="s-home">回主畫面</button></div>
      <button class="ghost" id="s-report" hidden>複製試玩報告</button>
      <p class="hint" id="s-hint" role="status"></p>
    </div>
  </section>
  <div class="debug" id="debug" hidden></div>`;

const $ = (id: string): HTMLElement => document.getElementById(id)!;
const el = {
  level: $('h-level'), score: $('h-score'), lives: $('h-lives'), time: $('h-time'), banner: $('banner'), combo: $('combo'),
  floats: $('floats'), title: $('title'), sheet: $('sheet'), doors: $('doors'), doorName: $('door-name'), clutch: $('clutch'), hp: $('hp'), sheetGo: $('s-go'), debug: $('debug'),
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
let track: Track = 'normal';
/** 開局當天；跨午夜結束時，成績仍算開局那天的 */
let runDay = dailyKey();
let timeScale = 1;
let hitstop = 0;
let startBest = 0;
let beaten = false;
let shot: HTMLCanvasElement | null = null;
let lastRank = '';
const duel = parseDuel(location.search);
const tester = new URLSearchParams(location.search).get('test') === '1' ? new Tester() : null;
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

function trackLabel(): string {
  return track === 'daily' ? `每日挑戰 ${runDay.slice(5).replace('-', '/')}` : track === 'duel' ? '戰帖' : '挑戰模式';
}

/** 這局要超越的目標：戰帖看對方關數，其他看自己的最佳。 */
function targetLevel(): number {
  if (track === 'duel') return duel!.level;
  return store(track === 'daily' ? DAILY_KEY + runDay : BEST_LEVEL_KEY);
}

/** 真人試玩記錄；沒有進行中的局時什麼都不做。 */
function logRun(quit: boolean): void {
  tester?.end(performance.now(), { level: sim.level, score: sim.score, clutches: sim.clutches, lostTo: sim.lostTo }, quit);
}

function begin(mode: GameMode, asAttract = false, nextTrack: Track = 'normal'): void {
  logRun(true); // sim 還留著上一局的狀態，要在重新開始前記
  runDay = dailyKey();
  attract = asAttract;
  track = nextTrack;
  timeScale = 1;
  hitstop = 0;
  beaten = false;
  shot = null;
  startBest = targetLevel();
  if (!asAttract && mode === 'challenge') tester?.begin(performance.now());
  paused = false;
  shownScore = 0;
  lastTick = 99;
  // 每次進場都跟上一次不同；上次的外觀存在本機，重新整理也不會撞
  if (track === 'daily') seed = dailySeed(runDay);
  else if (track === 'duel') seed = duel!.seed;
  else seed = seedParam > 0 && runs === 0 ? seedParam : freshSeed(generateSeed, lastLook);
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
  syncTitle();
}

function syncTitle(): void {
  if (duel) {
    setText($('t-go'), '接受戰帖');
    setText($('t-note'), `對方撐到第 ${duel.level} 關，同一組關卡`);
  }
  const best = store(DAILY_KEY + dailyKey());
  setText($('t-daily'), best ? `今天撐到第 ${best} 關` : '今天大家同一組');
}

function setPaused(p: boolean): void {
  if (attract || sim.phase === 'over' || p === paused) return;
  paused = p;
  if (p) {
    audio.stopMusic();
    showSheet('暫停中', `第 ${sim.level} 關`, '', [], '繼續', false);
  } else {
    el.sheet.hidden = true;
    audio.startMusic();
  }
}

function showSheet(tag: string, head: string, rank: string, stats: readonly (readonly [string, string])[], go: string, share: boolean): void {
  $('s-share').hidden = !share;
  $('s-report').hidden = !tester; // 暫停時也能複製，讓中途不想玩的人交得出報告
  setText($('s-hint'), '');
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
  logRun(false);
  shot = scene.snapshot(CARD_W, 810);
  const lv = sim.level;
  const prev = startBest;
  const record = lv > prev;
  if (record && track === 'daily') store(DAILY_KEY + runDay, lv);
  if (lv > store(BEST_LEVEL_KEY)) store(BEST_LEVEL_KEY, lv);
  store(BEST_SCORE_KEY, Math.max(store(BEST_SCORE_KEY), sim.score));
  lastRank = RANKS.find(([min]) => lv >= min)![1];
  let tag = record ? '新紀錄' : prev - lv <= 2 ? `只差 ${prev - lv + 1} 關就破紀錄` : `最佳：第 ${prev} 關`;
  if (track === 'duel') tag = lv > prev ? '戰帖拿下' : lv === prev ? '平手，再一關就贏' : `輸對方 ${prev - lv} 關`;
  showSheet(
    tag,
    `撐到第 ${lv} 關`,
    sim.lostTo ? `${ROAST[sim.lostTo]}。${lastRank}` : lastRank,
    [['分數', sim.score.toLocaleString()], ['最高連擊', String(sim.bestCombo)], ['千鈞一髮', `${sim.clutches} 次`]],
    '再來一局',
    true,
  );
}

/** 手機叫出系統分享；電腦下載圖片並複製戰帖連結。 */
async function shareRun(): Promise<void> {
  if (!shot) return;
  const hint = $('s-hint');
  const url = duelUrl(location.href, { seed, level: sim.level });
  const text = `我在啵啵快手機撐到第 ${sim.level} 關，同一組關卡換你來`;
  await document.fonts.ready;
  const card = drawCard({ shot, level: sim.level, score: sim.score, combo: sim.bestCombo, rank: lastRank, house: houseName, label: trackLabel() });
  const blob = await new Promise<Blob | null>((ok) => card.toBlob(ok, 'image/png'));
  const files = blob ? [new File([blob], 'bubble-rush.png', { type: 'image/png' })] : [];
  if (matchMedia('(pointer: coarse)').matches && navigator.share) {
    try {
      await navigator.share(files.length && navigator.canShare?.({ files }) ? { files, text: `${text} ${url}` } : { text, url });
      return;
    } catch (err) {
      if ((err as DOMException).name === 'AbortError') return; // 玩家自己關掉分享選單
    }
  }
  if (blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bubble-rush.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    setText(hint, '戰績圖已下載，戰帖連結已複製');
  } catch {
    setText(hint, url); // 瀏覽器不給寫剪貼簿時，直接秀出來讓人手動複製
  }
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
      if (spec.kind === 'boss' && !quiet) audio.bossIntro();
      if (!quiet && !beaten && sim.mode === 'challenge' && startBest > 0 && spec.level === startBest + 1) {
        beaten = true;
        audio.record();
        scene.celebrate(true);
        scene.react('happy', 1.2);
        showBanner(`第 ${spec.level} 關`, track === 'duel' ? '超越對方' : '新紀錄', KIND_TEXT[spec.kind][1], e.introMs, 'gold');
      } else if (!quiet) {
        const [name, note] = KIND_TEXT[spec.kind];
        showBanner(`第 ${spec.level} 關・${houseName}`, name, note, spec.kind === 'boss' ? e.introMs - 500 : e.introMs + spec.showMs * 0.4, spec.kind === 'boss' || spec.kind === 'trap' ? 'hot' : '');
      }
      break;
    }
    case 'go':
      if (!quiet) audio.go();
      break;
    case 'pop':
      if (!attract) tester?.pop(performance.now());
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
      if (!attract) tester?.miss(sim.spec.kind);
      scene.missBubble(e.index, e.type === 'trap');
      scene.react(e.type === 'trap' ? 'shocked' : 'worried', e.type === 'trap' ? 0.8 : 0.35);
      if (e.type === 'trap') hitstop = 110;
      if (e.type === 'trap') audio.trap();
      else audio.dud();
      float(e.index, sim.mode === 'zen' ? '不是這顆' : e.type === 'trap' ? '−1.2 秒' : '−0.4 秒', 'bad');
      navigator.vibrate?.(e.type === 'trap' ? [40, 30, 60] : 35);
      break;
    case 'wave':
      if (sim.spec.kind === 'boss') {
        scene.hitBoss();
        if (!quiet) audio.bossHit();
      } else if (!quiet) audio.wave();
      break;
    case 'tier':
      if (!quiet) {
        scene.summonVisitor();
        audio.tier(e.mult);
        showBanner('連擊加成', `分數 ×${e.mult}`, '', 700, 'gold');
      }
      break;
    case 'clear': {
      const big = sim.spec.kind === 'boss';
      if (big) {
        scene.endBoss();
        scene.zoomPunch();
        if (!quiet) audio.bossHit();
      }
      scene.celebrate(big || e.clutch);
      scene.react('happy', e.clutch ? 1.3 : 0.75);
      if (e.clutch) {
        timeScale = 0.3;
        scene.zoomPunch();
        audio.clutch();
        navigator.vibrate?.([20, 40, 80]);
        el.clutch.classList.remove('on');
        void el.clutch.offsetWidth;
        el.clutch.classList.add('on');
        showBanner('千鈞一髮', `+${e.bonus}`, e.lifeUp ? '補回一顆心' : '', 900, 'gold');
      } else if (!quiet) {
        audio.clear(big);
        showBanner(e.perfect ? '零失誤' : '過關', `+${e.bonus}`, e.lifeUp ? '補回一顆心' : '', 700, 'gold');
      }
      break;
    }
    case 'timeout':
      scene.failFlash();
      scene.react('dizzy', 1.4);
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
  else begin(attract ? 'challenge' : sim.mode, false, attract && duel ? 'duel' : track);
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
  const daily = (e.target as HTMLElement).closest('[data-track=daily]') !== null;
  begin(mode, false, daily ? 'daily' : mode === 'challenge' && duel ? 'duel' : 'normal');
  audio.ui();
});
el.sheetGo.addEventListener('click', () => {
  if (paused) setPaused(false);
  else begin('challenge', false, track);
});
$('s-report').addEventListener('click', () => {
  const text = tester!.report({ fps: scene.stats, screen: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, touch: matchMedia('(pointer: coarse)').matches });
  navigator.clipboard.writeText(text).then(
    () => setText($('s-hint'), '已複製，貼給主辦人就完成了'),
    () => setText($('s-hint'), text),
  );
});
$('s-share').addEventListener('click', () => void shareRun());
$('s-home').addEventListener('click', goHome);
$('b-pause').addEventListener('click', () => setPaused(true));

addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const i = (BUBBLE_KEYS as readonly string[]).indexOf(e.code);
  if (i >= 0) press(i);
  else if (e.code === 'KeyM') toggleMute();
  else if (e.code === 'KeyP' || e.code === 'Escape') setPaused(!paused);
  else if ((e.code === 'Space' || e.code === 'Enter') && attract && !(e.target instanceof HTMLButtonElement)) begin('challenge', false, duel ? 'duel' : 'normal');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && sim.mode !== 'auto') setPaused(true);
});

/** 把場上張力（剩餘時間、連擊）傳給燈環、鏡頭、表情與音樂。 */
function syncStage(): void {
  const timed = !attract && sim.mode !== 'zen' && ['intro', 'show', 'play', 'gap'].includes(sim.phase);
  const left = Math.max(0, sim.timeLeft / sim.spec.timeMs);
  const danger = timed && sim.mode === 'challenge' && left < 0.3 && sim.phase === 'play' ? 1 - left / 0.3 : 0;
  scene.setTimer(timed ? left : -1, danger);
  const heat = attract ? 0 : { 1: 0, 2: 0.35, 3: 0.7, 5: 1 }[multiplierFor(sim.combo)] ?? 0;
  scene.setHeat(heat);
  const boss = !attract && sim.spec.kind === 'boss' && sim.phase !== 'over';
  audio.setIntensity(heat, danger > 0, boss);
  el.hp.classList.toggle('on', boss && sim.phase !== 'clear');
  if (boss) {
    const left4 = sim.spec.waves.length - sim.waveIdx;
    [...el.hp.children].forEach((c, i) => c.classList.toggle('gone', i >= left4));
  }
}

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
  // 定格與慢動作只影響遊戲時鐘，不影響輸入
  hitstop -= raw;
  timeScale += (1 - timeScale) * (1 - Math.exp(-raw / 260));
  const dt = hitstop > 0 ? 0 : Math.min(raw, 50) * timeScale;
  if (!paused) {
    sim.update(dt);
    sim.drain().forEach(handle);
  }
  for (let i = 0; i < BUBBLE_COUNT; i++) scene.setBubble(i, sim.isLit(i), sim.trap[i], sim.need[i]);
  syncStage();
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
syncTitle();
requestAnimationFrame(frame);
