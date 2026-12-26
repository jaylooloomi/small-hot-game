import { cell, columns, rows } from './art';
const limit = columns * rows;
// Two base-36 characters per bead preserve stroke order in the fragment.
export function encodeDrawing(ids: number[]) {
  return ids.map((id) => id.toString(36).padStart(2, '0')).join('');
}
export function decodeDrawing(data: string) {
  if (
    !data ||
    data.length > 2 * limit ||
    data.length % 2 ||
    /[^0-9a-z]/.test(data)
  )
    return;
  const ids = data.match(/../g)!.map((pair) => parseInt(pair, 36));
  if (ids.some((id) => id >= limit) || new Set(ids).size !== ids.length) return;
  return ids;
}
// Interpolate by the dominant axis so sparse pointer events leave a connected,
// single-bead stroke. Skip the start point already applied by the previous event.
export function strokeCells(
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const x = Math.round(from.x),
    y = Math.round(from.y);
  const dx = Math.round(to.x) - x,
    dy = Math.round(to.y) - y;
  const count = Math.max(Math.abs(dx), Math.abs(dy));
  const ids: number[] = [];
  for (let i = 1; i <= count; i++) {
    const id = cell(
      Math.round(x + (i * dx) / count),
      Math.round(y + (i * dy) / count),
    );
    if (id >= 0) ids.push(id);
  }
  return ids;
}
