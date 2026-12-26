import { suggest, W, H } from './board.js';

export const difficulties = ['練習', '一般', '高手'];
const key = (level) => 'orbit-clash.v1.best.' + level;
const sessionBest = [0, 0, 0];

export function bestScore(level) {
  try {
    const value = Number(localStorage.getItem(key(level)));
    if (Number.isSafeInteger(value) && value > sessionBest[level])
      sessionBest[level] = value;
  } catch {
    /* A private browser can disable local storage. */
  }
  return sessionBest[level];
}
export function saveScore(level, score) {
  if (score <= bestScore(level)) return false;
  sessionBest[level] = score;
  try {
    localStorage.setItem(key(level), String(score));
  } catch {
    /* Keep the session record. */
  }
  return true;
}

export function verdict([player, bot]) {
  if (player.dead && bot.dead) return '雙方同時堆頂';
  if (player.dead) return '你的方塊堆頂了';
  if (bot.dead) return '對手堆頂';
  const diff = player.score - bot.score;
  return !diff
    ? '時間到，雙方同分'
    : diff > 0
      ? '時間到，領先 ' + diff + ' 分'
      : '時間到，落後 ' + -diff + ' 分';
}

export function summary(player, level) {
  const pb = saveScore(level, player.score);
  return (
    '消 ' +
    player.cleared +
    ' 行　最高 ' +
    player.bestCombo +
    ' 連擊　' +
    (pb ? '新紀錄 ' : '最佳 ') +
    bestScore(level)
  );
}

export function createSolo() {
  const bar = document.querySelector('#personal');
  const prompt = document.querySelector('#opening');
  const markers = document.querySelector('#landing');
  let previous,
    enabled = false;
  let suggestedButton;
  function highlight(action) {
    suggestedButton?.classList.remove('suggested');
    suggestedButton = action
      ? document.querySelector('nav [data-action="' + action + '"]')
      : null;
    suggestedButton?.classList.add('suggested');
  }
  function setHints(active) {
    enabled = active;
    previous = null;
    highlight(null);
    markers.replaceChildren();
    bar.textContent = active ? '金框提示' : '練習 · 個人最佳 ' + bestScore(0);
  }
  function reset(mode, level, hints) {
    enabled = mode === 1 && level === 0 && hints;
    previous = null;
    highlight(null);
    markers.replaceChildren();
    bar.hidden = mode !== 1;
    bar.textContent =
      mode === 1 ? difficulties[level] + ' · 個人最佳 ' + bestScore(level) : '';
    prompt.textContent =
      mode === 1
        ? '你是藍方\n操作後開始計時'
        : mode === 2
          ? '任一玩家操作後開始計時'
          : '';
    prompt.classList.toggle('one', mode === 1);
    prompt.hidden = !mode;
  }
  function render(b, playing) {
    if (!enabled || !playing || b.dead) {
      if (previous) {
        markers.replaceChildren();
        previous = null;
      }
      return;
    }
    if (
      previous &&
      previous.x === b.x &&
      previous.y === b.y &&
      previous.shape === b.shape
    )
      return;
    previous = { x: b.x, y: b.y, shape: b.shape };
    const guide = suggest(b);
    const move = guide.path[0];
    highlight(
      !move ? 'drop' : move.dx < 0 ? 'left' : move.dx > 0 ? 'right' : 'spin',
    );
    markers.replaceChildren();
    guide.shape.forEach((row, j) =>
      row.forEach((v, i) => {
        if (!v) return;
        const cell = document.createElement('i');
        cell.style.left = ((guide.x + i) * 100) / W + '%';
        cell.style.top = ((guide.y + j) * 100) / H + '%';
        markers.append(cell);
      }),
    );
    const steps = guide.path
      .map(({ dx }) => (dx < 0 ? '←' : dx > 0 ? '→' : '↻'))
      .join(' ');
    bar.textContent =
      (guide.lines ? '可消 ' + guide.lines + ' 行' : '金框提示') +
      '　' +
      steps +
      (steps ? '　' : '') +
      '直落';
  }
  return {
    reset,
    render,
    setHints,
    begin() {
      prompt.hidden = true;
    },
    finish() {
      highlight(null);
      bar.textContent = '';
    },
  };
}
