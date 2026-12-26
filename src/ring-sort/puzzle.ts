import { SeededRng } from '../engine/prng';

/**
 * 疊環分色的純邏輯層（不依賴 Three.js，可單元測試）。
 *
 * 規則：拿起一根桿最上面「連續同色」的環，只能放到空桿、或頂端同色且還有空位的桿。
 * 每種顏色各自疊滿一整根桿就過關。
 */

/** board[peg][slot]：由下往上存顏色編號 */
export type Board = number[][];

export interface Move {
  from: number;
  to: number;
  count: number;
}

export interface LevelSpec {
  colors: number;
  capacity: number;
  empties: number;
  /** 洗牌時同色連續塊的最大長度，越小越亂越難 */
  maxChunk: number;
  /** 空位散在各桿（像影片裡高低不齊），而非集中成空桿 */
  ragged: boolean;
  /** 神秘環比例：被壓住時看不到顏色 */
  mystery: number;
  boss: boolean;
}

export interface PuzzleLevel {
  spec: LevelSpec;
  board: Board;
  hidden: boolean[][];
  /** 求解器找到的解；證明這關一定能過 */
  solution: Move[];
  /** 評星基準：神秘環沒翻開前不能整串搬，所以可能比 solution 多幾步 */
  par: number;
}

export type SolveResult =
  | { status: 'solved'; moves: Move[] }
  /** 已窮舉所有可能，確定無解 */
  | { status: 'dead' }
  /** 超過搜尋上限，無法判定 */
  | { status: 'unknown' };

export function cloneBoard(board: Board): Board {
  return board.map((p) => p.slice());
}

export function topRun(peg: readonly number[]): number {
  if (peg.length === 0) return 0;
  const c = peg[peg.length - 1];
  let n = 1;
  while (n < peg.length && peg[peg.length - 1 - n] === c) n++;
  return n;
}

export function isPegComplete(peg: readonly number[], capacity: number): boolean {
  return peg.length === capacity && topRun(peg) === capacity;
}

export function isSolved(board: Board, capacity: number): boolean {
  return board.every((p) => p.length === 0 || isPegComplete(p, capacity));
}

/** 可搬幾顆；0 代表不合法。maxRun 用來限制神秘環（還沒翻開的不能跟著走）。 */
export function movableCount(
  board: Board,
  capacity: number,
  from: number,
  to: number,
  maxRun = Infinity
): number {
  if (from === to) return 0;
  const src = board[from];
  const dst = board[to];
  if (!src || !dst || src.length === 0 || isPegComplete(src, capacity)) return 0;
  if (dst.length > 0 && dst[dst.length - 1] !== src[src.length - 1]) return 0;
  return Math.min(topRun(src), capacity - dst.length, maxRun);
}

export function applyMove(board: Board, move: Move): void {
  const taken = board[move.from].splice(board[move.from].length - move.count, move.count);
  board[move.to].push(...taken);
}

/** 有意義的走法（排除「整根同色搬到空桿」這種原地踏步）。 */
export function usefulMoves(board: Board, capacity: number): Move[] {
  const out: Move[] = [];
  for (let from = 0; from < board.length; from++) {
    const src = board[from];
    if (src.length === 0) continue;
    const mono = topRun(src) === src.length;
    let usedEmpty = false;
    for (let to = 0; to < board.length; to++) {
      const empty = board[to].length === 0;
      if (empty && (mono || usedEmpty)) continue;
      const count = movableCount(board, capacity, from, to);
      if (count === 0) continue;
      if (empty) usedEmpty = true;
      out.push({ from, to, count });
    }
  }
  return out;
}

function boardKey(board: Board): string {
  return board
    .map((p) => String.fromCharCode(...p.map((c) => c + 65)))
    .sort()
    .join('|');
}

/** 估計剩餘步數：每個異色交界至少要搬一次；同色分散在多根桿底也要合併。 */
function heuristic(board: Board): number {
  let h = 0;
  const bottoms = new Set<number>();
  for (const p of board) {
    if (p.length === 0) continue;
    for (let i = 1; i < p.length; i++) if (p[i] !== p[i - 1]) h++;
    if (bottoms.has(p[0])) h++;
    bottoms.add(p[0]);
  }
  return h;
}

interface Node {
  board: Board;
  g: number;
  f: number;
  parent: Node | null;
  move: Move | null;
}

function heapPush(heap: Node[], n: Node): void {
  let i = heap.length;
  heap.push(n);
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heap[p].f <= n.f) break;
    heap[i] = heap[p];
    i = p;
  }
  heap[i] = n;
}

function heapPop(heap: Node[]): Node {
  const top = heap[0];
  const last = heap.pop()!;
  if (heap.length > 0) {
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= heap.length) break;
      if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++;
      if (heap[c].f >= last.f) break;
      heap[i] = heap[c];
      i = c;
    }
    heap[i] = last;
  }
  return top;
}

