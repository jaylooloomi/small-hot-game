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
const empty = () => Array(W).fill(0);
export function rotate(shape) {
  return shape[0].map((_, i) => shape.map((row) => row[i]).reverse());
}
export function fits(grid, shape, x, y) {
  return shape.every((row, j) =>
    row.every((v, i) => !v || grid[y + j]?.[x + i] === 0),
  );
}
function place(grid, shape, x, y) {
  shape.forEach((row, j) =>
    row.forEach((v, i) => {
      if (v) grid[y + j][x + i] = v;
    }),
  );
  const kept = grid.filter((row) => row.includes(0)),
    lines = H - kept.length;
  grid.splice(0, H, ...Array.from({ length: lines }, empty), ...kept);
  return lines;
}
function plan(board) {
  let best = -Infinity,
    choice,
    s = board.shape;
  for (let r = 0; r < 4; r++, s = rotate(s)) {
    for (let x = 0; x <= W - s[0].length; x++) {
      if (!fits(board.grid, s, x, 0)) continue;
      let y = 0;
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
        lines * 7 -
        holes * 10 -
        rough -
        2 * Math.max(...heights) +
        Math.random() * board.noise;
      if (score > best) {
        best = score;
        choice = { s, x };
      }
    }
  }
  return choice;
}
export class Board {
  grid = Array.from({ length: H }, empty);
  score = 0;
  pending = 0;
  index = 0;
  dead = false;
  combo = 0;
  constructor(auto, sequence) {
    this.auto = auto;
    this.sequence = sequence;
    this.noise = 3 + Math.random() * 6;
    this.spawn();
  }
  spawn() {
    const id =
      this.sequence[this.index++] ??
      Math.floor(Math.random() * patterns.length);
    this.shape = patterns[id]
      .split('/')
      .map((row) => [...row].map((v) => +v * (1 + (id % 7))));
    this.x = Math.floor((W - this.shape[0].length) / 2);
    this.y = 0;
    this.elapsed = 0;
    this.dead = !fits(this.grid, this.shape, this.x, 0);
    if (this.auto && !this.dead) {
      const target = plan(this);
      this.shape = target.s;
      this.x = target.x;
      this.dead = !fits(this.grid, this.shape, this.x, 0);
    }
    this.speed = 45 + Math.random() * 55;
  }
  move(dx, dy, s = this.shape) {
    if (!fits(this.grid, s, this.x + dx, this.y + dy)) return false;
    this.x += dx;
    this.y += dy;
    this.shape = s;
    return true;
  }
  dropY() {
    let y = this.y;
    while (fits(this.grid, this.shape, this.x, y + 1)) y++;
    return y;
  }
  lock(other) {
    const lines = place(this.grid, this.shape, this.x, this.y);
    this.combo = lines ? this.combo + 1 : 0;
    this.score += 5 + lines * lines * 100 + Math.max(0, this.combo - 1) * 50;
    other.pending += Math.max(0, lines - 1) + (this.combo >= 2 ? 1 : 0);
    while (this.pending > 0) {
      this.pending--;
      if (this.grid.shift().some(Boolean)) this.dead = true;
      const row = empty().fill(8);
      row[Math.floor(Math.random() * W)] = 0;
      this.grid.push(row);
    }
    if (!this.dead) this.spawn();
    return lines;
  }
}
