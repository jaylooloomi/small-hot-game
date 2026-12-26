export type Point = { x: number; y: number };
export type StrokePoint = Point & { pressure?: number };

export function brushRadius(liner: boolean, pressure?: number) {
  // A mouse or ordinary touch retains a predictable full-width stroke.
  const load =
    pressure === undefined
      ? 1
      : 0.28 + 0.72 * Math.sqrt(Math.min(1, Math.max(0, pressure)));
  return (liner ? 10 : 56) * load;
}
export type Slot = Point & { r: number };

// Deal every design before repeating, including across the refill boundary.
export function stickerDeck(pack: number, count: number) {
  const kinds: number[] = [];
  while (kinds.length < count) {
    const bag = Array.from({ length: 8 }, (_, i) => pack * 8 + i);
    while (bag.length && kinds.length < count) {
      let index = Math.floor(Math.random() * bag.length);
      if (bag[index] === kinds.at(-1)) index = (index + 1) % bag.length;
      kinds.push(...bag.splice(index, 1));
    }
  }
  return kinds;
}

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
  if (previous.x < 0 || previous.x > 600 || next.x < 0 || next.x > 600)
    return front;
  return Math.min(1250, front + Math.max(0, next.y - previous.y));
}

// Offset at the right end of the blade. Limit changes to the distance
// travelled so neither end can lift film that has already adhered.
export function bladeTilt(tilt: number, start: number, end: number, x: number) {
  const limit = Math.min(56, end, 1250 - end);
  const desired = Math.max(-limit, Math.min(limit, (x - 300) / 4));
  const travel = end - start;
  return Math.max(tilt - travel, Math.min(tilt + travel, desired));
}

export function bubblePosition(
  b: Point & { r: number },
  front: number,
  tilt: number,
) {
  const edge = front + (tilt * (b.x - 300)) / 300;
  const pressure = Math.max(0, edge + b.r - b.y);
  const direction = b.x < 300 ? -1 : 1;
  const x = b.x + direction * pressure * (0.42 + b.r / 50);
  const y = Math.max(b.y, front + (tilt * (x - 300)) / 300 + b.r);
  const scale = Math.max(
    0,
    Math.min(1, x / b.r, (600 - x) / b.r, (1200 - y) / b.r),
  );
  return { x, y, r: b.r * scale, compression: Math.min(1, pressure / b.r) };
}

// Use the same transverse profile for the mesh, cuticle and hit testing.
export function nailWidth(y: number) {
  const v = (y - 600) / 416;
  if (Math.abs(v) >= 1) return 0;
  return (221 + 15 * v) * Math.sqrt(1 - Math.abs(v) ** (v < 0 ? 4.5 : 3.2));
}

// Let the edge of a broad brush catch the nail, even if its centre
// starts just beyond the outline. Hard decorations still need a centre hit.
export function touchesNail(point: Point, radius: number) {
  const x = Math.abs(point.x - 300);
  for (let offset = -radius; offset <= radius; offset += 2) {
    const width = nailWidth(point.y + offset);
    if (width > 0 && x < width + Math.sqrt(radius ** 2 - offset ** 2))
      return true;
  }
  return false;
}

export function onSurface(mode: number, { x, y }: Point) {
  if (mode === 2) return Math.abs(x - 300) < nailWidth(y);
  return (
    x >= 0 &&
    x <= 600 &&
    y >= 0 &&
    y <= 1200 &&
    (mode === 1 || x > 300 || y > 320)
  );
}
