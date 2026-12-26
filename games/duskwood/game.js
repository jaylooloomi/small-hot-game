import {
  create,
  apply,
  next,
  choose,
  targets,
  moves,
  connected,
  resolve,
} from './rules.js';
import { sync, render, picking, lightning } from './scene.js';
const $ = (id) => document.getElementById(id);
let seed,
  s,
  mode,
  selected,
  action,
  elapsed,
  wait,
  paused,
  speed = 1,
  queue = [],
  clock = 0,
  last = 0;
const automated = () => !mode || (mode === 1 && s.side);
const active = () => s.units.filter((u) => u.team === s.side);
function start(same = false) {
  mode = $('mode').selectedIndex;
  if (!same) seed = (Math.random() * 4294967296) >>> 0;
  s = create(seed, mode === 1);
  selected = s.units[0];
  paused = false;
  action = null;
  queue = [];
  wait = 0.8;
  $('brush').hidden = !!mode;
  $('brush').selectedIndex = 0;
  update();
}
function update() {
  if (!active().includes(selected)) selected = active()[0];
  const opts = new Map();
  if (!automated() && !s.win) {
    for (const [p, path] of moves(s, selected))
      if (path.length <= s.ap) opts.set(p, 0x64fbff);
    for (const v of targets(s, selected)) opts.set(v.p, 0xff4935);
  }
  sync(s, seed, opts, selected?.p);
  $('world').textContent =
    ['霧松林', '冰月谷', '琥珀丘', '紫夜沼'][seed % 4] +
    ' ・ 第 ' +
    s.round +
    ' 輪';
  $('hp').innerHTML = ['#65e9ff', '#ff8b75']
    .map(
      (c, i) =>
        '<span style="color:' +
        c +
        '">♥ ' +
        s.units.reduce((n, u) => n + (u.team === i ? u.hp : 0), 0) +
        '</span>',
    )
    .join('　');
  $('turn').textContent =
    s.win ||
    (s.side ? '赤焰' : '霜月') + '　' + '◆'.repeat(s.ap) + '◇'.repeat(3 - s.ap);
  $('note').textContent = s.win
    ? mode
      ? '重演或換境再戰'
      : '即將進入下一境'
    : !mode
      ? '選工具暫停，點棋格改造'
      : (mode === 1 ? '金晶 ' + s.count + '/3　' : '') +
        (automated()
          ? '守衛行動中'
          : (selected.mage ? '術士' : '劍士') + ' ♥ ' + selected.hp);
  $('step').textContent = !mode
    ? paused
      ? '繼續'
      : '暫停'
    : s.win
      ? '再戰'
      : '結束回合';
}
$('brush').onchange = () => {
  if ($('brush').selectedIndex) {
    paused = true;
    action = null;
    update();
  }
};
function edit(i) {
  const type = $('brush').selectedIndex;
  if (!type || s.win) return;
  wait = 0.45;
  const u = s.units.find((v) => v.p === i);
  if (type === 5) {
    lightning(i);
    if (!u) return;
    if (u) {
      u.hp -= 2;
      resolve(s);
    }
  } else {
    if (u) return;
    const walls = new Set(s.walls);
    if (type <= 2) walls.add(i);
    else walls.delete(i);
    if (!connected(walls)) {
      $('note').textContent = '請保留通路';
      return;
    }
    s.walls = walls;
    if (type === 6) s.terrain.delete(i);
    else s.terrain.set(i, type);
  }
  update();
}
picking((i) => {
  if (i < 0 || queue.length || s.win) return;
  if (action) {
    if (mode || !$('brush').selectedIndex) return;
    action = null;
  }
  if (!mode) return edit(i);
  if (automated()) return;
  const v = s.units.find((u) => u.p === i);
  if (v?.team === s.side) {
    selected = v;
    update();
    return;
  }
  if (v && targets(s, selected).includes(v)) queue = [{ u: selected, v }];
  else {
    const path = moves(s, selected).get(i);
    if (path?.length <= s.ap) queue = path.map((p) => ({ u: selected, p }));
  }
  wait = 0;
});
$('step').onclick = () => {
  if (!mode) {
    paused = !paused;
    if (paused) action = null;
  } else if (s.win) return start();
  else if (!automated() && !action && !queue.length) next(s);
  update();
};
$('help').onclick = () => document.querySelector('dialog').showModal();
$('mode').onchange = $('fresh').onclick = () => start();
$('retry').onclick = () => start(true);
$('speed').onclick = () => {
  $('speed').textContent = (speed = speed === 4 ? 1 : speed * 2) + '×';
};
document.body.classList.toggle(
  'clean',
  new URLSearchParams(location.search).get('clean') === '1',
);
window.onkeydown = (e) => {
  if (e.key.toLowerCase() === 'h') document.body.classList.toggle('clean');
};
function frame(now) {
  const dt = Math.min(0.15, (now - last) / 1000);
  last = now;
  clock += dt;
  if (!paused && !document.querySelector('dialog').open) {
    wait -= dt * speed;
    if (action) {
      elapsed += dt * speed;
      if (elapsed >= 0.45) {
        apply(s, action);
        action = null;
        if (!mode && s.round > 40 && !s.win) s.win = '平局';
        if (s.win) queue = [];
        wait = s.win ? 3 : queue.length ? 0.04 : 0.42;
        update();
      }
    } else if (wait <= 0) {
      if (s.win) {
        if (!mode) start();
      } else if (queue.length || automated()) {
        action = queue.shift() || choose(s);
        elapsed = 0;
        if (!action) {
          next(s);
          wait = 0.4;
          update();
        }
      }
    }
  }
  render(s, clock, action, elapsed / 0.45);
  requestAnimationFrame(frame);
}
start();
requestAnimationFrame(frame);
