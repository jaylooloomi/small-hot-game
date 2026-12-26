import { BoardCursor } from './cursor';
import { Audience } from './audience';
import './editor.css';
import './controls.css';
import { Playlist } from './playlist';
import { setupEditor } from './editor';
import {
  nextChallenge,
  packQuiz,
  unpackQuiz,
  validBest,
  type Question,
} from './challenge';
import {
  strokePose,
  strokeTime,
  turnFraction,
  readTime,
  resetTime,
} from './motion';
import { socketPanel, caseShadow, chromeStudio } from './materials';
import { BeadSound } from './sound';
import { strokeCells, encodeDrawing, decodeDrawing } from './drawing';
import {
  shuffle,
  award,
  liveSeconds,
  holdAt,
  liveDeck,
  beforeReveal,
} from './quiz';
import {
  columns,
  rows,
  cell,
  names,
  pattern,
  textPages,
  greetings,
} from './art';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { canvas, context, recovery, showRetry, reportLoss } from './display';
const renderer = new T.WebGLRenderer({
  canvas,
  context: context!,
  alpha: true,
  antialias: true,
});
document.body.append(canvas);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 150);
function studioLight() {
  const room = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const target = generator.fromScene(room);
  room.dispose();
  generator.dispose();
  return target;
}
let lighting = studioLight();
scene.environment = lighting.texture;
let interrupted = false;
let retryTimer: number | undefined;
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  interrupted = true;
  reportLoss();
  retryTimer = window.setTimeout(showRetry, 8000);
});
canvas.addEventListener('webglcontextrestored', () => {
  clearTimeout(retryTimer);
  lighting.dispose();
  lighting = studioLight();
  scene.environment = lighting.texture;
  interrupted = false;
  resize();
  clock.start();
  recovery.close();
});
scene.environmentIntensity = 0.78;
camera.position.set(0, -18, 70);
camera.lookAt(0, 0, 0);
let settling = false;
let needsRender = true;
const audienceWindow = new Audience(
  document.getElementById('project')!,
  () => {
    needsRender = true;
  },
  drawFrame,
);
function resize() {
  needsRender = true;
  if (!interrupted) {
    const ratio = Math.min(
      devicePixelRatio,
      2,
      Math.max(1, Math.sqrt(2400000 / (innerWidth * innerHeight))),
    );
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    if (
      canvas.clientWidth !== innerWidth ||
      canvas.clientHeight !== innerHeight ||
      canvas.width !== Math.floor(innerWidth * ratio) ||
      canvas.height !== Math.floor(innerHeight * ratio)
    )
      renderer.setSize(innerWidth, innerHeight);
  }
  const header = document.querySelector('header')!;
  const bar = document.querySelector('aside')!.hidden
    ? document.querySelector('footer')!
    : document.querySelector('aside')!;
  const top = header.getBoundingClientRect().bottom;
  const bottom = bar.offsetHeight
    ? innerHeight -
      bar.getBoundingClientRect().top +
      (document.getElementById('hint')!.offsetHeight ? 34 : 0)
    : 0;
  const scale = Math.max(
    39 / innerWidth,
    25 / Math.max(100, innerHeight - top - bottom),
  );
  camera.right = (innerWidth * scale) / 2;
  camera.left = -camera.right;
  camera.top = (innerHeight * scale) / 2;
  camera.bottom = -camera.top;
  camera.setViewOffset(
    innerWidth,
    innerHeight,
    0,
    (bottom - top) / 2,
    innerWidth,
    innerHeight,
  );
  camera.updateProjectionMatrix();
  audienceWindow.fit({
    width: innerWidth,
    height: innerHeight,
    centerY: (innerHeight + top - bottom) / 2,
    unitsPerPixel: scale,
  });
}
onresize = resize;
resize();
const key = new T.DirectionalLight(0xfff3df, 2.2);
key.position.set(-15, 22, 40);
key.castShadow = true;
Object.assign(key.shadow.camera, {
  left: -38,
  right: 38,
  top: 26,
  bottom: -26,
});
key.shadow.mapSize.set(1024, 1024);
key.shadow.normalBias = 0.035;
key.shadow.radius = 4;
scene.add(key);
function mesh(
  geometry: T.BufferGeometry,
  color: number,
  z: number,
  parent: T.Object3D = scene,
  metalness = 0,
) {
  const obj = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness: metalness ? 0.17 : 0.44,
    }),
  );
  obj.position.z = z;
  obj.castShadow = obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}
