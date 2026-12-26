import { cell, columns } from './art';

const arrows: Record<string, [number, number]> = {
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
};
export class BoardCursor {
  private x = 0;
  private y = 0;
  private marker = document.getElementById('cursor')!;
  private zoom = document.getElementById('loupe')!;
  private status = document.getElementById('position')!;
  private dots = Array.from({ length: 25 }, () => document.createElement('i'));
  constructor(
    private raised: Set<number>,
    private project: (
      x: number,
      y: number,
    ) => { x: number; y: number; diameter: number },
  ) {
    this.zoom.append(...this.dots);
  }
  hide() {
    this.marker.hidden = this.zoom.hidden = true;
  }
  update() {
    if (!this.marker.hidden) this.show(this.x, this.y);
  }
  show(x: number, y: number, touch = false) {
    const id = cell(x, y);
    if (id < 0) {
      this.hide();
      return;
    }
    this.x = x;
    this.y = y;
    const p = this.project(x, y);
    this.marker.hidden = false;
    this.marker.style.left = p.x + 'px';
    this.marker.style.top = p.y + 'px';
    this.marker.style.setProperty('--cell', Math.max(12, p.diameter) + 'px');
    this.zoom.hidden = !touch;
    if (touch) {
      this.zoom.style.left =
        Math.max(60, Math.min(innerWidth - 60, p.x)) + 'px';
      this.zoom.style.top = (p.y > 138 ? p.y - 86 : p.y + 86) + 'px';
      this.dots.forEach((dot, i) => {
        const idx = cell(x + (i % 5) - 2, y + 2 - Math.floor(i / 5));
        dot.style.visibility = idx < 0 ? 'hidden' : 'visible';
        dot.classList.toggle('raised', this.raised.has(idx));
      });
    }
  }
  key(e: KeyboardEvent, change: (id: number, add: boolean) => void) {
    const direction = arrows[e.key];
    const press = e.code === 'Space' || e.key === 'Enter';
    if (!direction && !press) return false;
    e.preventDefault();
    if (direction) {
      const nx = this.x + direction[0],
        ny = this.y + direction[1];
      if (cell(nx, ny) < 0) return true;
      this.x = nx;
      this.y = ny;
    }
    const id = cell(this.x, this.y);
    if (press && !e.repeat) change(id, !this.raised.has(id));
    else if (direction && e.shiftKey && !this.raised.has(id)) change(id, true);
    this.show(this.x, this.y);
    this.status.textContent = `第 ${(id % columns) + 1} 欄，第 ${Math.floor(id / columns) + 1} 列，${this.raised.has(id) ? '凸珠' : '空孔'}`;
    return true;
  }
}