/** 加權 A*：不保證最短，但很快找到接近最短的解。 */
export function solve(start: Board, capacity: number, nodeLimit = 12000): SolveResult {
  const seen = new Set<string>([boardKey(start)]);
  const heap: Node[] = [];
  heapPush(heap, { board: cloneBoard(start), g: 0, f: 0, parent: null, move: null });
  let expanded = 0;
  while (heap.length > 0) {
    const node = heapPop(heap);
    if (isSolved(node.board, capacity)) {
      const moves: Move[] = [];
      for (let n: Node | null = node; n?.move; n = n.parent) moves.push(n.move);
      return { status: 'solved', moves: moves.reverse() };
    }
    if (++expanded > nodeLimit) return { status: 'unknown' };
    for (const move of usefulMoves(node.board, capacity)) {
      const board = cloneBoard(node.board);
      applyMove(board, move);
      const key = boardKey(board);
      if (seen.has(key)) continue;
      seen.add(key);
      const g = node.g + 1;
      heapPush(heap, { board, g, f: g + heuristic(board) * 2.2, parent: node, move });
    }
  }
  return { status: 'dead' };
}

/** 桿頂已翻開的同色連續環數。 */
export function visibleRun(peg: readonly number[], hidden: readonly boolean[]): number {
  const run = topRun(peg);
  let n = 0;
  while (n < run && !hidden[peg.length - 1 - n]) n++;
  return n;
}

/** 依照解法實際走一遍（受神秘環限制），回傳真正需要的步數。 */
export function countRealMoves(level: Pick<PuzzleLevel, 'board' | 'hidden' | 'solution'>, capacity: number): number {
  const board = cloneBoard(level.board);
  const hidden = level.hidden.map((h) => h.slice());
  let steps = 0;
  for (const m of level.solution) {
    let left = m.count;
    while (left > 0) {
      const count = Math.min(left, movableCount(board, capacity, m.from, m.to, visibleRun(board[m.from], hidden[m.from])));
      if (count === 0) throw new Error('ring-sort: solution blocked by hidden ring');
      applyMove(board, { ...m, count });
      hidden[m.from].length = board[m.from].length;
      if (hidden[m.from].length > 0) hidden[m.from][hidden[m.from].length - 1] = false;
      while (hidden[m.to].length < board[m.to].length) hidden[m.to].push(false);
      left -= count;
      steps++;
    }
  }
  return steps;
}

function shuffle<T>(arr: T[], rng: SeededRng): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** 難度曲線：前 5 關熱身，之後在一個逐漸上移的範圍內隨機，每 10 關一次大魔王。 */
export function specForLevel(level: number, rng: SeededRng, maxColors = 8): LevelSpec {
  const warmup: Array<[number, number]> = [
    [3, 4],
    [4, 4],
    [4, 5],
    [5, 5],
    [5, 6],
  ];
  if (level <= warmup.length) {
    const [colors, capacity] = warmup[Math.max(0, level - 1)];
    return { colors, capacity, empties: 2, maxChunk: 2, ragged: false, mystery: 0, boss: false };
  }
  const boss = level % 10 === 0;
  const ceiling = Math.min(maxColors, 6 + Math.floor((level - 6) / 6));
  const colors = boss ? maxColors : rng.int(Math.max(5, ceiling - 1), ceiling);
  return {
    colors,
    capacity: rng.int(6, 9),
    empties: 2,
    maxChunk: level > 15 ? 2 : 3,
    ragged: rng.next() < 0.4,
    mystery: boss ? 0.35 : level >= 8 && rng.next() < 0.3 ? 0.3 : 0,
    boss,
  };
}

/** 自動播放用：直接給影片那種 6～7 色的豐富盤面。 */
export function specForShow(rng: SeededRng, maxColors = 8): LevelSpec {
  return {
    colors: rng.int(Math.min(5, maxColors), Math.min(7, maxColors)),
    capacity: rng.int(6, 9),
    empties: 2,
    maxChunk: rng.int(2, 3),
    ragged: rng.next() < 0.5,
    mystery: rng.next() < 0.2 ? 0.3 : 0,
    boss: false,
  };
}

function deal(spec: LevelSpec, rng: SeededRng): Board {
  const chunks: number[][] = [];
  for (let c = 0; c < spec.colors; c++) {
    let left = spec.capacity;
    while (left > 0) {
      const n = Math.min(left, rng.int(1, spec.maxChunk));
      chunks.push(new Array<number>(n).fill(c));
      left -= n;
    }
  }
  const rings = shuffle(chunks, rng).flat();
  const pegs = spec.colors + spec.empties;
  const heights = new Array<number>(spec.colors).fill(spec.capacity);
  if (spec.ragged) {
    // 保留一根空桿，其餘空位隨機分散
    heights.push(0);
    for (let k = rng.int(2, spec.capacity - 1); k > 0; k--) {
      const tall = heights.map((h, i) => ({ h, i })).filter((e) => e.i < spec.colors && e.h > 2);
      heights[tall[rng.int(0, tall.length - 1)].i]--;
      heights[spec.colors]++;
    }
  }
  while (heights.length < pegs) heights.push(0);
  shuffle(heights, rng);
  let at = 0;
  return heights.map((h) => rings.slice(at, (at += h)));
}

