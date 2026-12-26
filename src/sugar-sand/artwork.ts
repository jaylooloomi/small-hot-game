import { SIZE } from './sand';
import type { Line } from './sketch';

export const maxBytes = 1_500_000;
const format = 'sugar-sand/1';

export function encode(lines: Line[]) {
  return JSON.stringify({
    format,
    strokes: lines.map(({ tint, samples }) => [tint, samples[0].r, samples.flatMap((p) => [p.x, p.y])]),
  });
}

export function decode(text: string): Line[] {
  const data = JSON.parse(text);
  if (
    data?.format !== format ||
    !Array.isArray(data.strokes) ||
    !data.strokes.length ||
    data.strokes.length > 180
  )
    throw Error('Invalid artwork');
  let remaining = 24000;
  return data.strokes.map((stroke: unknown) => {
    if (!Array.isArray(stroke) || stroke.length !== 3) throw Error('Invalid stroke');
    const [tint, r, points] = stroke;
    if (
      !Number.isInteger(tint) ||
      tint < 1 ||
      tint > 6 ||
      !Number.isFinite(r) ||
      r < 1 ||
      r > 14 ||
      !Array.isArray(points) ||
      !points.length ||
      points.length % 2 ||
      points.length > remaining * 2
    )
      throw Error('Invalid brush or length');
    remaining -= points.length / 2;
    const samples = [];
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i],
        y = points[i + 1];
      if (![x, y].every((n) => Number.isFinite(n) && n >= 1 && n <= SIZE - 1))
        throw Error('Invalid position');
      samples.push({ x, y, r });
    }
    return { tint, samples };
  });
}
