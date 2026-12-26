import { columns, rows } from './art';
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