/** 產生保證有解的關卡：同一個 seed 必得同一關。 */
export function generateLevel(spec: LevelSpec, rng: SeededRng): PuzzleLevel {
  let current = spec;
  for (let attempt = 0; ; attempt++) {
    // 理論上的保底：連續失敗就放寬一根空桿
    if (attempt > 0 && attempt % 40 === 0) current = { ...current, empties: current.empties + 1 };
    const board = deal(current, rng);
    if (board.some((p) => isPegComplete(p, current.capacity))) continue;
    if (heuristic(board) < current.colors * 1.5) continue;
    const result = solve(board, current.capacity, 3000);
    if (result.status !== 'solved') continue;
    const hidden = board.map((p) =>
      p.map((_, i) => i < p.length - 1 && current.mystery > 0 && rng.next() < current.mystery)
    );
    const level = { board, hidden, solution: result.moves };
    return { spec: current, ...level, par: countRealMoves(level, current.capacity) };
  }
}

export function starsFor(moves: number, par: number, usedExtraPeg: boolean): 1 | 2 | 3 {
  if (moves <= Math.ceil(par * 1.15) + 1) return usedExtraPeg ? 2 : 3;
  if (moves <= Math.ceil(par * 1.6) + 2) return 2;
  return 1;
}

export interface CasualStats {
  /** 直覺型玩家卡死的比例 0..1 */
  fail: number;
  /** 只有一種（或沒有）有意義走法的步驟比例；越高代表越沒得選 */
  forced: number;
}

/** 讓「不往前想」的模擬玩家試玩，用卡死率當難度指標。 */
export function playtest(board: Board, capacity: number, rng: SeededRng, runs = 24): CasualStats {
  let dead = 0;
  let forced = 0;
  let steps = 0;
  for (let r = 0; r < runs; r++) {
    const b = cloneBoard(board);
    let from = -1;
    let to = -1;
    let done = false;
    for (let n = 0; n < 200; n++) {
      if (isSolved(b, capacity)) {
        done = true;
        break;
      }
      const moves = usefulMoves(b, capacity).filter((m) => m.from !== to || m.to !== from);
      steps++;
      if (moves.length <= 1) forced++;
      if (moves.length === 0) break;
      let best = moves[0];
      let bestScore = -1;
      for (const m of moves) {
        const score =
          (b[m.to].length > 0 ? 2 : 0) +
          (m.count === topRun(b[m.from]) ? 1 : 0) +
          rng.next() * (rng.next() < 0.1 ? 6 : 0.9);
        if (score > bestScore) [best, bestScore] = [m, score];
      }
      from = best.from;
      to = best.to;
      applyMove(b, best);
    }
    if (!done) dead++;
  }
  return { fail: dead / runs, forced: steps ? forced / steps : 0 };
}

/** 鋸齒難度：每 5 關一個小高峰，高峰後先放鬆再往上爬。 */
export function targetFail(level: number): number {
  if (level <= 5) return [0, 0, 0.03, 0.08, 0.14][Math.max(0, level - 1)];
  const base = Math.min(0.4, 0.16 + (level - 6) * 0.008);
  const saw = [-0.1, 0, 0.07, 0.13, 0.22][(level - 6) % 5];
  return Math.min(0.7, base + saw + (level % 10 === 0 ? 0.08 : 0));
}

/** 洗出多個候選關卡，挑試玩結果最接近目標難度、而且選擇較多的那個。 */
export function generateForLevel(level: number, rng: SeededRng, maxColors = 8, candidates = 14): PuzzleLevel {
  const target = targetFail(level);
  let best: PuzzleLevel | null = null;
  let bestCost = Infinity;
  for (let i = 0; i < candidates; i++) {
    const spec = specForLevel(level, rng, maxColors);
    // 大盤面多給一根空桿，否則後期幾乎每步都只有一種走法
    if (level > 5 && spec.colors >= 6 && rng.next() < 0.5) spec.empties = 3;
    const made = generateLevel(spec, rng);
    const stats = playtest(made.board, made.spec.capacity, rng);
    const cost = Math.abs(stats.fail - target) + stats.forced * 0.18;
    if (cost < bestCost) [best, bestCost] = [made, cost];
  }
  return best!;
}

/** 台灣時間的日期字串，每日挑戰以此為種子，全世界同一天同一關。 */
export function dailyKey(now: Date): string {
  return new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}

export function dailySeed(key: string): number {
  let h = 2166136261;
  for (const ch of `ring-sort:${key}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** 完成度 0..1：用估計剩餘步數換算，供對決進度條使用。 */
export function progressOf(board: Board, start: Board): number {
  const total = heuristic(start);
  return total === 0 ? 1 : Math.min(1, Math.max(0, 1 - heuristic(board) / total));
}
