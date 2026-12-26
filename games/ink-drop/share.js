// v1: piece, clockwise turns, x, y, lines, then bottom-aligned pairs of cell values.
// A URL fragment keeps game data out of the HTTP request.
import { Board, fits, rotate, shapeFor, W, H } from './board.js';
const prefix = '#move=1.';
export function puzzleLink(puzzle, href) {
  const { grid, lines, pieceId, solution } = puzzle;
  let shape = shapeFor(pieceId),
    turns = 0;
  while (
    turns < 4 &&
    JSON.stringify(shape) !== JSON.stringify(solution.shape)
  ) {
    shape = rotate(shape);
    turns++;
  }
  if (turns === 4) throw Error('Unexpected orientation');
  const cells = grid.flat();
  const bytes = [pieceId, turns, solution.x, solution.y, lines];
  for (let i = 0; i < cells.length; i += 2) {
    const byte = cells[i] * 16 + cells[i + 1];
    if (byte || bytes.length > 5) bytes.push(byte);
  }
  const token = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  const url = new URL(href);
  url.search = '';
  url.hash = prefix + token;
  return url.href;
}
export function parsePuzzle(hash) {
  if (!hash.startsWith(prefix)) return null;
  const data = hash.slice(prefix.length);
  if (!/^[A-Za-z0-9_-]{8,103}$/.test(data) || data.length % 4 === 1)
    return null;
  const [pieceId, turns, x, y, lines, ...bytes] = Array.from(
    atob(data.replaceAll('-', '+').replaceAll('_', '/')),
    (c) => c.charCodeAt(0),
  );
  if (
    !shapeFor(pieceId) ||
    turns > 3 ||
    x >= W ||
    y >= H ||
    !lines ||
    lines > 4
  )
    return null;
  const cells = bytes.flatMap((v) => [v >> 4, v & 15]);
  if (cells.some((v) => v > 8)) return null;
  const padded = Array(W * H - cells.length)
    .fill(0)
    .concat(cells);
  const grid = Array.from({ length: H }, (_, j) =>
    padded.slice(W * j, W * (j + 1)),
  );
  if (grid.some((row) => !row.includes(0))) return null;
  const b = new Board(false, [pieceId, 0, 1], () => 0.5);
  if (!fits(grid, b.shape, b.x, 0)) return null;
  let shape = b.shape;
  for (let k = 0; k < turns; k++) shape = rotate(shape);
  b.grid = grid.map((row) => row.slice());
  if (!reachable(b, x, y, shape) || b.dropY() !== y || b.lock() !== lines)
    return null;
  return { pieceId, lines, grid, solution: { x, y, shape } };
}

// A placement inside a sealed cavity can look valid in the final grid.
// Walk the actual player controls, including rotation kicks, before offering it.
function reachable(board, x, y, shape) {
  const target = JSON.stringify(shape);
  const queue = [{ x: board.x, y: 0, shape: board.shape }];
  const seen = new Set();
  for (const state of queue) {
    const orientation = JSON.stringify(state.shape);
    const key = state.x + ',' + state.y + ':' + orientation;
    if (seen.has(key) || state.y > y) continue;
    seen.add(key);
    Object.assign(board, state);
    if (state.x === x && state.y === y && orientation === target) return true;
    for (const action of ['left', 'right', 'down', 'rotate']) {
      Object.assign(board, state);
      const ok =
        action === 'rotate'
          ? board.turn()
          : board.move(
              action === 'left' ? -1 : action === 'right' ? 1 : 0,
              action === 'down' ? 1 : 0,
            );
      if (ok) queue.push({ x: board.x, y: board.y, shape: board.shape });
    }
  }
  return false;
}
