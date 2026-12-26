import { distance, type Point, type Sample } from './path';
import { SIZE, Sand } from './sand';

export type Line = { tint: number; samples: Sample[] };
const limit = 24000;
const clamp = (n: number) => Math.max(1, Math.min(SIZE - 1, n));

// Sample by distance so a fast mouse move and a sequence of touch events
// produce a continuous ridge. Keep the source path immutable during playback.
export class Sketch {
  lines: Line[] = [];
  private history: Line[][] = [];
  private future: Line[][] = [];
  active?: Line;
  private radius = 8;
  private length = 0;

  get full() {
    return this.length >= limit - 1 || this.lines.length >= 180;
  }
  get canUndo() {
    return this.history.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }

  commit(next: Line[]) {
    this.history.push(this.lines);
    if (this.history.length > 64) this.history.shift();
    this.future = [];
    this.replace(next);
  }
  private replace(lines: Line[]) {
    this.lines = lines;
    this.length = lines.reduce((n, l) => n + l.samples.length, 0);
  }
  undo() {
    const previous = this.history.pop();
    if (!previous) return;
    this.future.push(this.lines);
    this.replace(previous);
  }
  redo() {
    const next = this.future.pop();
    if (!next) return;
    this.history.push(this.lines);
    this.replace(next);
  }
  clear() {
    if (this.lines.length) this.commit([]);
  }

  begin(sand: Sand, point: Point, radius: number, tint: number) {
    if (this.active || this.full) return;
    this.radius = radius;
    const a = { x: clamp(point.x), y: clamp(point.y), r: radius };
    this.active = { tint, samples: [a] };
    sand.refill([a], tint);
  }
  move(sand: Sand, point: Point) {
    const line = this.active;
    if (!line) return;
    const last = line.samples.at(-1)!;
    const target = { x: clamp(point.x), y: clamp(point.y) };
    const span = distance(last, target);
    if (span < 0.55) return;
    const count = Math.ceil(span);
    const end = Math.min(count, limit - this.length - line.samples.length);
    for (let j = 1; j <= end; j++) {
      const sample = {
        x: last.x + ((target.x - last.x) * j) / count,
        y: last.y + ((target.y - last.y) * j) / count,
        r: this.radius,
      };
      // The live brush is fed as it moves; only recorded strokes have a known length.
      sand.load = Math.max(sand.load, 3000);
      sand.drag(sample, line.samples.at(-1)!);
      line.samples.push(sample);
    }
  }
  finish() {
    if (!this.active) return;
    this.commit([...this.lines, this.active]);
    this.active = undefined;
  }
  redraw(sand: Sand) {
    sand.clear();
    for (const { tint, samples } of this.lines) {
      sand.refill(samples, tint);
      for (let i = 1; i < samples.length; i++) sand.drag(samples[i], samples[i - 1]);
    }
  }
  playback(random = Math.random) {
    return this.lines.map(({ samples }) => {
      const pressure = 0.965 + random() * 0.07;
      const phase = random() * Math.PI * 2;
      return samples.map(({ x, y, r }, i) => ({
        x,
        y,
        r: r * pressure * (1 + 0.025 * Math.sin(phase + i * 0.05)),
      }));
    });
  }
}
