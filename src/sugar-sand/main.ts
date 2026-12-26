import { GuessRun, personalBest, saveCard } from './result';
import { SandSound } from './sound';
import { letters } from './letters';
import { Sand, SIZE } from './sand';
import { studio } from './render';
import { animate, handwriting, Trace, type Sample } from './path';

const el = <T extends Element>(q: string) => document.querySelector<T>(q)!;
let settle = 24;
const sound = new SandSound();
const audioButton = el<HTMLButtonElement>('#sound'),
  timer = el<HTMLElement>('#timer');
audioButton.onclick = async () => {
  try {
    const on = await sound.toggle();
    audioButton.textContent = on ? '有聲' : '靜音';
    audioButton.setAttribute('aria-pressed', String(on));
  } catch {
    audioButton.textContent = '無音效';
    audioButton.disabled = true;
  }
};
const view = studio(el('section'), () => {
    settle = 24;
  }),
  sand = new Sand();
const flavors: [string, string, string, number][] = [
  ['焦糖脆糖', '#ed9626', '#fff7ad', 0.93],
  ['草莓奶霜', '#f26687', '#fff3e0', 0.78],
  ['抹茶拿鐵', '#83aa41', '#ffffbf', 0.88],
  ['黑糖可可', '#874126', '#d9863c', 0.82],
  ['芋泥牛奶', '#b58ae5', '#fcf1dc', 0.77],
  ['海鹽蘇打', '#40bbcf', '#d6fffd', 0.87],
];
const taste = el<HTMLSelectElement>('#taste'),
  speed = el<HTMLSelectElement>('#speed');
const run = new GuessRun(),
  save = el<HTMLButtonElement>('#save');
const play = el<HTMLButtonElement>('#play'),
  again = el<HTMLButtonElement>('#again');
const output = el('output'),
  hint = el('aside'),
  seal = el<HTMLElement>('#seal'),
  svg = el('svg');
taste.add(new Option('口味輪播', '-1'));
flavors.forEach(([name], i) => taste.add(new Option(name, String(i))));
const names = Object.keys(letters);
const modes = [...document.querySelectorAll('#modes button')];
type Mode = 'show' | 'trace' | 'guess';
let mode: Mode = 'show',
  choice = 0,
  round = 0,
  paused = false,
  elapsed = 0,
  pace = 1;
let name = '',
  strokes: Sample[][] = [],
  path: Sample[] = [],
  trace: Trace | undefined;
let strokeIndex = 0,
  points = 0,
  answered = false,
  flavor = -1;
