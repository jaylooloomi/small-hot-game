import { createSolo, difficulties, summary, verdict } from './solo.js';
import { createBroadcast } from './broadcast';
import { faces } from './mascot';
import { controlsFor } from './controls';
import { createHud } from './hud';
import { toggleSound, effect } from './effects';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { H } from './board';
import { createChallenge } from './challenge';
import { createPair, tick, winner, DURATION, STEP } from './duel';
import { Highlights, sampleReplay } from './replay';
import { ink, cheer } from './ink';
const $ = (s) => document.querySelector(s);
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
$('#arena').append(renderer.domElement);
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(0, 25, 16, 0, 0.1, 50);
camera.position.z = 20;
const light = new T.DirectionalLight(0xffffff, 2.3);
light.position.set(-4, 8, 6);
scene.add(light, new T.HemisphereLight(0xfafaff, 0x8084dd, 1.65));
const palette = [
  0, 0x37dfff, 0xffbc33, 0xb784ff, 0x46efac, 0xff7189, 0x508aff, 0xff8150,
  0x8896b2,
];
const cubes = new T.InstancedMesh(
  new RoundedBoxGeometry(0.96, 0.96, 0.68, 1, 0.13),
  new T.MeshStandardMaterial({ roughness: 0.31 }),
  640,
);
cubes.frustumCulled = false;
scene.add(cubes);
const ghost = new T.InstancedMesh(
  new T.BoxGeometry(0.87, 0.87, 0.01),
  new T.MeshBasicMaterial({ transparent: true, opacity: 0.24 }),
  12,
);
ghost.frustumCulled = false;
scene.add(ghost);
const m = new T.Matrix4(),
  color = new T.Color();
function cube(x, y, v, size = 1, mesh = cubes) {
  mesh.setMatrixAt(
    mesh.count,
    m.makeScale(size, size, size).setPosition(x, y, 0),
  );
  mesh.setColorAt(mesh.count++, color.setHex(palette[v]));
}
let dirty = true,
  unavailable = false;
const drawn = [];
renderer.domElement.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  unavailable = true;
  input.reset();
  $('#graphics').hidden = false;
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  dirty = true;
  unavailable = false;
  previous = performance.now();
  $('#graphics').hidden = true;
});
function resize() {
  dirty = true;
  const w = $('#arena').clientWidth;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 1440 / Math.max(w, 1)));
  renderer.setSize(w, w * 0.64, false);
}
new ResizeObserver(resize).observe($('#arena'));
const names = ['NOVA', 'PULSE'],
  buttons = [...document.querySelectorAll('footer button')];
let mode = 0,
  paused = false,
  round = 0,
  wins = [0, 0],
  boards,
  left,
  delay,
  impacts = [];
const hud = createHud(palette);
const solo = createSolo();
let waiting = false,
  roundSeed,
  hints = true;

const broadcast = createBroadcast();
const challenge = createChallenge(palette, effect, () => {
  document.body.classList.remove('clean');
  select(1);
});
const input = controlsFor(act, () => (challenge.open ? 0 : mode));
$('#try').onclick = () => {
  input.reset();
  challenge.start();
};
let level = 1;
const guess = $('#guess'),
  choices = [...guess.querySelectorAll('button')];
let pick = -1,
  streak = 0;
function updateGuess() {
  if (mode) return;
  const open = left > 50000 && !delay && pick < 0;
  const status =
    pick >= 0
      ? '已選 ' + names[pick]
      : open
        ? '猜誰贏？ ' + Math.ceil((left - 50000) / 1000) + ' 秒'
        : '本局已封盤';
  const label = status + ' · 連中 ' + streak;
  if (guess.querySelector('span').textContent === label) return;
  guess.querySelector('span').textContent = label;
  choices.forEach((el, i) => {
    el.disabled = !open;
    el.setAttribute('aria-pressed', String(pick === i));
  });
}
choices.forEach(
  (el, i) =>
    (el.onclick = () => {
      if (pick < 0 && left > 50000 && !delay) {
        pick = i;
        updateGuess();
      }
    }),
);
const levels = difficulties.map((label, index) => {
  const choice = document.createElement('button');
  choice.textContent = index === 0 ? '練習 · 有提示' : label;
  choice.onclick = () => {
    if (index === 0 && level === 0) {
      hints = !hints;
      solo.setHints(hints);
      difficultyState();
      return;
    }
    if (level === index || (!waiting && !delay && !paused)) return;
    hints = true;
    level = index;
    select(1);
  };
  $('#options').append(choice);
  return choice;
});
function difficultyState() {
  levels.forEach((button, index) => {
    button.setAttribute('aria-pressed', String(level === index));
    const toggle = index === 0 && level === 0;
    if (index === 0)
      button.textContent = toggle
        ? '練習 · 提示' + (hints ? '開' : '關')
        : '練習 · 有提示';
    button.disabled = !toggle && !waiting && !delay && !paused;
    button.title = toggle
      ? '切換提示 · G'
      : button.disabled
        ? '暫停後可換難度重開'
        : '切換難度會重開';
  });
}
$('#sound').onclick = () =>
  ($('#sound').textContent = toggleSound() ? '音效開' : '音效關');
