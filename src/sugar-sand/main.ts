import { decode, encode, maxBytes } from './artwork';
import { afterDragTap } from './tap';
import { menu, recipe } from './recipes';
import { Sketch } from './sketch';
import { flavors } from './flavors';
import { showBook } from './bookDialog';
import { Book, Practice, grade, thumbnail } from './book';
import { quiz, readSeed, quizLink, quizFrame, count, seconds } from './quiz';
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
const book = new Book(names);
const dialog = el<HTMLDialogElement>('#book');
const retry = el<HTMLButtonElement>('#retry');
let practice = new Practice();
const modes = [...document.querySelectorAll('#modes button')];
type Mode = 'show' | 'trace' | 'guess' | 'draw' | 'loop';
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
  answered = false,
  flavor = -1;
let lastGrain: Sample | undefined;
const starts = new Map<Sample, Sample[]>();
let pointer: number | undefined;
let sweeping = false;
let lastTouch = { x: 0, y: 0 };
let page = 0;
const params = new URLSearchParams(location.search);
const requested = readSeed(params.get('quiz'));
let seed = requested ?? Math.floor(Math.random() * 4294967296);
let questions = quiz(seed);
let question = 0,
  quizTime = 0,
  correct = 0,
  total = 0,
  summary = false;
const counter = el('#number'),
  clock = el('#clock'),
  sum = el('#total');
const copy = el<HTMLButtonElement>('#copy');
const newSet = () => {
  seed = Math.floor(Math.random() * 4294967296);
  questions = quiz(seed);
  question = correct = total = 0;
};
copy.onclick = async () => {
  const link = quizLink(location.href, seed);
  try {
    await navigator.clipboard.writeText(link);
    copy.textContent = '已複製 ✓';
    setTimeout(() => (copy.textContent = '複製同題連結'), 2000);
  } catch {
    window.prompt('複製六題挑戰連結', link);
  }
};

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
    if (mode === 'trace' && i === 0) {
      openBook();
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
  total += earned;
  if (win) correct++;
  const best = personalBest('guess', run.total);
  sum.textContent = total + ' 分';
  clock.textContent = win ? '答對了' : label ? '答錯了' : '時間到';

  output.textContent = win
    ? `猜中「${name}」 +${earned} 分 · ${run.streak} 連中`
    : `${label ? '再試一次' : '時間到'} · 答案是「${name}」`;
  hint.textContent = '連勝最佳 ' + best + ' 分 · 寫完換題';
  buttons.forEach((b) => {
    b.disabled = true;
    b.classList.toggle('miss', !!label && !win && b.textContent === label);
    b.setAttribute('aria-pressed', String(b.textContent === name));
    b.classList.toggle('active', b.textContent === name);
  });
}
const sketch = new Sketch();
let sweets = false;
function showSweets() {
  sweets = true;
  lap = 0;
  mode = 'loop';
  start();
}
const palette = el<HTMLElement>('#palette');
const undo = el<HTMLButtonElement>('#undo');
const redo = el<HTMLButtonElement>('#redo');
const brush = el<HTMLSelectElement>('#brush');
const ink = new Map<Sample, number>();
let selected = 0,
  lap = 0;