let lastGrain: Sample | undefined;
const starts = new Map<Sample, Sample[]>();
let pointer: number | undefined;
let page = 0;
const pageButton = el<HTMLButtonElement>('#page');
pageButton.onclick = () => {
  page = 1 - page;
  choice = page * 6;
  start();
};
const buttons = ['輪播', ...names].map((label, i) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => {
    if (mode === 'guess') {
      if (!answered && !paused) answer(label);
      return;
    }
    choice = i - 1;
    start();
  };
  el('nav').insertBefore(b, pageButton);
  return b;
});
function answer(label: string) {
  answered = true;
  timer.hidden = true;
  const win = label === name;
  const earned = run.submit(win, elapsed / path.length);
  const best = personalBest('guess', run.total);
  output.textContent = win
    ? `猜中「${name}」 + ${earned} 分 · ${run.streak} 連中 共 ${run.total} 分`
    : `${label ? '再試一次' : '時間到'} · 答案是「${name}」`;
  hint.textContent = '個人最佳 ' + best + ' 分 · 寫完換題';
  buttons.forEach((b) => {
    b.disabled = true;
    b.setAttribute('aria-pressed', String(b.textContent === name));
    b.classList.toggle('active', b.textContent === name);
  });
}
function start() {
  settle = 24;
  pointer = undefined;
  paused = false;
  elapsed = 0;
  answered = false;
  strokeIndex = 0;
  points = 0;
  pace = 0.9 + Math.random() * 0.2;
  sand.clear();
  save.hidden = true;
  seal.hidden = true;
  svg.replaceChildren();
  const guessing = mode === 'guess',
    writing = mode === 'trace';
  timer.hidden = !guessing;
  timer.style.transform = 'scaleX(1)';
  // Pair similar openings so the first stroke does not give the answer away.
  const pairs = [
    ['福', '祝'],
    ['花', '茶'],
    ['吉', '志'],
    ['木', '本'],
    ['米', '果'],
    ['春', '心'],
  ];
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  const options = pairs.slice(0, 3).flat();
  const pool = options.filter((n) => n !== name);
  name = guessing
    ? pool[Math.floor(Math.random() * pool.length)]
    : names[choice < 0 ? round % names.length : choice];
  flavor =
    +taste.value < 0
      ? flavor < 0
        ? 0
        : (flavor + 1 + Math.floor(Math.random() * (flavors.length - 1))) % flavors.length
      : +taste.value;

  const [title, color, accent, fleck] = flavors[flavor];
  view.flavor(color, accent, fleck);
  document.body.style.setProperty('--sugar', color);
  strokes = handwriting(letters[name]);
  path = animate(strokes);
  starts.clear();
  for (const stroke of strokes) starts.set(stroke[0], stroke);
  trace = undefined;
  page = choice < 0 ? Math.floor((round % names.length) / 6) : Math.floor(choice / 6);
  pageButton.hidden = guessing;
  pageButton.textContent = page ? '‹' : '›';
  buttons.forEach((b, i) => {
    b.hidden = guessing ? !options.includes(b.textContent!) : i !== 0 && Math.floor((i - 1) / 6) !== page;
    b.disabled = false;
    b.setAttribute('aria-pressed', String(!guessing && choice === i - 1));
    b.classList.toggle('active', !guessing && choice === i - 1);
  });
  speed.hidden = writing;
  play.hidden = writing;
  play.textContent = '暫停';
  again.textContent = guessing ? '換題' : '重寫';
  output.textContent = guessing
    ? `越早猜中分數越高 · ${run.streak} 連中 共 ${run.total} 分`
    : `第 ${round + 1} 回　·　${name}　·　${title}`;
  hint.textContent = guessing ? '點上方的字搶答' : '拖曳撥砂 · 點兩下切換全景';
  if (writing) nextStroke();
}
function nextStroke() {
  trace = new Trace(strokes[strokeIndex]);
  lastGrain = trace.tip;
  sand.refill(trace.stroke);
  hint.textContent = '按住紅點，沿虛線推向空心圈';
  output.textContent = `${name} · 第 ${strokeIndex + 1} / ${strokes.length} 筆${strokeIndex ? ' · 均分 ' + Math.round(points / strokeIndex) : ''}`;
  const end = trace.stroke.at(-1)!;
  svg.innerHTML =
    strokes
      .slice(strokeIndex)
      .map((line, i) => {
        const coords = line
          .filter((_, j) => j % 4 === 0 || j === line.length - 1)
          .map((p) => p.x + ',' + p.y)
          .join(' ');
        return `<polyline points="${coords}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${i ? 'stroke="#8d624025" stroke-width="12"' : 'stroke="#af4933" stroke-width="4" stroke-dasharray="4 10"'}/>`;
      })
      .join('') +
    `<circle cx="${end.x}" cy="${end.y}" r="10" fill="none" stroke="#b73d22" stroke-width="3"/><circle id="tip" r="12" fill="#c33e24" stroke="white" stroke-width="3"/>`;
  updateTip();
}
function updateTip() {
  const tip = el('#tip');
  tip.setAttribute('cx', String(trace!.tip.x));
  tip.setAttribute('cy', String(trace!.tip.y));
}
function finishStroke() {
  points += trace!.score;
  pointer = undefined;
  if (++strokeIndex < strokes.length) {
    nextStroke();
    return;
  }
  trace = undefined;
  svg.replaceChildren();
  const score = Math.round(points / strokes.length);
  const best = personalBest(name, score);
  save.hidden = false;
  save.onclick = () => {
    view.draw(sand.height, 0, 0, 0, 0, false, false);
    saveCard(view.canvas, name, flavors[flavor][0], score, seal.textContent!);
  };
  seal.textContent = score >= 95 ? '上品' : score >= 80 ? '佳作' : '完成';
  seal.hidden = false;
  output.textContent = `「${name}」${score} 分 · 個人最佳 ${best} 分`;
  hint.textContent = '越貼近虛線，分數越高';
  play.hidden = false;
  play.textContent = '下一字';
}
modes.forEach((b, i) =>
  b.addEventListener('click', () => {
    mode = (['show', 'trace', 'guess'] as const)[i];
    modes.forEach((m) => {
      m.classList.toggle('active', b === m);
      m.setAttribute('aria-pressed', String(b === m));
    });
    document.body.classList.remove('clean');
    run.reset();
    start();
  }),
);
taste.onchange = () => {
  if (mode === 'guess') run.reset();
  start();
};
again.onclick = () => {
  round++;
  if (mode === 'guess') run.reset();
  start();
};
play.onclick = () => {
  if (mode === 'trace') {
    choice = (names.indexOf(name) + 1) % names.length;
    round++;
    start();
    return;
  }
  settle = 24;
  paused = !paused;
  if (mode === 'guess') buttons.forEach((b) => (b.disabled = answered || paused));
  play.textContent = paused ? '繼續' : '暫停';
};
function toggle() {
  document.body.classList.toggle('clean');
}
if (new URLSearchParams(location.search).get('clean') === '1') toggle();
el('#hide').addEventListener('click', toggle);
view.canvas.ondblclick = () => {
  if (mode === 'show' || document.body.classList.contains('clean')) toggle();
};
window.onkeydown = (e) => {
  if (e.key.toLowerCase() === 'h') toggle();
};
const position = (e: PointerEvent) => ({
  x: (e.offsetX * SIZE) / view.canvas.clientWidth,
  y: (e.offsetY * SIZE) / view.canvas.clientHeight,
});
view.canvas.onpointerdown = (e) => {
  if (pointer !== undefined) return;
  if (trace && !trace.begin(position(e))) {
    hint.textContent = '從紅點開始，按住再拖曳';
    return;
  }
  settle = 24;
  pointer = e.pointerId;
  view.canvas.setPointerCapture(pointer);
};
view.canvas.onlostpointercapture = (e) => {
  if (pointer === e.pointerId) {
    pointer = undefined;
    settle = 24;
  }
};
view.canvas.onpointermove = (e) => {
  if (pointer !== e.pointerId) return;
  settle = 24;
  sound.scrape(0.7);
  const p = position(e);
  if (mode === 'trace') {
    if (!trace) return;

    trace.move(p, (sample) => {
      sand.drag(sample, lastGrain!);
      lastGrain = sample;
    });
    if (!trace.last) {
      pointer = undefined;
      hint.textContent = '偏離筆畫了，從紅點接著寫';
    } else hint.textContent = '沿虛線推向空心圈';
    if (trace.done) finishStroke();
    else updateTip();
  } else {
    const scale = SIZE / view.canvas.clientWidth;
    sand.push(p.x, p.y, e.movementX * scale, e.movementY * scale);
  }
};