const floor = new T.Mesh(
  new T.PlaneGeometry(200, 200),
  new T.ShadowMaterial({ opacity: 0.14 }),
);
floor.position.z = -1.6;
floor.receiveShadow = true;
scene.add(floor);
mesh(new RoundedBoxGeometry(35.5, 23.5, 1.55, 6, 0.77), 0xe84c20, -0.82);
mesh(
  new RoundedBoxGeometry(35.25, 23.25, 1.2, 6, 0.58),
  0x202536,
  -0.6,
).material.roughness = 0.82;
// Corner fasteners and the inset edge give the panel a visible thickness.
for (const x of [-16.35, 16.35]) {
  for (const y of [-10.4, 10.4]) {
    const head = mesh(
      new T.CylinderGeometry(0.235, 0.25, 0.11, 24),
      0x8791a2,
      0.025,
      scene,
      0.8,
    );
    head.rotation.x = Math.PI / 2;
    head.position.set(x, y, 0.025);
    const slot = mesh(new T.BoxGeometry(0.295, 0.054, 0.012), 0x141923, 0.084);
    slot.position.set(x, y, 0.084);
    slot.rotation.z = x * y * 0.004;
  }
}
const points = Array.from(
  { length: columns * rows },
  (_, i) => new T.Vector3((i % columns) - 15, 9 - Math.floor(i / columns), 0),
);
function batch(geo: T.BufferGeometry, mat: T.Material, z: number) {
  const obj = new T.InstancedMesh(geo, mat, points.length);
  points.forEach((p, i) =>
    obj.setMatrixAt(i, new T.Matrix4().makeTranslation(p.x, p.y, z)),
  );
  scene.add(obj);
  return obj;
}
scene.add(socketPanel(columns, rows), caseShadow());
const beads = batch(
  new T.SphereGeometry(0.437, 18, 12),
  new T.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.96,
    roughness: 0.1,
    envMap: chromeStudio(),
    envMapIntensity: 1.38,
  }),
  -0.5,
);
beads.castShadow = true;
beads.count = 0;
beads.frustumCulled = false;
const pen = new T.Group();
pen.position.set(16, -6, 1.2);
scene.add(pen);
const barrel = new T.Group();
pen.add(barrel);
const penLength = 11.95;
function turnPen(f: number) {
  // Rotate about the barrel centre so the two ends exchange positions.
  barrel.rotation.y = Math.PI * f;
  barrel.position.set(0, 0, -penLength / 2).applyQuaternion(barrel.quaternion);
  barrel.position.z += penLength / 2;
}
function tube(
  bottom: number,
  top: number,
  z: number,
  h: number,
  color: number,
  metal = 0,
) {
  mesh(
    new T.CylinderGeometry(top, bottom, h, 48),
    color,
    z + h / 2,
    barrel,
    metal,
  ).rotation.x = Math.PI / 2;
}
tube(0.19, 0.32, 0, 0.72, 0xeeeeee, 1);
tube(0.32, 0.56, 0.72, 1.2, 0xff9511);
tube(0.56, 0.56, 1.92, 9, 0xffb410);
for (let i = 0; i < 5; i++) tube(0.58, 0.58, 2 + i * 0.29, 0.12, 0xf17a0a);
tube(0.575, 0.575, 9.85, 0.25, 0x282c39);
tube(0.56, 0.63, 10.92, 0.24, 0xcc3919);
tube(0.64, 0.64, 11.16, 0.14, 0xff7542);
mesh(new T.SphereGeometry(0.71, 24, 16), 0xe94a24, penLength - 0.71, barrel);
const $ = (id: string) => document.getElementById(id)!;
const input = document.querySelector('input')!,
  speed = document.querySelector('select')!;
