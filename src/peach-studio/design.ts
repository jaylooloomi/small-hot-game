export type Point = { x: number; y: number };
export type Slot = Point & { r: number };

export function layout(style: number): Slot[] {
  const slots: Slot[] = [{ x: 460, y: 140, r: 95 }];
  if (style === 1) {
    slots.push({ x: 300, y: 712, r: 178 });
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI * 2 * i) / 10;
      slots.push({
        x: 300 + 230 * Math.sin(angle),
        y: 712 + 355 * Math.cos(angle),
        r: 51,
      });
    }
  } else {
    const columns = style === 2 ? 2 : 3;
    const rows = columns === 2 ? 3 : 4;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < columns; j++) {
        slots.push({
          x: ((j + 0.5) * 600) / columns,
          y: 270 + ((i + 0.5) * 925) / rows,
          r: columns === 2 ? 116 : 78,
        });
      }
    }
  }
  return slots;
}

export function pushFilm(front: number, previous: Point, next: Point) {
  if (next.x < 0 || next.x > 600) return front;
  return Math.min(1250, front + Math.max(0, next.y - previous.y));
}

export function onSurface(mode: number, { x, y }: Point) {
  if (mode === 2) return ((x - 300) / 250) ** 2 + ((y - 600) / 416) ** 2 <= 1;
  return (
    x >= 0 &&
    x <= 600 &&
    y >= 0 &&
    y <= 1200 &&
    (mode === 1 || x > 300 || y > 320)
  );
}
