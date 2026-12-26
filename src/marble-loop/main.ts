import './marbleLoop.css';
import { generateSeed } from '../engine/prng';
import { MarbleAudio } from './audio';
import { RaceUi } from './raceUi';
import { CameraMode, MarbleScene } from './scene3d';
import { DEFAULT_BALLS, DEFAULT_RANDOMNESS, MAX_BALLS, MIN_BALLS, MarbleSimulation, PACE } from './simulation';
import { S, locale } from './strings';
import { channelId } from './twitch';

document.documentElement.lang = locale;
const params = new URLSearchParams(location.search);
const base = import.meta.env.BASE_URL;
const icon = (d: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  back: icon('<path d="m15 18-6-6 6-6"/>'),
  minus: icon('<path d="M5 12h14"/>'),
  plus: icon('<path d="M12 5v14M5 12h14"/>'),
  pause: icon('<path d="M9 5v14M15 5v14"/>'),
  play: icon('<path d="M7 4.5v15l12-7.5z"/>'),
  sound: icon('<path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
  mute: icon('<path d="M11 5 6 9H3v6h3l5 4zM16 9.5l5 5M21 9.5l-5 5"/>'),
};
const CAMERAS: readonly [CameraMode, string][] = [['orbit', S.orbit], ['follow', S.follow], ['director', S.director], ['free', S.free]];
const SPEEDS = [0.5, 1, 2] as const;

function numberParam(name: string, fallback: number, min: number, max: number): number {
  const raw = params.get(name);
  const n = raw === null || raw.trim() === '' ? NaN : Number(raw);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

const stage = document.getElementById('marble-stage')!;
const ui = document.getElementById('marble-ui')!;
const seed = numberParam('seed', generateSeed(), 0, 0xffffffff);
const sim = new MarbleSimulation(seed, Math.round(numberParam('balls', DEFAULT_BALLS, MIN_BALLS, MAX_BALLS)));
sim.randomness = numberParam('random', DEFAULT_RANDOMNESS * 100, 0, 100) / 100;
const audio = new MarbleAudio();
let speed: number = 1;
let paused = false;

ui.innerHTML = `
  <a class="ml-back" href="${base}" aria-label="${S.back}">${ICON.back}<span>${S.lobby}</span></a>
  <p class="ml-stats" aria-live="off"><span>${S.done} <b id="ml-laps">0</b> ${S.laps}</span><span>${S.last} <b id="ml-last">–</b></span></p>
  <section class="ml-panel" aria-label="${S.panel}">
    <div class="ml-group" role="group" aria-label="${S.count}">
      <button id="ml-minus" aria-label="${S.minus}">${ICON.minus}</button>
      <output id="ml-count"></output>
      <button id="ml-plus" aria-label="${S.plus}">${ICON.plus}</button>
    </div>
    <label class="ml-slider">${S.random}<input id="ml-random" type="range" min="0" max="100" step="5" /><output id="ml-random-out"></output></label>
    <div class="ml-group" role="group" aria-label="${S.camera}">
      ${CAMERAS.map(([m, t]) => `<button data-camera="${m}">${t}</button>`).join('')}
    </div>
    <button id="ml-race" class="ml-cta">${S.race}</button>
    <div class="ml-group">
      <button id="ml-speed" aria-label="${S.speed}"></button>
      <button id="ml-pause"></button>
      <button id="ml-sound"></button>
      <button id="ml-hide">${S.hide}</button>
    </div>
  </section>
  <p class="ml-toast" id="ml-toast" role="status"></p>`;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const slider = $<HTMLInputElement>('ml-random');
let toastTimer = 0;
function toast(text: string): void {
  $('ml-toast').textContent = text;
  $('ml-toast').classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => $('ml-toast').classList.remove('is-on'), 2600);
}

function start(scene: MarbleScene): void {
  const refresh = () => {
    $('ml-count').textContent = S.balls(sim.marbles.length);
    $<HTMLButtonElement>('ml-minus').disabled = sim.marbles.length <= MIN_BALLS;
    $<HTMLButtonElement>('ml-plus').disabled = sim.marbles.length >= MAX_BALLS;
    slider.value = String(Math.round(sim.randomness * 100));
    $('ml-random-out').textContent = `${slider.value}%`;
    $('ml-speed').textContent = `${speed}×`;
    $('ml-pause').innerHTML = paused ? ICON.play : ICON.pause;
    $('ml-pause').setAttribute('aria-label', paused ? S.play : S.pause);
    $('ml-sound').innerHTML = audio.muted ? ICON.mute : ICON.sound;
    $('ml-sound').setAttribute('aria-label', audio.muted ? S.soundOn : S.soundOff);
    ui.querySelectorAll<HTMLButtonElement>('[data-camera]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.camera === scene.mode))
    );
  };
  const add = () => {
    if (!sim.addMarble()) toast(S.max(MAX_BALLS));
    refresh();
  };
  const togglePause = () => {
    paused = !paused;
    refresh();
  };
  const toggleUi = () => {
    if (document.body.classList.toggle('ml-clean')) toast(S.hidden);
  };

  const race = new RaceUi(
    ui, scene, sim, audio,
    {
      auto: params.has('auto'),
      channel: channelId(params.get('twitch') ?? ''),
      laps: numberParam('laps', 2, 2, 3) >= 2.5 ? 3 : 2,
    },
    () => {
      document.body.classList.toggle('ml-racing', race.active);
      // 比賽會收起控制列，先回到正常速度並取消暫停，避免卡住
      if (race.active) {
        speed = 1;
        paused = false;
      }
      refresh();
    }
  );
  $('ml-race').onclick = () => race.open();
  $('ml-plus').onclick = add;
  $('ml-minus').onclick = () => {
    sim.removeMarble();
    refresh();
  };
  slider.oninput = () => {
    sim.randomness = Number(slider.value) / 100;
    refresh();
  };
  $('ml-speed').onclick = () => {
    speed = SPEEDS[(SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length];
    refresh();
  };
  $('ml-pause').onclick = togglePause;
  $('ml-sound').onclick = () => {
    audio.setMuted(!audio.muted);
    refresh();
  };
  $('ml-hide').onclick = toggleUi;
  ui.querySelectorAll<HTMLButtonElement>('[data-camera]').forEach((b) => {
    b.onclick = () => {
      scene.setMode(b.dataset.camera as CameraMode);
      refresh();
    };
  });
  addEventListener('pointerdown', () => audio.unlock());
  addEventListener('keydown', (e) => {
    audio.unlock();
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return;
    if (e.target instanceof HTMLTextAreaElement) return;
    if (e.key === 'h' || e.key === 'H') toggleUi();
    // 焦點在按鈕上時，空白鍵交給按鈕本身
    else if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      togglePause();
    }
  });
  let down: { x: number; y: number } | null = null;
  scene.canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY };
  });
  scene.canvas.addEventListener('pointerup', (e) => {
    const moved = !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6;
    down = null;
    if (moved) {
      // 使用者自己轉了鏡頭，就不再自動環繞
      if (scene.mode === 'orbit' || scene.mode === 'director') {
        scene.setMode('free');
        refresh();
      }
      return;
    }
    if (document.body.classList.contains('ml-clean') && !params.has('clean')) toggleUi();
    else if (!race.active) {
      const hit = scene.pickMarble(sim, e.clientX, e.clientY);
      if (hit !== null) sim.boost(hit);
      else if (scene.hitsFunnel(e.clientX, e.clientY)) add();
    }
  });

  if (params.has('clean')) document.body.classList.add('ml-clean');
  refresh();
  document.body.classList.add('ml-ready');
  if (params.has('race') || params.has('auto')) race.open();

  if (import.meta.env.DEV) Object.assign(window, { marbleDebug: { scene, sim, race } });

  let last = performance.now();
  let shownLaps = -1;
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    if (!paused) sim.advance(Math.min(dt, 0.1) * speed * PACE * race.timeScale);
    audio.update(sim.marbles.map((m) => m.speed * speed * PACE), sim.drainEvents(), paused);
    if (sim.totalLaps !== shownLaps) {
      shownLaps = sim.totalLaps;
      $('ml-laps').textContent = String(shownLaps);
      const lap = sim.laps[sim.laps.length - 1];
      if (lap) $('ml-last').textContent = `${(lap.seconds / PACE).toFixed(1)} ${S.sec}`;
    }
    scene.render(sim, dt);
    race.frame();
  };
  requestAnimationFrame(frame);
}

try {
  const scene = new MarbleScene(stage);
  scene
    .loadEnvironment(`${base}assets/hdri/pine_attic_1k.hdr`)
    .catch((err) => console.warn('環境光載入失敗，改用基本燈光', err))
    .finally(() => start(scene));
} catch (err) {
  console.error(err);
  document.body.classList.add('ml-ready');
  stage.innerHTML = `<p class="ml-error">${S.noWebgl}</p>`;
}