const random = Math.random;
let audio: BeadSound | undefined,
  audible = false;
$('sound').onclick = () => {
  audio ??= new BeadSound();
  void audio.resume();
  audible = !audible;
  $('sound').setAttribute('aria-pressed', String(audible));
  $('sound').textContent = audible ? '聲音 開' : '聲音 關';
};
const raised = new Set<number>(),
  heights = points.map(() => 0),
  matrix = new T.Matrix4();
function toggle(i: number, up: boolean) {
  if (raised.has(i) === up) return;
  needsRender = true;
  if (up) raised.add(i);
  else raised.delete(i);
  if (audible) audio?.click(up, points[i].x);
}
let queue: number[] = [],
  up = true,
  paused = false,
  manual = false,
  custom = '',
  bag: (string | number)[] = [],
  wait = 0;
let drawing: number[] | undefined;
const start = new T.Vector3(),
  rest = new T.Vector3(16.45, -6, 0.65);
let pace = 1,
  segmentDistance = 0;
let duration = 0,
  elapsed = 0,
  tilt = 0.8;
function nextLabel() {
  if (!bag.length)
    bag = shuffle<number | string>([
      ...names.map((_, i) => i),
      'HI',
      'LOVE',
      '星',
      '福',
      ...shuffle(greetings).slice(0, 3),
      'GO',
      ...shuffle([
        'WOW',
        'GG',
        'CAT',
        'YAY',
        'OK',
        'WIN',
        'GLHF',
        'GGWP',
      ]).slice(0, 3),
      ...Array.from({ length: 10 }, () =>
        String(Math.floor(random() * 990) + 10),
      ),
    ]);
  return bag.pop()!;
}
const playlist = new Playlist();
function showList() {
  const button = $('schedule');
  button.classList.toggle('active', playlist.active);
  button.textContent = playlist.active
    ? '排播 ' +
      (playlist.current < 0
        ? '待播'
        : playlist.current + 1 + '/' + playlist.items.length)
    : '排播';
}
setupEditor(playlist, (items, immediate) => {
  playlist.set(items, !immediate);
  drawing = undefined;
  page = 0;
  input.value = custom = '';
  if (immediate) begin();
  mode(false);
  showList();
});
let page = 0;
function autoLabel() {
  const scheduled = playlist.next();
  if (scheduled !== undefined) {
    showList();
    return scheduled;
  }
  if (!custom) return drawing ? '' : nextLabel();
  const pages = textPages(custom);
  const label = pages[page % pages.length];
  page = (page + 1) % pages.length;
  return label;
}
function begin(label = autoLabel()) {
  turnPen(0);
  pace = 0.91 + random() * 0.18;
  contactId = -1;
  needsRender = true;
  raised.clear();
  up = true;
  queue = !playing && drawing ? drawing.slice() : pattern(label);
  if (!queue.length) queue = pattern('73');
  tilt = 0.72 + random() * 0.27;
  duration = wait = 0;
}
const buttons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('#answers button'),
);
const progress = document.querySelector('progress')!;
let questions: Question[] = [],
  round = 0,
  score = 0,
  hits = 0,
  pick = -1,
  bonus = 0;
let playing = false,
  finished = false,
  questionTime = 0;
