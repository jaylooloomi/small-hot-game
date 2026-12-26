export const W = 9,
  H = 16;
const patterns = [
  '111',
  '11/11',
  '111/010',
  '10/11',
  '100/111',
  '110/011',
  '1111',
  '010/111/010',
  '11',
  '011/110',
  '001/111',
];
export function makeSequence(length = 500, random = Math.random) {
  const sequence = [];
  while (sequence.length < length) {
    const bag = patterns.map((_, i) => i);
    while (bag.length)
      sequence.push(...bag.splice(Math.floor(random() * bag.length), 1));
  }
  return sequence.slice(0, length);
}
export function shapeFor(id) {
  if (!patterns[id]) return null;
  return patterns[id]
    .split('/')
    .map((row) => [...row].map((v) => +v * (1 + (id % 7))));
}
const empty = () => Array(W).fill(0);
export function rotate(shape) {
  return shape[0].map((_, i) => shape.map((row) => row[i]).reverse());
}
export function fits(grid, shape, x, y) {
  return shape.every((row, j) =>
    row.every((v, i) => !v || grid[y + j]?.[x + i] === 0),
  );
}
function place(grid, shape, x, y, rows) {
  shape.forEach((row, j) =>
    row.forEach((v, i) => {
      if (v) grid[y + j][x + i] = v;
    }),
  );
  const kept = grid.filter((row, j) => {
      if (row.includes(0)) return true;
      rows?.push(j);
      return false;
    }),
    lines = H - kept.length;
  grid.splice(0, H, ...Array.from({ length: lines }, empty), ...kept);
  return lines;
}
// Search only placements reachable from the current row without moving upward.
function plan(board, coaching = false) {
  const queue = [{ x: board.x, s: board.shape, path: [] }];
  const seen = new Set();
  let best = -Infinity,
    choice = [];
  for (const { x, s, path } of queue) {
    const key = x + ':' + s.map((row) => row.join('')).join('/');
    if (seen.has(key) || !fits(board.grid, s, x, board.y)) continue;
    seen.add(key);
    for (const [dx, shape] of [
      [-1, s],
      [1, s],
      [0, rotate(s)],
    ]) {
      queue.push({ x: x + dx, s: shape, path: [...path, { dx, shape }] });
    }
    let y = board.y;
    while (fits(board.grid, s, x, y + 1)) y++;
    const grid = board.grid.map((row) => row.slice());
    const lines = place(grid, s, x, y);
    let holes = 0,
      rough = 0;
    const heights = empty().map((_, i) => {
      let h = 0;
      grid.forEach((row, j) => {
        if (row[i]) h ||= H - j;
        else if (h) holes++;
      });
      return h;
    });
    heights.slice(1).forEach((h, i) => (rough += Math.abs(h - heights[i])));
    const score =
      lines * (coaching ? 30 : 7) -
      holes * 10 -
      rough -
      2 * Math.max(...heights) +
      (coaching ? 0 : board.random() * board.noise);
    if (score > best) {
      best = score;
      choice = coaching ? { path, x, y, shape: s, lines } : path;
    }
  }
  return choice;
}
export function suggest(board) {
  if (board.dead) return null;
  return plan(board, true);
}
export class Board {
  grid = Array.from({ length: H }, empty);
  score = 0;
  pending = 0;
  index = 0;
  dead = false;
  combo = 0;
  cleared = 0;
  attacks = 0;
  bestCombo = 0;
  constructor(auto, sequence, random = Math.random) {
    this.random = random;
    this.auto = auto;
    this.sequence = sequence;
    this.noise = 3 + this.random() * 6;
    this.spawn();
  }
  spawn() {
    if (this.index + 1 >= this.sequence.length)
      this.sequence.push(...makeSequence(patterns.length));
    this.pieceId = this.sequence[this.index++];
    this.shape = shapeFor(this.pieceId);
    this.next = shapeFor(this.sequence[this.index]);
    this.x = Math.floor((W - this.shape[0].length) / 2);
    this.y = 0;
    this.elapsed = 0;
    this.dead = !fits(this.grid, this.shape, this.x, 0);
    this.path = this.auto && !this.dead ? plan(this) : [];
    this.grounded = 0;
    this.speed = 45 + this.random() * 55;
  }
  move(dx, dy, s = this.shape) {
    if (!fits(this.grid, s, this.x + dx, this.y + dy)) return false;
    this.x += dx;
    this.y += dy;
    this.shape = s;
    return true;
  }
  turn() {
    const next = rotate(this.shape);
    for (const dx of [0, -1, 1, -2, 2, -3]) {
      if (this.move(dx, 0, next)) return true;
    }
    return false;
  }
  advance(dt, interval) {
    this.elapsed += dt;
    while (this.path.length && this.elapsed >= 52) {
      const step = this.path.shift();
      this.move(step.dx, 0, step.shape);
      this.elapsed -= 52;
    }
    if (this.path.length) return false;
    while (this.elapsed >= interval) {
      this.elapsed -= interval;
      if (!this.move(0, 1)) break;
    }
    this.grounded = fits(this.grid, this.shape, this.x, this.y + 1)
      ? 0
      : this.grounded + dt;
    return this.grounded >= (this.auto ? 90 : 360);
  }
  hardDrop() {
    this.y = this.dropY();
  }
  dropY() {
    let y = this.y;
    while (fits(this.grid, this.shape, this.x, y + 1)) y++;
    return y;
  }
  lock(rows) {
    const lines = place(this.grid, this.shape, this.x, this.y, rows);
    this.combo = lines ? this.combo + 1 : 0;
    this.score += 5 + lines * lines * 100 + Math.max(0, this.combo - 1) * 50;
    const power = Math.max(0, lines - 1) + (this.combo >= 2 ? 1 : 0);
    this.blocked = Math.min(this.pending, power);
    this.pending -= this.blocked;
    this.sent = power - this.blocked;
    this.cleared += lines;
    this.attacks += this.sent;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    while (this.pending > 0) {
      this.pending--;
      if (this.grid.shift().some(Boolean)) this.dead = true;
      const row = empty().fill(8);
      row[Math.floor(this.random() * W)] = 0;
      this.grid.push(row);
    }
    if (!this.dead) this.spawn();
    return lines;
  }
}
