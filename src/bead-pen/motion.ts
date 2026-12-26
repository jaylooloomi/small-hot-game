// Position is in board spacings. A short stroke ends with the tip above the
// centre of the socket, leaving the final part of the movement for contact.
export function smoothStep(value: number) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}
export function contactPose(
  f: number,
  distance: number,
  fromZ: number,
  raising: boolean,
) {
  const reach = 1 - Math.min(0.34, 0.52 / (1 + distance));
  const travel = smoothStep(f / reach);
  const press = smoothStep((f - reach) / (1 - reach));
  const bead = raising
    ? smoothStep((f - reach + 0.12) / (0.12 + 1 - reach))
    : 1 - press;
  const clearance = Math.min(3, distance * 0.19 + (raising ? 0.02 : 0.52));
  const z =
    fromZ +
    (0.96 - fromZ) * travel +
    Math.sin(Math.PI * travel) * clearance -
    (raising ? 0 : 0.77 * press);
  return { travel, z, bead };
}