let live = false;
let hostStage: 'drawing' | 'holding' | 'revealing' | 'answer' = 'drawing';
let liveNumber = 0;
const host = $('host') as HTMLButtonElement;
const autoHost = $('autoHost');
let automatic = new URLSearchParams(location.search).get('auto') === '1';
let countdown = 0;
function showHosting() {
  autoHost.textContent = automatic ? '自動主持 開' : '自動主持 關';
  autoHost.setAttribute('aria-pressed', String(automatic));
  autoHost.classList.toggle('active', automatic);
}
showHosting();
autoHost.onclick = () => {
  automatic = !automatic;
  countdown = 0;
  showHosting();
  if (hostStage === 'holding' || hostStage === 'answer') updateCue();
};
function updateCue() {
  const guessing = hostStage === 'holding';
  const prompt = guessing
    ? '留言猜 1、2、3'
    : '答案是' + names[questions[round].answer];
  const left = Math.ceil((guessing ? 10 : 4) - countdown);
  const cue = automatic ? ` · ${left} 秒${guessing ? '揭曉' : '換題'}` : '';
  const message = `第 ${liveNumber} 題 · ${prompt}${cue}`;
  if ($('message').textContent !== message) {
    $('message').textContent = message;
    needsRender = true;
  }
}
function nextLive() {
  if (++round === questions.length) {
    const previous = questions[round - 1].answer;
    questions = liveDeck(names.length, previous);
    round = 0;
  }
  ask();
}
host.onclick = () => {
  if (hostStage === 'answer') {
    nextLive();
    return;
  }
  hostStage = 'revealing';
  needsRender = true;
  host.disabled = true;
  host.textContent = '完成中';
  $('message').textContent = '答案即將揭曉…';
};

function ask() {
  const { answer, choices } = questions[round];
  pick = -1;
  bonus = questionTime = 0;
  progress.value = 0;
  $('message').textContent =
    `第 ${round + 1}/5 題 · 越早猜中分數越高 · ${score} 分`;
  buttons.forEach((button, i) => {
    button.className = '';
    button.disabled = false;
    button.textContent = i + 1 + '  ' + names[choices[i]];
    button.onclick = () => {
      if (pick !== -1 || wait > 0) return;
      pick = choices[i];
      bonus = pick === answer ? award(progress.value) : 0;
      button.className = 'active';
      buttons.forEach((b) => (b.disabled = true));
      $('message').textContent = `已選「${names[pick]}」 · 看看猜對了嗎？`;
    };
  });
  if (live) {
    liveNumber++;
    hostStage = 'drawing';
    host.disabled = false;
    host.textContent = '揭曉';
    $('message').textContent = '第 ' + liveNumber + ' 題 · 留言猜 1、2、3';
    buttons.forEach((b) => (b.disabled = true));
  }
  begin(answer);
}
let lastDeck: Question[] = [];
const bestKey = 'bead-pen:best';
let best = 0;
try {
  best = validBest(localStorage.getItem(bestKey));
} catch {
  /* Local storage may be disabled. */
}
function quiz(active: boolean, audience = false, shared?: Question[]) {
  quizPreview = false;
  live = active && audience;
  liveNumber = 0;
  host.hidden = !live;
  $('quiz').classList.toggle('audience', live);
  playing = active;
  finished = false;
  $('hide').hidden = active;
  $('quiz').hidden = !active;
  $('tools').hidden = active;
  $('answers').hidden = false;
  $('results').hidden = true;
  progress.hidden = false;
  mode(false);
  if (active) {
    questions = live
      ? liveDeck(names.length)
      : (shared ?? nextChallenge(lastDeck));
    if (!live) lastDeck = questions;
    $('recap').replaceChildren();
    $('invite').textContent = '複製同題連結';
    $('start').hidden = true;
    $('invite').hidden = $('again').hidden = false;
    round = score = hits = 0;
    ask();
  } else begin();
  resize();
}
function reveal() {
  const { answer, choices } = questions[round];
  if (!live) {
    const chip = document.createElement('span');
    chip.className = bonus ? 'hit' : '';
    chip.textContent = (bonus ? '✓ ' : pick < 0 ? '– ' : '× ') + names[answer];
    chip.title = bonus
      ? bonus + ' 分'
      : pick < 0
        ? '未作答'
        : '選了' + names[pick];
    $('recap').append(chip);
  }
  if (bonus) hits++;
  score += bonus;
  buttons.forEach((button, i) => {
    button.disabled = true;
    button.className =
      choices[i] === answer ? 'right' : choices[i] === pick ? 'wrong' : '';
  });
  $('message').textContent =
    `${bonus ? '猜對了 +' + bonus : pick < 0 ? '時間到' : '差一點'} · ${names[answer]} · 共 ${score} 分`;
  progress.value = 1;
  if (live) {
    hostStage = 'answer';
    countdown = 0;
    updateCue();
    host.disabled = false;
    host.textContent = '下一題';
  }
  wait = live ? 2.6 : 1.8;
}
function finishRound() {
  if (++round < questions.length) {
    ask();
    return;
  }
  finished = true;
  needsRender = true;
  $('answers').hidden = true;
  progress.hidden = true;
  $('results').hidden = false;
  $('message').textContent = hits === 5 ? '全對！排珠達人' : '本輪成績';
  const record = score > best;
  if (record) {
    best = score;
    try {
      localStorage.setItem(bestKey, String(best));
    } catch {
      /* Keep this session's best. */
    }
  }
  $('summary').textContent =
    `答對 ${hits}/5 題 · ${score} 分 · ${record ? '新紀錄！' : '個人最佳 ' + best + ' 分'}`;
  resize();
}
$('invite').onclick = async () => {
  const url = new URL(location.href);
  url.search = '';
  url.hash = 'quiz=' + packQuiz(questions);
  try {
    await navigator.clipboard.writeText(url.href);
    $('invite').textContent = '已複製同題連結';
  } catch {
    window.prompt('複製同題連結', url.href);
  }
};
function previewChallenge(deck: Question[]) {
  $('quiz').hidden = false;
  $('hide').hidden =
    $('tools').hidden =
    $('answers').hidden =
    progress.hidden =
      true;
  $('results').hidden = $('start').hidden = false;
  $('invite').hidden = $('again').hidden = true;
  $('message').textContent = '好友猜圖挑戰';
  $('summary').textContent = '共五題，每題七秒。越早猜中，得分越高。';
  $('start').onclick = () => quiz(true, false, deck);
  quizPreview = true;
  $('live').hidden = true;
  $('schedule').hidden = true;
  begin('GO');
  resize();
}
let quizPreview = false;
$('guess').onclick = $('again').onclick = () => quiz(true);
$('live').onclick = () => quiz(true, true);
$('exit').onclick = () => quiz(false);

