import { Board, makeSequence } from './board.js';
export const STEP = 20;
export const DURATION = 60000;

// Each side has an independent stream. Swapping seats never changes a bot's draws.
function stream(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function createPair(mode, seed, swap = false) {
  const draw = stream(seed);
  const pieces = makeSequence(500, draw);
  const players = [0, 1].map(
    (i) =>
      new Board(mode <= i, pieces, stream(Math.floor(draw() * 4294967296))),
  );
  return swap ? players.reverse() : players;
}
export function resolveLocks(boards, ready) {
  // Only attacks that were pending BEFORE this tick can be blocked or applied.
  const events = boards.map((board, i) => {
    if (!ready[i]) return null;
    const { score, y, x, shape, pieceId, pending } = board;
    const rows = [];
    const lines = board.lock(rows);
    return {
      rise: pending - board.blocked,
      travel: 0,
      rows,
      lines,
      y,
      gain: board.score - score,
      x,
      shape,
      pieceId,
      sent: board.sent,
      blocked: board.blocked,
      combo: board.combo,
    };
  });
  events.forEach((e, i) => {
    if (e) boards[1 - i].pending += e.sent;
  });
  return events;
}
export function winner([a, b], remaining) {
  if (a.dead || b.dead) return a.dead === b.dead ? -1 : Number(a.dead);
  if (remaining > 0) return null;
  return a.score === b.score ? -1 : Number(a.score < b.score);
}
export function tick(boards, left, hardDrops, pace = 1) {
  let origins;
  const ready = boards.map((b, i) => {
    if (hardDrops[i]) {
      origins ??= [];
      origins[i] = b.y;
      b.hardDrop();
      return true;
    }
    return b.advance(STEP, b.auto ? b.speed * pace : 270 + left / 300);
  });
  if (!ready.some(Boolean)) return null;
  const events = resolveLocks(boards, ready);
  origins?.forEach((y, i) => {
    events[i].travel = events[i].y - y;
  });
  return events;
}
