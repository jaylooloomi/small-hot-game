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