let contactId = -1;
let contactHeight = 0;
function advance(dt: number) {
  if (finished) return;
  if (
    live &&
    automatic &&
    (hostStage === 'holding' || hostStage === 'answer')
  ) {
    countdown += dt;
    if (countdown >= (hostStage === 'holding' ? 10 : 4)) {
      host.click();
      return;
    }
    updateCue();
  }
  if (live && hostStage === 'holding') return;
  if (live && hostStage === 'answer' && !wait) return;
  if (wait > 0) {
    wait = Math.max(0, wait - dt);
    if (!wait) needsRender = true;
    const ease = 1 - Math.exp(-10 * dt);
    pen.position.lerp(rest, ease);
    pen.rotation.x += (-1.48 - pen.rotation.x) * ease;
    pen.rotation.y *= 1 - ease;
    if (!playing && !quizPreview) {
      const spin = turnFraction(wait);
      turnPen(up ? spin : 1 - spin);
      if (spin > 0) {
        const lift = Math.sin(spin * Math.PI);
        pen.position.x = rest.x - 3.6 * lift;
        pen.position.z = rest.z + 2.2 * lift;
      }
    }
    if (playing && !live && wait === 0) finishRound();
    return;
  }
  if (quizPreview && !queue.length) return;
  if (!queue.length) {
    if (up) {
      up = false;
      // Sweep along the strokes in either direction, like a fingertip.
      queue = [...raised];
      if (random() < 0.7) queue.reverse();
    } else begin();
  }
  const seconds = live ? liveSeconds : 7;
  if (live && hostStage === 'drawing') {
    dt = beforeReveal(questionTime, dt);
    if (questionTime + dt >= holdAt) {
      hostStage = 'holding';
      needsRender = true;
      countdown = 0;
      updateCue();
    }
  } else if (live && hostStage === 'revealing') dt *= 4;
  else if (playing && !live && pick !== -1) dt *= 3;
  if (playing) {
    questionTime += dt;
    progress.value = Math.min(1, questionTime / seconds);
  }
  // Spend remaining frame time on the next bead at high playback speeds.
  while (dt > 0 && queue.length) {
    const target = points[queue[0]];
    if (!duration) {
      start.copy(pen.position);
      elapsed = 0;
      segmentDistance = Math.hypot(target.x - start.x, target.y - start.y);
      duration = playing
        ? (seconds - questionTime + dt) / queue.length
        : strokeTime(segmentDistance, up, pace * (0.94 + 0.12 * random()));
      duration = Math.max(0.001, duration);
    }
    const step = Math.min(duration - elapsed, dt);
    dt -= step;
    elapsed += step;
    const f = Math.min(1, elapsed / duration);
    const pose = strokePose(f, segmentDistance, start.z, up);
    pen.position.lerpVectors(start, target, pose.travel);
    pen.position.z = pose.z;
    contactId = queue[0];
    contactHeight = pose.bead;
    const ease = 1 - Math.exp(-16 * step);
    pen.rotation.x += ((up ? -0.36 : -0.27) - pen.rotation.x) * ease;
    pen.rotation.y +=
      ((up ? tilt : tilt * 0.63) +
        0.045 * Math.sin(pen.position.x * 0.25) -
        pen.rotation.y) *
      ease;
    if (f >= 1 - 1e-8) {
      heights[contactId] = Number(up);
      contactId = -1;
      toggle(queue.shift()!, up);
      duration = 0;
      if (!queue.length) {
        if (playing) reveal();
        else wait = up ? readTime : resetTime;
      }
    }
  }
}
const historyStack: number[][] = [];
const draftKey = 'bead-pen:draft';
let draft: number[] | undefined;
try {
  draft = decodeDrawing(sessionStorage.getItem(draftKey) ?? '');
} catch {
  /* Session-only memory fallback. */
}
function keepDraft() {
  if (!manual) return;
  draft = raised.size ? [...raised] : undefined;
  try {
    if (draft) sessionStorage.setItem(draftKey, encodeDrawing(draft));
    else sessionStorage.removeItem(draftKey);
  } catch {
    /* Drawing stays available in this tab. */
  }
}