const swatches = flavors.map(([title, base, accent], i) => {
  const b = document.createElement('button');
  b.title = title;
  b.setAttribute('aria-label', title);
  b.style.setProperty('--base', base);
  b.style.setProperty('--accent', accent);
  b.onclick = () => {
    selected = i;
    drawStatus();
  };
  palette.append(b);
  return b;
});
function drawStatus() {
  const empty = !sketch.lines.length;
  swatches.forEach((b, i) => b.setAttribute('aria-pressed', String(i === selected)));
  document.body.style.setProperty('--sugar', flavors[selected][1]);
  undo.disabled = !sketch.canUndo;
  redo.disabled = !sketch.canRedo;
  again.disabled = play.disabled = save.disabled = empty;
  hint.textContent = empty ? '在盤上寫字或畫圖，點一下就能落砂' : '';
  output.textContent = sketch.full
    ? '砂盤已滿 · 可復原或循環展演'
    : flavors[selected][0] + ' · ' + sketch.lines.length + ' 筆 · 本頁暫存';
}
const examples = el<HTMLSelectElement>('#examples');
menu.forEach((name, i) => examples.add(new Option(name, String(i))));
examples.add(new Option('甜點輪播', '-1'));
const fileInput = document.createElement('input');
fileInput.type = 'file';
fileInput.accept = '.json,application/json';
fileInput.onchange = async () => {
  const file = fileInput.files?.[0];
  fileInput.value = '';
  if (!file || mode !== 'draw' || sketch.active) return;
  const original = sketch.lines;
  try {
    if (file.size > maxBytes) throw Error('File too large');
    const lines = decode(await file.text());
    if (mode !== 'draw' || sketch.active || original !== sketch.lines) return;
    sketch.commit(lines);
    sketch.redraw(sand);
    settle = 24;
    drawStatus();
    output.textContent = '已開啟 · 可按復原回到上一幅';
  } catch {
    if (mode === 'draw' && original === sketch.lines)
      output.textContent = '無法開啟，請選擇有效的作品檔';
  }
};
examples.onchange = () => {
  const action = examples.value;
  const index = Number(action);
  examples.value = '';
  if (sketch.active || mode !== 'draw') return;
  if (action === 'import') return fileInput.click();
  if (action === 'export') {
    if (!sketch.lines.length) {
      output.textContent = '先畫一筆或選擇甜點範本';
      return;
    }
    const link = document.createElement('a');
    link.download = 'sugar-' + Date.now() + '.sugar.json';
    link.href = URL.createObjectURL(new Blob([encode(sketch.lines)], { type: 'application/json' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    return;
  }
  if (index === -1) {
    showSweets();
    return;
  }
  sketch.commit(recipe(index));
  sketch.redraw(sand);
  settle = 24;
  drawStatus();
};
function historyEdit(action: 'undo' | 'redo' | 'clear') {
  if (mode !== 'draw' || sketch.active) return;
  sketch[action]();
  sketch.redraw(sand);
  settle = 24;
  drawStatus();
}
undo.onclick = () => historyEdit('undo');
redo.onclick = () => historyEdit('redo');
function setupDrawing() {
  const edit = mode === 'draw';
  palette.hidden = !edit;
  el<HTMLElement>('#tools').hidden = !edit;
  speed.hidden = edit;
  taste.hidden = true;
  again.textContent = edit ? '清盤' : '回畫盤';
  save.hidden = !edit;
  play.hidden = false;
  if (edit) {
    sketch.redraw(sand);
    play.textContent = '循環展演';
    save.onclick = () => {
      view.draw(sand.height, undefined, sand);
      saveCard(view.canvas, '自由創作', sketch.lines.length + ' 筆', null, '手作');
    };
    drawStatus();
  } else {
    lap++;
    play.textContent = '暫停';
    const source = sweets ? new Sketch() : sketch;
    const dessert = (lap - 1) % menu.length;
    if (sweets) source.commit(recipe(dessert));
    strokes = source.playback();
    path = animate(strokes);
    starts.clear();
    strokes.forEach((stroke, i) => {
      starts.set(stroke[0], stroke);
      ink.set(stroke[0], source.lines[i].tint);
    });
    output.textContent =
      (sweets ? menu[dessert] : '我的作品') + ' · 第 ' + lap + ' 回 · ' + strokes.length + ' 筆';
    hint.textContent = '';
  }
}
function start() {
  sketch.finish();
  ink.clear();
  trace = undefined;
  play.disabled = again.disabled = save.disabled = false;
  const custom = mode === 'draw' || mode === 'loop';
  el<HTMLElement>('nav').hidden = custom;
  palette.hidden = el<HTMLElement>('#tools').hidden = true;
  document.body.classList.toggle('drawing', custom);

  settle = 24;
  pointer = undefined;
  sweeping = false;
  paused = false;
  elapsed = 0;
  answered = false;
  strokeIndex = 0;
  practice = new Practice();
  retry.hidden = true;
  pace = 0.9 + Math.random() * 0.2;
  sand.clear();
  save.hidden = true;
  seal.hidden = true;
  svg.replaceChildren();
  const guessing = mode === 'guess',
    writing = mode === 'trace';
  quizTime = 0;
  summary = false;
  document.body.classList.toggle('quiz', guessing);
  el<HTMLElement>('#round').hidden = copy.hidden = !guessing;
  counter.textContent = '第 ' + (question + 1) + ' / ' + count + ' 題';
  sum.textContent = total + ' 分';
  clock.textContent = seconds + ' 秒';
  timer.hidden = !guessing;
  timer.style.transform = 'scaleX(1)';
  document.body.classList.toggle('writing', writing);
  if (custom) {
    setupDrawing();
    return;
  }
  if (writing && choice < 0) choice = round % names.length;
  buttons[0].id = writing ? 'bookLink' : '';
  buttons[0].textContent = writing ? '印譜' : '輪播';
  const current = questions[question];
  name = guessing ? current.name : names[choice < 0 ? round % names.length : choice];
  flavor =
    +taste.value < 0
      ? flavor < 0
        ? 0
        : (flavor + 1 + Math.floor(Math.random() * (flavors.length - 1))) % flavors.length
      : +taste.value;

  const [title, color, accent, fleck] = flavors[flavor];
  view.flavor(color, accent, fleck);
  document.body.style.setProperty('--sugar', color);
  strokes = guessing ? current.strokes : handwriting(letters[name]);
  path = animate(strokes);
  starts.clear();
  for (const stroke of strokes) starts.set(stroke[0], stroke);
  trace = undefined;
  page = choice < 0 ? Math.floor((round % names.length) / 6) : Math.floor(choice / 6);
  pageButton.hidden = guessing;
  pageButton.textContent = page ? '‹' : '›';
  buttons.forEach((b, i) => {
    const key = current.choices.indexOf(b.textContent!) + 1;
    b.dataset.key = String(key);
    b.style.order = guessing ? String(key) : '';
    b.classList.remove('miss');
    if (guessing && key) b.setAttribute('aria-label', key + ' ' + b.textContent);
    else b.removeAttribute('aria-label');
    b.hidden = guessing ? !key : i !== 0 && Math.floor((i - 1) / 6) !== page;
    b.disabled = false;
    b.setAttribute('aria-pressed', String(!guessing && choice === i - 1));
    b.classList.toggle('active', !guessing && choice === i - 1);
  });
  speed.hidden = writing || guessing;
  taste.hidden = guessing;
  play.hidden = writing;
  play.textContent = '暫停';
  again.textContent = guessing ? '新題組' : '重寫';
  output.textContent = guessing
    ? `按 1–6 搶答 · ${run.streak} 連中`
    : `第 ${round + 1} 回　·　${name}　·　${title}`;
  hint.textContent = guessing ? '點選答案或按 1–6' : '拖曳撥砂 · 點兩下切換全景';
  updateMedals();
  if (writing) nextStroke();
}
function nextStroke() {
  trace = new Trace(strokes[strokeIndex]);
  lastGrain = trace.tip;
  sand.refill(trace.stroke);
  hint.textContent = '按住紅點，沿虛線推向空心圈';
  output.textContent = practice.retry
    ? `重練第 ${strokeIndex + 1} 筆 · 原本 ${practice.attempts[strokeIndex].score} 分`
    : `${name} · 第 ${strokeIndex + 1} / ${strokes.length} 筆${strokeIndex ? ' · 均分 ' + practice.score : ''}`;
  const end = trace.stroke.at(-1)!;
  svg.innerHTML =
    strokes
      .slice(strokeIndex, practice.retry ? strokeIndex + 1 : undefined)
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

function updateMedals() {
  buttons.forEach((b, i) => {
    delete b.dataset.medal;
    if (mode !== 'trace') return;
    if (!i) {
      b.setAttribute('aria-label', `糖砂印譜，已集 ${book.entries.size} 字`);
      return;
    }
    const record = book.entries.get(names[i - 1]);
    if (!record) return;
    b.dataset.medal = record.score >= 95 ? 'master' : 'done';
    b.setAttribute('aria-label', `${names[i - 1]}，最佳 ${record.score} 分`);
  });
}
function openBook() {
  showBook(dialog, book, name, (n) => {
    if (n === name && trace) return;
    choice = names.indexOf(n);
    start();
  });
}

// Replay the actual pointer paths, including earlier deviations. Keep the
// omitted stroke empty so its joins can be written again on the same board.
function rebuild(omit = -1) {
  sand.clear();
  practice.attempts.forEach((attempt, i) => {
    if (i === omit) return;
    sand.refill(strokes[i]);
    let previous = strokes[i][0];
    for (const p of attempt.samples) {
      sand.drag(p, previous);
      previous = p;
    }
  });
  settle = 24;
}
for (const button of [...swatches, undo, redo, again, save, play, retry]) afterDragTap(button);
retry.onclick = () => {
  strokeIndex = practice.weakest;
  practice.retry = true;
  retry.hidden = save.hidden = seal.hidden = play.hidden = true;
  rebuild(strokeIndex);
  nextStroke();
};
function finishStroke() {
  const editing = practice.retry;
  const { improved, previous } = practice.finish(strokeIndex, trace!.score);
  pointer = undefined;
  if (!editing && ++strokeIndex < strokes.length) {
    nextStroke();
    return;
  }
  if (editing && !improved) rebuild();
  trace = undefined;
  svg.replaceChildren();
  const score = practice.score;
  const old = book.entries.get(name)?.score;
  const best = book.record(name, score, () => {
    view.draw(sand.height);
    return thumbnail(view.canvas);
  });
  updateMedals();
  save.hidden = false;
  save.onclick = () => {
    view.draw(sand.height);
    saveCard(view.canvas, name, flavors[flavor][0], score, seal.textContent!);
  };
  seal.textContent = grade(score);
  seal.hidden = false;
  output.textContent = `「${name}」${score} 分 · 最佳 ${best.score} 分`;
  const weak = practice.weakest;
  retry.hidden = practice.attempts[weak].score === 100;
  retry.textContent = `重練第 ${weak + 1} 筆 · ${practice.attempts[weak].score} 分`;
  hint.textContent = editing
    ? improved
      ? `第 ${strokeIndex + 1} 筆進步 ${practice.attempts[strokeIndex].score - previous!} 分`
      : '保留原本較好的筆跡'
    : old === undefined
      ? `已收入印譜 · ${book.entries.size} / ${names.length}`
      : score > old
        ? `新紀錄 · 進步 ${score - old} 分`
        : '點印譜查看收藏';
  play.hidden = false;
  play.textContent = '下一字';
}
modes.forEach((b, i) =>
  b.addEventListener('click', () => {
    mode = (['show', 'trace', 'guess', 'draw'] as const)[i];
    modes.forEach((m) => {
      m.classList.toggle('active', b === m);
      m.setAttribute('aria-pressed', String(b === m));
    });
    document.body.classList.remove('clean');
    run.reset();
    question = total = correct = 0;
    start();
  }),
);
taste.onchange = () => {
  if (mode === 'trace' && trace) {
    flavor = +taste.value < 0 ? (flavor + 1) % flavors.length : +taste.value;
    const [, base, accent, fleck] = flavors[flavor];
    view.flavor(base, accent, fleck);
    document.body.style.setProperty('--sugar', base);
    settle = 24;
    return;
  }
  if (mode === 'guess') run.reset();
  start();
};
again.onclick = () => {
  if (mode === 'draw') {
    historyEdit('clear');
    return;
  }
  if (mode === 'loop') {
    mode = 'draw';
    start();
    return;
  }
  round++;
  if (mode === 'guess') {
    run.reset();
    newSet();
  }
  start();
};
play.onclick = () => {
  if (mode === 'draw') {
    if (!sketch.lines.length || sketch.active) return;
    sweets = false;
    lap = 0;
    mode = 'loop';
    start();
    return;
  }
  if (mode === 'trace') {
    choice = names.indexOf(book.suggest(name));
    round++;
    start();
    return;
  }
  settle = 24;
  paused = !paused;
  if (mode === 'guess') buttons.forEach((b) => (b.disabled = answered || paused));
  play.textContent = paused ? '繼續' : '暫停';
  if (mode === 'guess')
    clock.textContent = paused
      ? '已暫停'
      : summary
        ? '本輪結算'
        : answered
          ? '已揭曉'
          : quizFrame(quizTime, path.length, false).remaining + ' 秒';
};
function toggle() {
  document.body.classList.toggle('clean');
  if (document.body.classList.contains('clean') && document.activeElement instanceof HTMLElement)
    document.activeElement.blur();
}

el('#hide').addEventListener('click', toggle);
view.canvas.ondblclick = () => {
  if (mode === 'show' || document.body.classList.contains('clean')) toggle();
};
window.onkeydown = (e) => {
  if (dialog.open) return;
  if (mode === 'draw' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    historyEdit(e.shiftKey ? 'redo' : 'undo');
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.key.toLowerCase() === 'h' || (e.key === 'Escape' && document.body.classList.contains('clean')))
    toggle();
  if (mode === 'guess') {
    if (!answered && !paused && /^[1-6]$/.test(e.key)) answer(questions[question].choices[Number(e.key) - 1]);
    if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      play.click();
    }
    if (e.key.toLowerCase() === 'p') play.click();
  }
};
const position = (e: PointerEvent) => ({
  x: (e.offsetX * SIZE) / view.canvas.clientWidth,
  y: (e.offsetY * SIZE) / view.canvas.clientHeight,
});
view.canvas.onpointerdown = (e) => {
  if (pointer !== undefined || sweeping || mode === 'loop') return;
  if (mode === 'draw') {
    if (sketch.full) return;
    sketch.begin(sand, position(e), +brush.value, selected + 1);
    hint.textContent = '';
  }
  if (trace && !trace.begin(position(e))) {
    hint.textContent = '從紅點開始，按住再拖曳';
    return;
  }
  settle = 24;
  lastTouch = position(e);
  pointer = e.pointerId;
  view.canvas.setPointerCapture(pointer);
};
view.canvas.onpointerup = (e) => {
  if (mode === 'draw' && pointer === e.pointerId) {
    sketch.move(sand, position(e));
    sketch.finish();
    drawStatus();
    pointer = undefined;
    settle = 24;
  }
};
view.canvas.onlostpointercapture = (e) => {
  if (pointer === e.pointerId) {
    if (mode === 'draw') {
      sketch.finish();
      drawStatus();
    }
    pointer = undefined;
    settle = 24;
  }
};
view.canvas.onpointermove = (e) => {
  if (pointer !== e.pointerId) return;
  settle = 24;
  sound.scrape(0.7);
  const p = position(e);
  if (mode === 'draw') {
    sketch.move(sand, p);
    return;
  }
  if (mode === 'trace') {
    if (!trace) return;

    trace.move(p, (sample) => {
      practice.current.push(sample);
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
    // Touch movementX can be zero even when the contact moved.
    const dx = p.x - lastTouch.x,
      dy = p.y - lastTouch.y;
    const steps = Math.min(100, Math.ceil(Math.hypot(dx, dy) / 6));
    for (let n = 1; n <= steps; n++) {
      sand.push(lastTouch.x + (dx * n) / steps, lastTouch.y + (dy * n) / steps, dx / steps, dy / steps);
    }
    lastTouch = p;
  }
};

let last = performance.now();
let lost = false;
view.canvas.addEventListener('webglcontextlost', () => {
  lost = true;
  view.idle();
});
view.canvas.addEventListener('webglcontextrestored', () => {
  lost = false;
  last = performance.now();
  settle = 24;
});
document.addEventListener('visibilitychange', () => {
  view.idle();
  settle = 24;
  if (mode === 'draw') {
    sketch.finish();
    drawStatus();
  }
  pointer = undefined;
  last = performance.now();
});
function frame(now: number) {
  const activeSeconds = Math.max(0, (now - last) / 1000);
  const delta = Math.min(0.1, activeSeconds);
  last = now;
  if (document.hidden || lost || ((mode === 'trace' || mode === 'draw' || paused) && settle <= 0)) {
    view.idle();
    requestAnimationFrame(frame);
    return;
  }
  if (settle > 0) settle--;
  if (mode === 'draw') {
    sand.relax();
    const tip = sketch.active?.samples.at(-1);
    view.draw(
      sand.height,
      tip
        ? {
            x: tip.x,
            y: tip.y,
            radius: sand.mound,
            visible: true,
            angle: sand.angle,
            lean: sand.lean,
            travel: sand.travel,
          }
        : undefined,
      sand,
    );
  } else if (mode === 'trace') {
    sand.relax();
    view.draw(
      sand.height,
      trace
        ? {
            x: trace.tip.x,
            y: trace.tip.y,
            radius: sand.mound,
            angle: sand.angle,
            visible: pointer !== undefined,
            lean: sand.lean,
            travel: sand.travel,
          }
        : undefined,
    );
  } else {
    const prev = Math.floor(elapsed);
    const guessing = mode === 'guess',
      final = question === count - 1;
    if (guessing && !paused && !document.hidden) quizTime += activeSeconds;
    const timing = quizFrame(quizTime, path.length, final);
    if (guessing) elapsed = timing.cursor;
    else if (!paused) elapsed += delta * +speed.value * 235 * pace;
    const index = Math.floor(elapsed);
    for (let i = prev; i < Math.min(path.length, index); i++) {
      const p = path[i],
        stroke = starts.get(p);
      if (stroke) sand.refill(stroke, ink.get(p));
      else if (p.r > 0) sand.drag(p, path[i - 1]);
    }
    const p = path[Math.max(0, Math.min(index - 1, path.length - 1))];
    const after = elapsed - path.length;
    if (mode === 'guess' && !answered) {
      if (after >= 0) answer('');
      else if (!paused) {
        timer.style.transform = 'scaleX(' + -after / path.length + ')';
        const text = timing.remaining + ' 秒';
        if (clock.textContent !== text) clock.textContent = text;
      }
    }
    if (guessing && final && after >= 0 && !paused && !summary) {
      summary = true;
      clock.textContent = '本輪結算';
      const best = personalBest('set', total);
      output.textContent =
        '答案「' + name + '」 · 答對 ' + correct + ' / ' + count + ' 題 · 最佳 ' + best + ' 分';
    }
    const sweep = guessing ? timing.sweep > 0 : after > 550;
    const blade = guessing
      ? Math.floor(timing.sweep * SIZE)
      : sweep
        ? Math.min(SIZE, Math.floor((after - 550) * 1.55))
        : 0;
    if (!paused && (sweep || (after < 0 && p.r > 0))) sound.scrape(sweep ? 1 : p.r / 18);
    sweeping = sweep;
    // A completed character can stay on the compositor until the blade
    // returns. Input, resizing and context restoration invalidate the hold.
    if (!sweep && after >= 0 && settle <= 0 && (!guessing ? after / 235 : quizTime - seconds) >= 0.8) {
      view.idle();
      requestAnimationFrame(frame);
      return;
    }
    if (!paused) view.sample(activeSeconds);
    if (sweep) {
      pointer = undefined;
      sand.sweep(blade);
    } else if (!paused) sand.relax();
    // Lift before retreating to the right. In the quiz the clock stops
    // advancing along the path on reveal, so use the reveal time there.
    const exitTime = guessing ? quizTime - seconds : after / 235;
    const t = Math.min(1, Math.max(0, exitTime / 0.48));
    const retreat = t * t * (3 - 2 * t);
    const lift = p.lift ?? Math.min(1, t * 4);
    view.draw(
      sand.height,
      {
        x: p.x + retreat * (SIZE + 30 - p.x),
        y: sweep ? blade : p.y + retreat * 55,
        radius: after < 0 && p.r > 0 ? sand.mound : 0,
        angle: sand.angle - 0.09 * lift,
        sweep,
        visible: t < 1 || sweep,
        lean: sand.lean,
        travel: sand.travel,
        lift: sweep ? 0 : lift,
      },
      mode === 'loop' ? sand : undefined,
    );
    if (blade === SIZE) {
      if (mode !== 'loop') round++;
      if (guessing) {
        if (final) newSet();
        else question++;
      }
      start();
    }
  }
  requestAnimationFrame(frame);
}
if (requested !== undefined || params.get('mode') === 'guess') {
  (modes[2] as HTMLButtonElement).click();
} else if (params.get('mode') === 'sweets' || params.get('mode') === 'draw') {
  (modes[3] as HTMLButtonElement).click();
  if (params.get('mode') === 'sweets') showSweets();
} else start();
if (params.get('clean') === '1') toggle();
requestAnimationFrame(frame);
