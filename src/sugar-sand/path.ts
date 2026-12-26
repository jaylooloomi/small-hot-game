export type Point = { x: number; y: number };
export type Sample = Point & { r: number; lift?: number };
type Knot = [x: number, y: number, radius: number];
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function handwriting(lines: number[][], random = Math.random) {
  const dx = random() * 10 - 5,
    dy = random() * 10 - 5;
  return lines.map((line) => {
    const knots: Knot[] = [];
    const pressure = 0.91 + random() * 0.18;
    for (let i = 0; i < line.length; i += 3)
      knots.push([
        line[i] + dx + random() * 6 - 3,
        line[i + 1] + dy + random() * 6 - 3,
        line[i + 2] * pressure,
      ]);
    const stroke: Sample[] = [];
    for (let i = 1; i < knots.length; i++) {
      const a = knots[i - 1],
        b = knots[i];
      const length = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]));
      for (let j = 0; j < length; j++) {
        const mix = (k: number) => a[k] + ((b[k] - a[k]) * j) / length;
        stroke.push({ x: mix(0), y: mix(1), r: mix(2) });
      }
    }
    const [x, y, r] = knots.at(-1)!;
    stroke.push({ x, y, r });
    return stroke;
  });
}

export function animate(strokes: Sample[][]) {
  const timeline: Sample[] = [];
  for (const stroke of strokes) {
    const a = timeline.at(-1),
      b = stroke[0];
    if (a) {
      const count = Math.ceil(24 + distance(a, b) * 0.15);
      for (let i = 1; i <= count; i++) {
        const t = 0.5 - 0.5 * Math.cos((i / count) * Math.PI);
        timeline.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          r: 0,
          lift: Math.sin((Math.PI * i) / count),
        });
      }
    }
    timeline.push(...stroke);
  }
  return timeline;
}

// Track only a short arc in front of the pen so crossing lines cannot skip a turn.
export class Trace {
  index = 0;
  error = 0;
  misses = 0;
  last?: Point;
  constructor(readonly stroke: Sample[]) {}
  get tip() {
    return this.stroke[this.index];
  }
  get done() {
    return this.index === this.stroke.length - 1;
  }
  get score() {
    return Math.max(0, Math.round(100 - (3 * this.error) / Math.max(1, this.index) - 4 * this.misses));
  }
  begin(point: Point) {
    if (distance(point, this.tip) > 32) return false;
    this.last = point;
    return true;
  }
  move(point: Point, write: (p: Sample) => void) {
    const from = this.last;
    if (!from || this.done) return;
    const count = Math.ceil(distance(from, point) / 2);
    for (let j = 1; j <= count && !this.done; j++) {
      const p = {
        x: from.x + ((point.x - from.x) * j) / count,
        y: from.y + ((point.y - from.y) * j) / count,
      };
      let best = this.index,
        d = distance(p, this.tip);
      if (d > 34) {
        this.misses++;
        this.last = undefined;
        return;
      }
      for (let i = this.index + 1; i <= Math.min(this.index + 18, this.stroke.length - 1); i++) {
        const e = distance(p, this.stroke[i]);
        // A sparse pointer event can straddle the hairpin in 福. Accept
        // a longer advance only when the outgoing arm is close to the pen.
        if (e < d && (i - this.index <= 5 || e < 5)) {
          best = i;
          d = e;
        }
      }
      if (this.stroke.length - best <= 10 && distance(p, this.stroke.at(-1)!) < 10)
        best = this.stroke.length - 1;
      while (this.index < best) {
        this.index++;
        this.error += Math.max(0, d - 2);
        write({ ...this.tip, x: this.tip.x * 0.7 + p.x * 0.3, y: this.tip.y * 0.7 + p.y * 0.3 });
      }
    }
    this.last = point;
  }
}