const redoStack: number[][] = [];
const cursor = new BoardCursor(raised, (x, y) => {
  const point = new T.Vector3(x, y, 0).project(camera);
  return {
    x: ((point.x + 1) * innerWidth) / 2,
    y: ((1 - point.y) * innerHeight) / 2,
    diameter: innerWidth / (camera.right - camera.left),
  };
});
window.addEventListener('resize', () => cursor.update());
canvas.setAttribute(
  'aria-label',
  '磁力珠板。方向鍵移動，空白鍵切換鋼珠，Shift 加方向鍵連畫。',
);
canvas.onblur = () => cursor.hide();
function historyButtons() {
  ($('undo') as HTMLButtonElement).disabled = !historyStack.length;
  ($('redo') as HTMLButtonElement).disabled = !redoStack.length;
}
function saveStroke() {
  redoStack.length = 0;
  historyStack.push([...raised]);
  if (historyStack.length > 40) historyStack.shift();
  historyButtons();
}
function restoreStroke(redo: boolean) {
  const previous = (redo ? redoStack : historyStack).pop();
  if (!previous) return;
  const destination = redo ? historyStack : redoStack;
  destination.push([...raised]);
  needsRender = true;
  raised.clear();
  previous.forEach((id) => raised.add(id));
  historyButtons();
  keepDraft();
  $('hint').textContent = redo ? '已重做一筆' : '已復原一筆';
}
$('undo').onclick = () => restoreStroke(false);
$('redo').onclick = () => restoreStroke(true);
$('share').onclick = async () => {
  if (!raised.size) {
    $('hint').textContent = '先畫一幅作品再複製';
    return;
  }
  const url = new URL(location.href);
  url.search = '';
  url.hash = 'art=' + encodeDrawing([...raised]);
  try {
    await navigator.clipboard.writeText(url.href);
    $('hint').textContent = '已複製作品連結，開啟就會重播';
  } catch {
    window.prompt('複製作品連結', url.href);
  }
};
function mode(hand: boolean, pause = false) {
  manual = hand;
  cursor.hide();
  canvas.tabIndex = hand ? 0 : -1;
  $('tools').classList.toggle('manual', hand);
  $('live').hidden = hand || playing || quizPreview;
  autoHost.hidden = !live;
  $('redo').hidden = !hand;
  if (!hand) redoStack.length = 0;
  if (hand) contactId = -1;
  paused = pause;
  pen.visible = !hand;
  $('draw').hidden = hand;
  $('schedule').hidden = hand || playing || quizPreview;
  $('draw').textContent = draft && !drawing ? '續畫' : '手繪';
  $('share').hidden = $('undo').hidden = !hand;
  if (!hand) historyStack.length = 0;
  historyButtons();
  $('hint').hidden = $('replay').hidden = !hand;
  input.hidden = $('write').hidden = hand;
  $('play').textContent = hand ? '▶ 自動' : pause ? '▶ 繼續' : 'Ⅱ 暫停';
  resize();
}
$('play').onclick = () => {
  if (manual) {
    keepDraft();
    drawing = undefined;
    begin();
    mode(false);
  } else mode(false, !paused);
};
$('next').onclick = () => {
  drawing = undefined;
  custom = '';
  input.value = '';
  begin();
  mode(false);
};
$('write').onclick = () => {
  playlist.stop();
  showList();
  drawing = undefined;
  page = 0;
  custom = input.value.trim();
  begin();
  mode(false);
};
input.onkeydown = (e) => {
  if (e.key === 'Enter' && !e.isComposing) $('write').click();
};
$('draw').onclick = () => {
  const source = drawing ?? draft;
  if (source) {
    needsRender = true;
    raised.clear();
    source.forEach((id) => raised.add(id));
  }
  $('hint').textContent = source
    ? '接著畫，或按清空重新開始'
    : '從凸珠起筆可擦除';
  mode(true);
};
$('clear').onclick = () => {
  if (!manual && (drawing || draft)) {
    needsRender = true;
    raised.clear();
    (drawing ?? draft)?.forEach((id) => raised.add(id));
  }
  mode(true);
  saveStroke();
  needsRender = true;
  raised.clear();
  keepDraft();
  $('hint').textContent = '在板上拖曳畫圖，按復原可還原';
};
$('replay').onclick = () => {
  if (!raised.size) {
    $('hint').textContent = '先在板上畫幾筆，再按重播';
    return;
  }
  keepDraft();
  playlist.stop();
  showList();
  drawing = [...raised];
  custom = input.value = '';
  begin('');
  mode(false);
};
const hide = () => {
  if (!playing && !quizPreview) {
    document.body.classList.toggle('clean');
    cursor.hide();
    resize();
  }
};
$('hide').onclick = hide;
const params = new URLSearchParams(location.search);
onkeydown = (e) => {
  if (
    interrupted ||
    document.querySelector('dialog[open]') ||
    e.target === input
  )
    return;
  if (manual) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      restoreStroke(e.shiftKey);
      return;
    }
    if (e.target === canvas || e.key.startsWith('Arrow')) {
      if (e.target !== canvas) canvas.focus({ preventScroll: true });
      if (
        cursor.key(e, (id, add) => {
          saveStroke();
          toggle(id, add);
          keepDraft();
        })
      ) {
        $('hint').textContent = '方向鍵移動 · 空白鍵放珠或擦除 · Shift 連畫';
        return;
      }
    }
  }
  if (e.repeat) return;
  if (e.key === 'Escape') {
    if (document.body.classList.contains('clean')) hide();
    else if (playing || quizPreview) $('exit').click();
    else if (manual) $('play').click();
    return;
  }
  if (
    !manual &&
    !playing &&
    !quizPreview &&
    e.code === 'Space' &&
    (e.target === document.body || e.target === canvas)
  ) {
    e.preventDefault();
    $('play').click();
    return;
  }
  if (
    live &&
    e.code === 'Space' &&
    e.target !== $('exit') &&
    e.target !== $('sound') &&
    e.target !== $('project')
  ) {
    e.preventDefault();
    host.click();
    return;
  }
  if (playing && /^[123]$/.test(e.key)) buttons[Number(e.key) - 1].click();
  if (e.key.toLowerCase() === 'h') hide();
};
let paint = true,
  last: T.Vector3 | undefined;
