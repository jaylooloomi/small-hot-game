const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Collapse nearly straight samples, but keep corners and reversals.
export function appendPoint(path, p) {
  const last = path.at(-1),
    prev = path.at(-2);
  if (last && distance(last, p) < 0.008) return;
  if (prev) {
    const ax = last.x - prev.x,
      ay = last.y - prev.y;
    const bx = p.x - last.x,
      by = p.y - last.y;
    if (
      ax * bx + ay * by > 0 &&
      Math.abs(ax * by - ay * bx) < 0.035 * distance(prev, p)
    ) {
      path[path.length - 1] = p;
      return;
    }
  }
  if (path.length >= 48) path.splice(1, 1);
  path.push(p);
}

export function strokeTarget(drag, cursor) {
  const path = drag.path;
  if (drag.start) {
    const reached = distance(cursor, drag.start) < 0.025;
    if (!reached || cursor.z > 0.055)
      return { ...drag.start, z: reached ? 0.05 : 0.76, gap: 0.054 };
    drag.start = null;
  }
  while (path.length > 1 && distance(path[0], cursor) < 0.015) path.shift();
  const target = path[0];
  return {
    ...target,
    z: 0.05,
    gap: 0.054,
    done:
      drag.released && path.length === 1 && distance(cursor, target) < 0.015,
  };
}
