export function crossing(
  previous: number,
  s: number,
  x: number,
  pads: number[],
  cones: number[],
) {
  const marker = Math.floor(s / 40);
  if (marker === 0 || previous >= marker * 40) return 0;
  const lane = (marker % 2 ? pads : cones)[Math.floor((marker - 1) / 2)];
  if (lane === undefined) return 0;
  return marker % 2
    ? Math.abs(x - lane) < 1.6
      ? 6
      : 0
    : Math.abs(x - lane) < 1.08
      ? -5
      : 0;
}
// Interpolate crossings inside a simulation step so array order cannot break a close finish.
export function finishers<T extends { place: number; s: number; v: number }>(
  cars: T[],
) {
  return cars
    .filter((c) => !c.place && c.s >= 900)
    .sort((a, b) => (b.s - 900) / b.v - (a.s - 900) / a.v);
}
export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export const tick = 1 / 120;
export type Snapshot = {
  steering: number;
  x: number;
  s: number;
  v: number;
  place: number;
};
export class FinishTape {
  private frames: Snapshot[][] = [];
  private cursor = 0;
  record(cars: Snapshot[]) {
    this.frames[this.cursor] = cars.map(({ x, s, v, place, steering }) => ({
      steering,
      x,
      s,
      v,
      place,
    }));
    this.cursor = (this.cursor + 1) % 300;
  }
  sample(seconds: number) {
    const offset = Math.min(
      this.frames.length - 1,
      Math.max(0, Math.floor(seconds / tick)),
    );
    return this.frames[(this.cursor + offset) % this.frames.length];
  }
}

export type Rider = Snapshot & { i: number; target: number; next: number };
export function advance(
  cars: Rider[],
  time: number,
  lead: number,
  random: () => number,
  center: (s: number) => number,
  pads: number[],
  cones: number[],
  control: { driver: number; steer: number; brake: boolean; watch: number },
) {
  const dt = tick;
  let effect = 0;
  for (const c of cars) {
    if (c.place) {
      c.s += c.v * dt;
      c.v *= Math.exp(-dt);
      continue;
    }
    const driver = c.i === control.driver;
    if (time > c.next) {
      c.next = time + 1 + random() * 2;
      c.target = random() * 7.6 - 3.8;
    }
    const prev = c.s;
    const lateral = driver
      ? control.steer * 6
      : Math.max(-4, Math.min(4, (c.target - c.x) * 2));
    c.steering += (lateral / 6 - c.steering) * dt * 9;
    c.x += dt * lateral;
    const bend = center(c.s + 1) + center(c.s - 1) - 2 * center(c.s);
    c.x -= dt * bend * c.v * c.v * 0.14;
    c.v +=
      dt *
      (4.6 -
        2 * Math.cos(c.s / 29) -
        0.009 * c.v * c.v +
        Math.min(2, (lead - c.s) * 0.15) -
        (driver && control.brake ? 11 : 0));
    if (Math.abs(c.x) > 4.08) {
      c.x = Math.sign(c.x) * 4.05;
      c.v -= dt * 14;
    }
    c.v = Math.max(7, Math.min(34, c.v));
    c.s += dt * c.v;
    const change = crossing(prev, c.s, c.x, pads, cones);
    if (change) {
      c.v = Math.max(7, c.v + change);
      if (c.i === control.watch) effect = change;
    }
  }
  for (const a of cars)
    for (const b of cars) {
      if (a.i >= b.i || a.place || b.place || Math.abs(a.s - b.s) > 2.1)
        continue;
      const overlap = 1.46 - Math.abs(a.x - b.x);
      if (overlap > 0) {
        const k = a.x > b.x ? 1 : -1;
        a.x += (k * overlap) / 2;
        b.x -= (k * overlap) / 2;
        a.target = a.x + k;
        b.target = b.x - k;
        a.x = Math.max(-4.08, Math.min(4.08, a.x));
        b.x = Math.max(-4.08, Math.min(4.08, b.x));
        const [front, back] = a.s > b.s ? [a, b] : [b, a];
        if (back.v > front.v) {
          const impulse = (back.v - front.v) * 0.8;
          front.v += impulse;
          back.v -= impulse;
        }
      }
    }

  return effect;
}