function drag(e: PointerEvent) {
  if (!manual || !canvas.hasPointerCapture(e.pointerId)) return;
  const ray = new T.Raycaster();
  ray.setFromCamera(
    new T.Vector2(
      (2 * e.clientX) / innerWidth - 1,
      1 - (2 * e.clientY) / innerHeight,
    ),
    camera,
  );
  const p = ray.ray.intersectPlane(
    new T.Plane(new T.Vector3(0, 0, 1)),
    new T.Vector3(),
  );
  if (!p) return;
  if (!last) {
    const id = cell(Math.round(p.x), Math.round(p.y));
    if (id < 0) return;
    saveStroke();
    paint = !raised.has(id);
    toggle(id, paint);
  } else {
    for (const id of strokeCells(last, p)) toggle(id, paint);
  }
  cursor.show(Math.round(p.x), Math.round(p.y), e.pointerType === 'touch');
  last = p;
}
canvas.onpointerdown = (e) => {
  if (document.body.classList.contains('clean')) {
    hide();
    return;
  }
  if (manual && e.isPrimary) {
    $('hint').textContent = '從凸珠起筆可擦除';
    last = undefined;
    canvas.setPointerCapture(e.pointerId);
    drag(e);
  }
};
canvas.onpointermove = drag;
canvas.onfocus = () => {
  if (manual && canvas.matches(':focus-visible')) cursor.show(0, 0);
};

