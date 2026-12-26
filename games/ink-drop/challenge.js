import { createRun } from './run.js';
import { puzzleLink, parsePuzzle } from './share.js';
import { Board, W, H } from './board.js';
import { controlsFor } from './controls.js';
export function starter() {
  const grid = Array.from({ length: H }, () => Array(W).fill(0));
  for (let y = H - 3; y < H; y++) grid[y] = [1, 1, 4, 4, 7, 7, 0, 5, 5];
  return {
    grid,
    lines: 3,
    pieceId: 0,
    solution: { x: 6, y: H - 3, shape: [[1], [1], [1]] },
  };
}
export function retry(puzzle) {
  const b = new Board(false, [puzzle.pieceId, 0, 1], () => 0.5);
  b.grid = puzzle.grid.map((row) => row.slice());
  return b;
}
export function createChallenge(palette, effect, join) {
  const dialog = document.querySelector('#challenge');
  const $ = (s) => dialog.querySelector(s);
  const grid = $('.puzzle-grid');
  const cells = Array.from({ length: H * W }, () =>
    grid.appendChild(document.createElement('i')),
  );
  let original = starter(),
    puzzle = original,
    run,
    source = '新手練習',
    board,
    done = false;
  function render(hint = false) {
    cells.forEach((cell, k) => {
      const v = board.grid[Math.floor(k / W)][k % W];
      cell.className = v ? 'solid' : '';
      cell.style.backgroundColor = v ? '#' + palette[v].toString(16) : '';
    });
    function piece({ x, y, shape }, style) {
      shape.forEach((row, j) =>
        row.forEach((v, i) => {
          if (!v) return;
          const cell = cells[W * (y + j) + x + i];
          cell.className = style;
          cell.style.backgroundColor = '#' + palette[v].toString(16);
        }),
      );
    }
    if (hint) piece(puzzle.solution, 'hint');
    else if (!done) {
      piece({ x: board.x, y: board.dropY(), shape: board.shape }, 'ghost');
      piece(board, 'solid');
    }
  }
  function reset() {
    board = retry(puzzle);
    done = false;
    dialog.classList.remove('solved');
    $('output').textContent = '移動或旋轉，對準缺口再直落';
    render();
  }
  function act(_, action) {
    if (!dialog.open || done) return;
    if (action === 'left' || action === 'right')
      board.move(action === 'left' ? -1 : 1, 0);
    if (action === 'spin' && board.turn()) effect('spin');
    if (action === 'down') board.move(0, 1);
    if (action === 'drop') {
      fallback.hidden = true;
      board.hardDrop();
      const lines = board.lock();
      done = true;
      const success = lines >= puzzle.lines;
      run.submit(success);
      dialog.classList.toggle('solved', success);
      $('#next-move').textContent = run.finished
        ? '再挑戰三關'
        : run.stage
          ? '下一關 · 消 ' + (run.stage + 1) + ' 行'
          : '挑戰三關';
      effect(success ? 'win' : 'drop');
      $('output').textContent =
        (success ? '成功！' : '再試一次，') + '消除了 ' + lines + ' 行';
      if (success && run.stage) {
        $('small').textContent = run.finished
          ? '三關完成 · 首試無提示 ' + run.clean + ' / 3'
          : '過關 ' + run.stage + ' / 3 · 首試無提示 ' + run.clean + ' 關';
        if (run.finished)
          $('output').textContent =
            run.clean === 3 ? '成功！三關都一手解開' : '成功！三關全通過';
      }
      if (!success)
        $('output').textContent += '，還差 ' + (puzzle.lines - lines) + ' 行';
    }
    render();
  }
  const copy = $('#copy');
  const fallback = $('#link');
  copy.onclick = async () => {
    const link = puzzleLink(puzzle, location.href);
    try {
      await navigator.clipboard.writeText(link);
      copy.textContent = '已複製';
    } catch {
      fallback.hidden = false;
      fallback.value = link;
      fallback.focus();
      fallback.select();
    }
  };
  const input = controlsFor(act, () => (dialog.open && !done ? 1 : 0));
  input.touch($('.pad'), { dropOnClick: true });
  function showMove() {
    input.reset();
    copy.textContent = '複製同題連結';
    fallback.hidden = true;
    $('small').textContent = run.stage
      ? '實戰三關 · 第 ' + run.stage + ' / 3 關'
      : source;
    $('h2').textContent = '一塊消 ' + puzzle.lines + ' 行';
    reset();
    dialog.scrollTop = 0;
  }
  $('#next-move').onclick = () => {
    const next = run.next(
      new URL(puzzleLink(original, location.href)).hash.slice(8),
    );
    if (!next) return;
    puzzle = next;
    showMove();
  };
  $('#retry').onclick = showMove;
  $('#hint').onclick = () => {
    run.hint();
    showMove();
    render(true);
    $('output').textContent = '金框是原落點，移動任一格繼續';
  };
  $('#join').onclick = () => {
    dialog.close();
    join();
  };
  $('#back').onclick = () => dialog.close();
  dialog.onclose = input.reset;
  return {
    get open() {
      return dialog.open;
    },
    tick: input.tick,
    start() {
      puzzle = original;
      run = createRun();
      showMove();
      dialog.showModal();
      dialog.scrollTop = 0;
    },
    loadShared() {
      const shared = parsePuzzle(location.hash);
      if (!shared) {
        if (location.hash.startsWith('#move=')) {
          original = starter();
          source = '題目連結已失效 · 先試暖身題';
          this.start();
        }
        return;
      }
      original = shared;
      source = '觀眾挑戰 · 同一塊，同一局';
      document.querySelector('#try').textContent = '換你解';
      this.start();
    },
    save(next, round, name) {
      original = next;
      source = '第 ' + round + ' 局 · ' + name + ' 的關鍵一手';
      document.querySelector('#try').textContent = '換你解';
    },
  };
}
