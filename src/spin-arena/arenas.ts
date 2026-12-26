export type ArenaId = 'bowl' | 'gates' | 'drums';
export const ARENA_IDS: readonly ArenaId[] = ['bowl', 'gates', 'drums'];

/** Every arena is a disc of this radius; the wall sits exactly on it. */
export const ARENA_R = 5;
export const START_R = 3.9;

export interface ArenaSpec {
  id: ArenaId;
  /** Floor height at distance r from the centre. */
  height(r: number): number;
  /** d(height)/dr, the slope tops slide down. */
  slope(r: number): number;
  /** Openings in the wall: centre angle and half width, in radians. */
  gaps: readonly { angle: number; half: number }[];
  /** Gates stay shut until this second, so every round gets a real exchange first. */
  gatesOpenAt: number;
  bumpers: { count: number; orbit: number; radius: number; speed: number } | null;
  /** Standing inside this radius fills the special gauge faster. */
  chargeRadius: number;
}

const HILL_H = 0.85;
const HILL_W = 1.45;

export const ARENAS: Record<ArenaId, ArenaSpec> = {
  bowl: {
    id: 'bowl',
    height: (r) => 0.046 * r * r,
    slope: (r) => 0.092 * r,
    gaps: [],
    gatesOpenAt: 0,
    bumpers: null,
    chargeRadius: 0,
  },
  gates: {
    id: 'gates',
    height: (r) => 0.013 * r * r,
    slope: (r) => 0.026 * r,
    // Mirror-symmetric about the launch axis so neither side starts closer to an exit.
    gaps: [
      { angle: Math.PI / 2, half: 0.31 },
      { angle: (Math.PI * 7) / 6, half: 0.31 },
      { angle: (Math.PI * 11) / 6, half: 0.31 },
    ],
    gatesOpenAt: 8,
    bumpers: null,
    chargeRadius: 0,
  },
  drums: {
    id: 'drums',
    height: (r) => HILL_H * Math.exp(-((r / HILL_W) ** 2)) + 0.03 * r * r,
    slope: (r) => ((-2 * r) / (HILL_W * HILL_W)) * HILL_H * Math.exp(-((r / HILL_W) ** 2)) + 0.06 * r,
    gaps: [],
    gatesOpenAt: 0,
    bumpers: { count: 2, orbit: 2.75, radius: 0.45, speed: 0.42 },
    chargeRadius: 0.95,
  },
};

export function angleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function inGap(arena: ArenaSpec, angle: number): boolean {
  return arena.gaps.some((g) => Math.abs(angleDiff(angle, g.angle)) < g.half);
}

export function bumperPositions(arena: ArenaSpec, time: number): { x: number; z: number }[] {
  const b = arena.bumpers;
  if (!b) return [];
  return Array.from({ length: b.count }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI * 2) / b.count + time * b.speed;
    return { x: Math.cos(a) * b.orbit, z: Math.sin(a) * b.orbit };
  });
}