let updateFaces;
let history,
  clip,
  replayTime = null,
  autoReplay = false,
  accumulator = 0;
const drops = [false, false];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const replayLabel = $('#replay');
function toggleReplay() {
  if (!clip || paused) return;
  autoReplay = false;
  if ($('#result .watch')) $('#result .watch').textContent = '精彩回放 · R';
  replayTime = replayTime === null ? 0 : null;
  delay = mode ? Infinity : 1800;
  impacts = [];
  hud.reset();
  input.reset();
  document.body.classList.toggle('replaying', replayTime !== null);
}
replayLabel.onclick = toggleReplay;
function start(seed = Math.floor(Math.random() * 4294967296)) {
  roundSeed = seed;
  waiting = mode !== 0;
  solo.reset(mode, level, hints);
  difficultyState();
  $('#result').classList.toggle('human', waiting);

  replayTime = null;
  clip = null;
  autoReplay = false;
  document.body.classList.remove('replaying');
  history = new Highlights();
  broadcast.reset();
  accumulator = 0;
  drops.fill(false);
  input.reset();
  hud.reset();
  cheer('加油');
  boards = createPair(mode, roundSeed);
  left = DURATION;
  history.record(boards, left, null);
  pick = -1;
  updateGuess();
  delay = 0;
  impacts = [];
  $('#result').textContent = '';
  $('#round').textContent = 'ROUND ' + String(++round).padStart(2, '0');
  $('.stats').innerHTML = boards
    .map(
      (b, i) =>
        `<div class="${i ? 'pink' : 'blue'}"><svg viewBox="0 0 13 10"><path d="${i ? 'M1 0h2v2h7V0h2v3h1v5h-2v2H9V8H4v2H2V8H0V3h1Z' : 'M3 0h2v2h3V0h2v2h2v2h1v4h-2V6h-1v3H8V8H5v1H3V6H2v2H0V4h1V2h2Z'}"/><path fill="#090c20" d="M3 4h2v2H3zM8 4h2v2H8z"/></svg>${names[i]} · ${b.auto ? 'CPU' : i + 1 + 'P'}<b></b></div>`,
    )
    .join('');
  hud.score(wins);
  document.querySelectorAll('.record').forEach((el, i) => {
    el.innerHTML =
      $('.stats').children[i].querySelector('svg').outerHTML +
      names[i] +
      '<small>消行</small><b>0</b><small>發送行數</small><b>0</b><small>最高連擊</small><b>0</b>';
  });
  updateFaces = faces();
}
function pause() {
  if (!paused && mode && delay && replayTime === null) return;
  paused = !paused;
  difficultyState();
  document.body.classList.toggle('paused', paused);
  input.reset();
  $('#pause').textContent = paused ? '暫停中 · P 繼續' : '';
  buttons[3].textContent = paused ? '繼續' : '暫停';
}
function select(n) {
  if (mode !== n) streak = 0;
  mode = n;
  guess.hidden = !!mode;
  document.body.classList.toggle('play', !!mode);
  round = 0;
  wins = [0, 0];
  if (paused) pause();
  buttons.forEach((b, i) => b.classList.toggle('active', i === n));
  $('nav').innerHTML =
    n === 2
      ? '1P　A D 移動　W 旋轉　S 快落　空白鍵直落<br>2P　← → 移動　↑ 旋轉　↓ 快落　Enter 直落'
      : '60 秒搶分 · 連消可攻擊或抵銷 · 堆頂即敗 · H 隱藏介面';
  $('#level').hidden = n !== 1;
  if (n === 1) {
    $('nav').innerHTML =
      '<span class="keys">← → 移動　↑ 旋轉　↓ 快落　空白鍵直落<br></span>';
    input.touch($('nav'));
    $('nav').insertAdjacentHTML(
      'beforeend',
      '<div>填滿橫行得分 · 連消可攻擊或抵銷 · 堆頂即敗</div>',
    );
  }
  start();
}
buttons.slice(0, 3).forEach((b, i) => (b.onclick = () => select(i)));
buttons[3].onclick = pause;
buttons[4].onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
function describe(e) {
  return [
    e.lines + ' 行',
    e.blocked && '抵銷 ' + e.blocked,
    e.sent && '攻擊 ' + e.sent,
  ]
    .filter(Boolean)
    .join(' · ');
}
function feedback(i, e) {
  const { lines, gain } = e;
  const b = boards[i];
  effect(b.sent ? 'attack' : lines ? 'clear' : 'drop');
  impacts.push({ event: e, side: i, age: 0 });
  if (lines) {
    if (b.blocked) cheer('守住');
    else if (b.combo >= 2) cheer('連擊');
    else if (lines >= 2) cheer('漂亮');
    const event = describe(e);
    hud.announce(
      i,
      (b.combo > 1 ? b.combo + ' 連擊 · ' : '') + event + '  +' + gain,
    );
  }
}
// One instanced layer for contact highlights and the exact pre-collapse rows.
const glints = new T.InstancedMesh(
  new T.PlaneGeometry(),
  new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
  96,
);
glints.frustumCulled = false;
glints.count = 0;
scene.add(glints);
// Narrow at the tail, bright at contact. One quad per occupied column.
const ribbon = new T.PlaneGeometry();
const vertices = ribbon.getAttribute('position');
vertices.setX(0, -0.1);
vertices.setX(1, 0.1);
ribbon.setAttribute(
  'color',
  new T.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1], 3),
);
const trails = new T.InstancedMesh(
  ribbon,
  new T.MeshBasicMaterial({
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
  96,
);
trails.frustumCulled = false;
trails.count = 0;
scene.add(trails);
function glow(x, y, w, h, tint, alpha, mesh = glints) {
  if (mesh.count >= mesh.instanceMatrix.count) return;
  mesh.setMatrixAt(mesh.count, m.makeScale(w, h, 1).setPosition(x, y, 0.4));
  mesh.setColorAt(mesh.count++, color.setHex(tint).multiplyScalar(alpha));
}
function drawImpact({ event: e, side, age }) {
  const base = 1 + 14 * side,
    tint = side ? 0xff629a : 0x48e6ff;
  // Trail from each exposed top edge. Never extend past the actual starting row.
  if (e.travel > 0 && age < 180) {
    const fade = (1 - age / 180) ** 2;
    const length = Math.min(e.travel, 9) * Math.sqrt(fade);
    e.shape[0].forEach((_, k) => {
      const j = e.shape.findIndex((row) => row[k]);
      if (j < 0) return;
      const x = base + e.x + k + 0.5,
        y = H - e.y - j;
      glow(x, y + length / 2, 0.86, length, tint, 0.5 * fade, trails);
      glow(
        x,
        y + length * 0.32,
        0.12,
        length * 0.64,
        0xffffff,
        0.84 * fade,
        trails,
      );
    });
  }
  if (!e.lines && age < 140) {
    const fade = 1 - age / 140;
    e.shape.forEach((row, j) =>
      row.forEach((v, k) => {
        if (!v || e.shape[j + 1]?.[k]) return;
        const x = base + e.x + k + 0.5,
          y = H - e.y - j + e.rise - 0.93;
        if (y >= H) return;
        glow(x, y, 0.86, 0.14, 0xffffff, fade * 0.75);
        if (e.travel >= 3) {
          const t = 1 - fade;
          for (const dir of [-1, 1]) {
            if (e.shape[j][k + dir]) continue;
            const sx = x + dir * (0.38 + 0.86 * t);
            if (sx > base + 0.09 && sx < base + 8.91)
              glow(sx, y + 2.35 * t * (1 - t), 0.17, 0.17, tint, fade);
          }
        }
      }),
    );
  }
  const fade = 1 - age / 450;
  if (fade > 0)
    for (const row of e.rows) {
      const y = H - row - 0.5;
      glow(base + 4.5, y, 9, 0.9 * fade, tint, fade * 0.48);
      glow(base + 4.5, y, 9, 0.15 * fade, 0xffffff, fade * 0.9);
      for (const dir of [-1, 1]) {
        glow(base + 4.5 + dir * 4.4, y, 0.19, 0.86, tint, fade);
      }
    }
  if (e.sent)
    for (let k = 0; k < 10; k++) {
      const t = (age - k * 16) / 520;
      if (t >= 0 && t <= 1 && cubes.count < cubes.instanceMatrix.count)
        cube(
          5.5 + 14 * (side ? 1 - t : t),
          2 + 2.55 * Math.sin(t * Math.PI),
          side ? 5 : 1,
          0.38 - k * 0.023,
        );
    }
}
function finish(i) {
  clip = history.clip(i);
  if (clip) {
    challenge.save(clip.puzzle, round, names[clip.side]);
    broadcast.invite(clip.puzzle, '第 ' + round + ' 局 · ' + names[clip.side]);
  }
  autoReplay = !!clip && !mode && !reducedMotion.matches;
  delay = mode ? Infinity : autoReplay ? 1700 : 3500;
  solo.finish();
  difficultyState();
  if (i >= 0) wins[i]++;
  if (!mode && pick >= 0 && i >= 0) streak = pick === i ? streak + 1 : 0;
  const outcome =
    mode || pick < 0 || i < 0 ? '' : pick === i ? '　預測成功！' : '　下局再猜';
  hud.score(wins);
  input.reset();
  effect('win');
  const reason = boards.every((b) => b.dead)
    ? '同時堆頂'
    : boards.some((b) => b.dead)
      ? '堆頂'
      : '時間到';
  if (!mode)
    $('#result').innerHTML =
      (i < 0 ? '平手！' : names[i] + ' 勝出！') +
      '<small>' +
      reason +
      '　' +
      boards[0].score +
      ' : ' +
      boards[1].score +
      outcome +
      '</small>';
  if (mode) {
    const result = $('#result');
    const title =
      i < 0
        ? '平手！'
        : mode === 1
          ? i === 0
            ? '你贏了！'
            : '電腦勝出'
          : names[i] + ' 勝出！';
    result.textContent = title;
    const details = document.createElement('small');
    details.textContent =
      (mode === 1 ? verdict(boards) : reason) +
      '　' +
      boards[0].score +
      ' : ' +
      boards[1].score;
    result.append(details);
    if (mode === 1) {
      const stats = document.createElement('small');
      stats.textContent = summary(boards[0], level);
      result.append(stats);
    }
    for (const [label, style] of [
      ['下一局', 'next'],
      ['同牌重試', 'retry'],
    ]) {
      const button = document.createElement('button');
      button.textContent = label;
      button.className = style;
      button.onclick = () => {
        if (!paused) start(style === 'retry' ? roundSeed : undefined);
      };
      result.append(button);
    }
  }
  if (clip) {
    const watch = document.createElement('button');
    watch.className = 'watch';
    watch.textContent = autoReplay ? '即將回放 · R' : '精彩回放 · R';
    watch.onclick = toggleReplay;
    $('#result').append(watch);
  }
}
function act(i, action) {
  const b = boards[i];
  if (paused || unavailable || delay || b.auto || drops[i]) return;
  if (waiting) {
    waiting = false;
    solo.begin();
    difficultyState();
    previous = performance.now();
  }
  if (action === 'left' || action === 'right')
    b.move(action === 'left' ? -1 : 1, 0);
  if (action === 'spin' && b.turn()) effect('spin');
  if (action === 'down') b.move(0, 1);
  if (action === 'drop') drops[i] = true;
}
addEventListener('keydown', (e) => {
  if (challenge.open) return;
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'KeyG' && mode === 1 && level === 0) levels[0].click();
  if (e.code === 'KeyH') document.body.classList.toggle('clean');
  if (e.code === 'KeyP') pause();
  if (e.code === 'KeyR') toggleReplay();
  if (mode && delay && !paused && replayTime === null) {
    if (e.code === 'KeyN') start();
    if (e.code === 'KeyT') start(roundSeed);
  }
});
if (new URLSearchParams(location.search).get('clean') === '1')
  document.body.classList.add('clean');
select(0);
challenge.loadShared();
addEventListener('hashchange', () => {
  if (!challenge.open) challenge.loadShared();
});
let previous = performance.now();
document.addEventListener('visibilitychange', () => {
  previous = performance.now();
  input.reset();
  if (document.hidden && mode && !paused && !challenge.open && !delay) pause();
});
function frame(now) {
  const dt = Math.max(0, Math.min(1000, now - previous));
  previous = now;
  requestAnimationFrame(frame);
  if (unavailable) return;
  if (challenge.open) {
    challenge.tick(dt);
    return;
  }
  if (paused) {
    if (dirty) renderer.render(scene, camera);
    dirty = false;
    return;
  }
  if (impacts.length) impacts = impacts.filter((p) => (p.age += dt) < 680);
  if (replayTime !== null) {
    replayTime += dt;
    if (replayTime >= clip.duration) toggleReplay();
  } else if (delay) {
    delay -= dt;
    if (delay <= 0) {
      if (autoReplay) toggleReplay();
      else start();
    }
  } else {
    if (!waiting) accumulator += dt;
    while (accumulator >= STEP && !delay) {
      accumulator -= STEP;
      input.tick(STEP);
      left -= STEP;
      if (left === 10000) cheer('最後衝');
      const events = tick(boards, left, drops, mode ? [3.4, 1.9, 1][level] : 1);
      drops.fill(false);
      history.record(boards, left, events);
      if (events) broadcast.record(boards, left);
      events?.forEach((event, i) => {
        if (event) feedback(i, event);
      });
      const result = winner(boards, left);
      if (result !== null) finish(result);
    }
  }
  const replay = replayTime === null ? null : sampleReplay(clip, replayTime);
  const view = replay?.boards ?? boards;
  const active = reducedMotion.matches
    ? []
    : (replay?.impacts ?? impacts).filter(
        ({ event: e, age }) =>
          age < (e.sent ? 680 : e.lines ? 450 : e.travel ? 180 : 140),
      );
  if (replay) {
    const title =
      names[clip.side] +
      ' · ' +
      clip.title +
      (replay.impact
        ? ' +' +
          clip.gain +
          '｜消' +
          clip.event.lines +
          (clip.event.blocked ? ' 守' + clip.event.blocked : '') +
          (clip.event.sent ? ' 攻' + clip.event.sent : '')
        : '');
    if (replayLabel.textContent !== title) replayLabel.textContent = title;
    replayLabel.className = clip.side ? 'pink' : 'blue';
    replayLabel.style.setProperty('--progress', replay.progress * 100 + '%');
  } else ink(dt);
  updateGuess();
  hud.render(view, replay?.left ?? left, dt);
  broadcast.render(replay?.left ?? left);
  updateFaces(view, replay ? null : winner(boards, left), dt);
  solo.render(boards[0], !delay);
  // Keep the composited WebGL image between board steps. The handwriting,
  // clock and HUD above are driven independently.
  if (
    !dirty &&
    !active.length &&
    view.every((b, i) => {
      const last = drawn[i];
      return (
        last &&
        last.shape === b.shape &&
        last.x === b.x &&
        last.y === b.y &&
        last.grid === b.grid &&
        last.dead === b.dead
      );
    })
  )
    return;
  dirty = false;
  cubes.count = ghost.count = 0;
  view.forEach((b, i) => {
    drawn[i] = { shape: b.shape, x: b.x, y: b.y, grid: b.grid, dead: b.dead };
    const score = $('.stats').children[i].querySelector('b');
    const value = String(b.score).padStart(5, '0');
    if (score.textContent !== value) {
      score.textContent = value;
      const stats = document
        .querySelectorAll('.record')
        [i].querySelectorAll('b');
      [b.cleared, b.attacks, b.bestCombo].forEach(
        (v, k) => (stats[k].textContent = v),
      );
    }
    const draw = (rows, x, y, mesh) =>
      rows.forEach((row, j) =>
        row.forEach((v, k) => {
          if (v) cube(1.5 + 14 * i + x + k, H - 0.5 - y - j, v, 1, mesh);
        }),
      );
    draw(b.grid, 0, 0);
    if (!b.dead) {
      draw(b.shape, b.x, b.landing ?? b.dropY(), ghost);
      draw(b.shape, b.x, b.y);
    }
  });
  glints.count = trails.count = 0;
  active.forEach(drawImpact);
  dirty = active.length > 0;
  for (const mesh of [cubes, ghost, glints, trails]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
