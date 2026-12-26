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

// Successive holes sit one or sqrt(2) spacings apart. Keep the tool moving
// across them, and reserve the higher arc for a gap between separate strokes.
export function strokePose(
  f: number,
  distance: number,
  fromZ: number,
  raising: boolean,
) {
  if (distance > 1.5) return contactPose(f, distance, fromZ, raising);
  const t = Math.max(0, Math.min(1, f));
  const travel = 0.84 * t + 0.16 * smoothStep(t);
  const surface = raising ? 0.96 : 0.19;
  const z =
    fromZ +
    (surface - fromZ) * smoothStep(t) +
    Math.sin(Math.PI * t) * (raising ? 0.055 : 0.035);
  const bead = raising
    ? smoothStep((travel - 0.35) / 0.65)
    : 1 - smoothStep((travel - 0.08) / 0.72);
  return { travel, z, bead };
}
export function strokeTime(distance: number, raising: boolean, pace: number) {
  const travel =
    distance > 1.5
      ? 0.075 + 0.052 * Math.sqrt(distance)
      : 0.072 + 0.027 * distance;
  return travel * pace * (raising ? 1 : 0.63);
}
export const readTime = 1.65;
export const resetTime = 1.05;
export function turnFraction(remaining: number) {
  return smoothStep(1 - remaining / 0.56);
}
