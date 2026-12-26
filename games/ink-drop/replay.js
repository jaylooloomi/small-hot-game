// Capture only visible state changes. Rows are copied at lock time, while shapes
// are immutable. No new AI decisions, input events or garbage rolls on playback.
function snapshot(b, prev) {
  const changed = !prev || prev.index !== b.index || prev.dead !== b.dead;
  if (
    !changed &&
    b.x === prev.x &&
    b.y === prev.y &&
    b.shape === prev.shape &&
    b.pending === prev.pending
  )
    return prev;
  const {
    x,
    y,
    shape,
    index,
    next,
    score,
    dead,
    pending,
    cleared,
    attacks,
    bestCombo,
  } = b;
  return {
    x,
    y,
    shape,
    index,
    next,
    score,
    dead,
    pending,
    cleared,
    attacks,
    bestCombo,
    grid: changed ? b.grid.map((row) => row.slice()) : prev.grid,
    landing: dead ? 0 : b.dropY(),
  };
}

export class Highlights {
  frames = [];
  lead = 0;
  best = [null, null];
  record(boards, left, events) {
    const prev = this.frames.at(-1);
    const view = boards.map((b, i) => snapshot(b, prev?.boards[i]));
    if (prev && view.every((b, i) => prev.boards[i] === b)) return;
    this.frames.push({ boards: view, left, events });
    const diff = boards[0].score - boards[1].score;
    const lead = Math.sign(diff);
    events?.forEach((e, i) => {
      if (!e?.lines) return;
      const comeback = this.lead * lead < 0 && lead === (i ? -1 : 1);
      const weight = (comeback ? 10000 : 0) + e.gain + 100 * e.blocked;
      if (weight >= (this.best[i]?.weight ?? 0)) {
        const title = comeback
          ? '反超'
          : e.blocked
            ? '防守反擊'
            : e.combo > 1
              ? e.combo + ' 連擊'
              : e.lines + ' 行消除';
        this.best[i] = {
          left,
          weight,
          title,
          side: i,
          gain: e.gain,
          event: e,
          puzzle: {
            grid: prev.boards[i].grid,
            lines: e.lines,
            pieceId: e.pieceId,
            solution: { x: e.x, y: e.y, shape: e.shape },
          },
        };
      }
    });
    if (lead) this.lead = lead;
  }
  clip(winner) {
    const best =
      this.best[winner] ??
      this.best.filter(Boolean).sort((a, b) => b.weight - a.weight)[0];
    if (!best) return null;
    const from = Math.min(this.frames[0].left, best.left + 1800);
    const to = Math.max(this.frames.at(-1).left, best.left - 460);
    const first = Math.max(
      0,
      this.frames.findLastIndex((f) => f.left >= from),
    );
    const frames = this.frames.slice(first).filter((f) => f.left >= to);
    return { ...best, frames, from, to, duration: (from - to) / 0.72 + 700 };
  }
}

export function sampleReplay(clip, elapsed) {
  const left = Math.max(clip.to, clip.from - elapsed * 0.72);
  const frame = clip.frames.findLast((f) => f.left >= left);
  return {
    // Keep effects moving during the final freeze. Seeking needs no event cursor.
    impacts: clip.frames.flatMap((f) => {
      const age = f.left - clip.from + elapsed * 0.72;
      if (!f.events || age < 0 || age >= 680) return [];
      return f.events.flatMap((event, side) =>
        event ? [{ event, side, age }] : [],
      );
    }),
    boards: frame.boards,
    left,
    impact: left <= clip.left,
    progress: Math.min(1, elapsed / clip.duration),
  };
}