let last = performance.now();
function frame(now: number) {
  const delta = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  if ((mode === 'trace' || paused) && settle <= 0) {
    requestAnimationFrame(frame);
    return;
  }
  if (settle > 0) settle--;
  if (mode === 'trace') {
    sand.relax();
    view.draw(
      sand.height,
      trace?.tip.x ?? 0,
      trace?.tip.y ?? 0,
      trace ? sand.mound : 0,
      0.45,
      false,
      !!trace && pointer !== undefined,
    );
  } else {
    const prev = Math.floor(elapsed);
    if (!paused) elapsed += delta * +speed.value * 235 * pace;
    const index = Math.floor(elapsed);
    for (let i = prev; i < Math.min(path.length, index); i++) {
      const p = path[i],
        stroke = starts.get(p);
      if (stroke) sand.refill(stroke);
      else if (p.r > 0) sand.drag(p, path[i - 1]);
    }
    const p = path[Math.min(index, path.length - 1)];
    const after = elapsed - path.length;
    if (mode === 'guess' && !answered) {
      if (after >= 0) answer('');
      else timer.style.transform = 'scaleX(' + -after / path.length + ')';
    }
    const sweep = after > 550;
    const blade = sweep ? Math.min(SIZE, Math.floor((after - 550) * 1.55)) : 0;
    if (!paused && (sweep || (after < 0 && p.r > 0))) sound.scrape(sweep ? 1 : p.r / 18);
    if (sweep) sand.sweep(blade);
    else if (!paused) sand.relax();
    view.draw(
      sand.height,
      p.x,
      sweep ? blade : p.y,
      after < 0 && p.r > 0 ? sand.mound : 0,
      0.32 + 0.23 * Math.sin(elapsed * 0.004),
      sweep,
      after < 0 || sweep,
    );
    if (blade === SIZE) {
      round++;
      start();
    }
  }
  requestAnimationFrame(frame);
}
start();
requestAnimationFrame(frame);
