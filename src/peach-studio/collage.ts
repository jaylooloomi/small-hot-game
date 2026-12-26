import type { Point } from './design';

export type Decal = Point & { k: number; a: number; r: number };
type Snapshot = { layers: Decal[]; selected: number; theme: number };
export type Edit = 'smaller' | 'larger' | 'rotate' | 'remove' | 'raise';

// Keep the artwork inside the glass and away from the camera island.
export function fit(d: Decal): Decal {
  const margin = d.r * 1.12 + 6;
  const x = Math.max(margin, Math.min(600 - margin, d.x));
  const y = Math.max(margin, Math.min(1200 - margin, d.y));
  if (x < 284 + margin && y < 298 + margin) {
    if (284 + margin <= 600 - margin && x - 284 > y - 298)
      return { ...d, x: 284 + margin, y };
    return { ...d, x, y: 298 + margin };
  }
  return { ...d, x, y };
}

export class Collage {
  theme = 0;
  recolor(theme: number) {
    if (this.moving || this.theme === theme) return;
    this.commit(this.snapshot());
    this.theme = theme;
  }
  private past: Snapshot[] = [];
  private future: Snapshot[] = [];
  private gesture?: {
    before: Snapshot;
    origin: Point;
    item: Decal;
    added: boolean;
  };
  layers: Decal[] = [];
  selected = -1;

  get current() {
    return this.layers[this.selected];
  }
  get canUndo() {
    return !!this.past.length;
  }
  get canRedo() {
    return !!this.future.length;
  }
  get moving() {
    return !!this.gesture;
  }

  private snapshot(): Snapshot {
    return { layers: this.layers, selected: this.selected, theme: this.theme };
  }
  private commit(before: Snapshot) {
    this.past.push(before);
    if (this.past.length > 80) this.past.shift();
    this.future = [];
  }
  undo() {
    if (!this.canUndo || this.moving) return;
    this.future.push(this.snapshot());
    Object.assign(this, this.past.pop());
  }
  redo() {
    if (!this.canRedo || this.moving) return;
    this.past.push(this.snapshot());
    Object.assign(this, this.future.pop());
  }
  hit(pt: Point) {
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const d = this.layers[i];
      if (Math.hypot(pt.x - d.x, pt.y - d.y) <= Math.max(d.r, 56)) return i;
    }
    return -1;
  }
  begin(origin: Point, candidate: Decal, forceNew = false, anchor = origin) {
    const before = this.snapshot();
    this.selected = forceNew ? -1 : this.hit(origin);
    const added = this.selected < 0;
    if (added) {
      this.selected = this.layers.length;
      this.layers = [...this.layers, fit(candidate)];
    }
    this.gesture = {
      before,
      origin: anchor,
      item: added ? candidate : this.current,
      added,
    };
  }
  move(pt: Point) {
    if (!this.gesture) return;
    const { origin, item } = this.gesture;
    const next = fit({
      ...item,
      x: item.x + pt.x - origin.x,
      y: item.y + pt.y - origin.y,
    });
    this.layers = this.layers.map((d, i) => (i === this.selected ? next : d));
  }
  end(cancel = false) {
    if (!this.gesture) return;
    const { before, item, added } = this.gesture;
    this.gesture = undefined;
    if (cancel) Object.assign(this, before);
    else if (
      added ||
      Math.hypot(item.x - this.current.x, item.y - this.current.y) > 2
    )
      this.commit(before);
    else this.layers = before.layers;
  }
  edit(op: Edit) {
    const item = this.current;
    if (!item || this.moving) return;
    const before = this.snapshot();
    if (op === 'remove' || op === 'raise') {
      if (op === 'raise' && this.selected === this.layers.length - 1) return;
      this.layers = this.layers.filter((_, i) => i !== this.selected);
      this.selected = -1;
      if (op === 'raise') {
        this.selected = this.layers.length;
        this.layers.push(item);
      }
    } else {
      const r =
        op === 'rotate'
          ? item.r
          : Math.max(40, Math.min(190, item.r + (op === 'larger' ? 18 : -18)));
      if (op !== 'rotate' && r === item.r) return;
      const next = fit({
        ...item,
        r,
        a: item.a + (op === 'rotate' ? Math.PI / 8 : 0),
      });
      this.layers = this.layers.map((d, i) => (i === this.selected ? next : d));
    }
    this.commit(before);
  }
}