canvas.onlostpointercapture = () => {
  cursor.hide();
  if (last) keepDraft();
};
window.addEventListener('pagehide', keepDraft);
drawing = decodeDrawing(
  new URLSearchParams(location.hash.slice(1)).get('art') ?? '',
);
if (draft && !drawing) $('draw').textContent = '續畫';
const sharedQuiz = unpackQuiz(
  new URLSearchParams(location.hash.slice(1)).get('quiz') ?? '',
);
if (params.get('live') === '1') quiz(true, true);
else if (sharedQuiz) previewChallenge(sharedQuiz);
else {
  begin('73');
  if (params.get('clean') === '1') hide();
}
const clock = new T.Clock();
document.addEventListener('visibilitychange', () => {
  clock.start();
  if (document.hidden) keepDraft();
  else needsRender = true;
});
renderer.setAnimationLoop(() => {
  if (!document.hidden) drawFrame();
});
function drawFrame() {
  if (interrupted) return;
  const dt = Math.min(0.1, clock.getDelta());
  if (!manual && !paused) advance(playing ? dt : dt * parseFloat(speed.value));
  const moving =
    !manual &&
    !paused &&
    !finished &&
    !(quizPreview && !queue.length && !wait) &&
    !(live && (hostStage === 'holding' || (hostStage === 'answer' && !wait)));
  if (!moving && !needsRender && !settling) return;
  settling = false;
  needsRender = false;
  let count = 0;
  points.forEach(({ x, y }, i) => {
    const goal = raised.has(i) ? 1 : 0;
    if (i === contactId) heights[i] = contactHeight;
    else
      heights[i] +=
        Math.sign(goal - heights[i]) *
        Math.min(Math.abs(goal - heights[i]), dt * 12);
    const h = heights[i];
    if (i !== contactId && h !== goal) settling = true;
    if (!h) return;
    beads.setMatrixAt(
      count++,
      matrix.makeTranslation(
        x,
        y,
        -0.5 + 0.89 * h + 0.15 * Math.sin(Math.PI * h),
      ),
    );
  });
  beads.count = count;
  if (count) beads.instanceMatrix.needsUpdate = true;
  renderer.render(scene, camera);
  if (audienceWindow.open) {
    audienceWindow.paint(
      canvas,
      live
        ? {
            message: $('message').textContent ?? '',
            labels: buttons.map((b) => b.textContent ?? ''),
            progress: progress.value,
            correct:
              hostStage === 'answer'
                ? questions[round].choices.indexOf(questions[round].answer)
                : -1,
          }
        : undefined,
    );
  }
}
