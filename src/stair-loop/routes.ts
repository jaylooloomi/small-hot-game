import { CatmullRomCurve3, Vector3 } from "three";

const start = [
  [4, 3.2, -1.5],
  [4.55, 3.19, -1.353],
  [4.953, 3.14, -0.95],
];
const finish = [
  [-5.1, 0.02, -0.15],
  [-4.976, 0, -0.94],
  [-4.55, 0, -1.35],
  [-4, 0, -1.5],
];
const forest = [
  ...start,
  [5.1, 3, -0.41],
  [4.6, 2.6, 0.26],
  [2.4, 1.36, 0.68],
  [1, 1.16, 1.74],
  [-0.6, 0.91, 2.07],
  [-2.6, 0.28, 1.07],
  [-4.32, 0.09, 0.85],
  ...finish,
];

// One full descending coil plus a quarter turn into the home straight.
// Leave more than a penguin's height below the entry deck.
const coil = Array.from({ length: 21 }, (_, i) => {
  const angle = (i * Math.PI) / 8;
  return [
    3.78 + 1.26 * Math.cos(angle),
    2.98 -
      0.09 * Math.min(i, 7) -
      0.198 * Math.max(0, Math.min(i, 16) - 7) -
      0.056 * Math.max(0, i - 16),
    1.16 + 1.26 * Math.sin(angle),
  ];
});
const spiral = [
  ...start,
  [5.105, 3.09, -0.43],
  ...coil,
  [2.08, 0.31, 2.43],
  [0.45, 0.28, 1.71],
  [-1.85, 0.23, 0.42],
  [-4.28, 0.1, 0.84],
  ...finish,
];
const wave = [
  ...start,
  [5.12, 3, -0.12],
  [4.32, 2.4, 1.69],
  [3, 1.48, 2.22],
  [1.72, 1.76, 1.41],
  [0.3, 1.88, 0.26],
  [-1, 0.82, 0.81],
  [-2.38, 0.26, 2.29],
  [-3.98, 0.17, 2.12],
  [-5.03, 0.06, 0.83],
  ...finish,
];

export const routes = [
  {
    id: "forest",
    name: "松林彎道",
    points: forest,
    rail: 0xff5540,
    bed: 0xffcd55,
    edge: 0xea8b22,
    trees: [
      [-3.7, 2.17, 1.7],
      [-3, 2.35, 1],
      [3.6, 2, 2],
      [4.55, 1.76, 1.32],
      [2.7, 2.4, 0.9],
      [-1, -0.2, 1.2],
    ],
  },
  {
    id: "spiral",
    name: "薄荷螺旋",
    points: spiral,
    rail: 0x007c87,
    bed: 0x96ffde,
    edge: 0x269f9e,
    trees: [
      [-3.8, 2.33, 1.5],
      [-2.85, 2.15, 0.98],
      [-1.84, 2.47, 1.24],
      [1.72, 0.13, 1.4],
    ],
  },
  {
    id: "wave",
    name: "莓果波浪",
    points: wave,
    rail: 0x934696,
    bed: 0xffadc4,
    edge: 0xd44785,
    trees: [
      [-3, 0.04, 1.4],
      [-2.21, 0.02, 0.89],
      [0.26, 2.16, 1.24],
      [1.06, 2.58, 0.8],
      [5.07, 2.49, 1.25],
    ],
  },
];
export type Route = (typeof routes)[number];
export function createPath(route: Route) {
  const raw = new CatmullRomCurve3(route.points.map((p) => new Vector3(...p)));
  raw.arcLengthDivisions = 800;
  // Round the corners over a fixed physical length, preserving both landings.
  const points = raw.getSpacedPoints(Math.ceil(raw.getLength() * 10));
  const path = new CatmullRomCurve3(
    points.map((point, i) => {
      const n = 5;
      const end = points.length - 1;
      const sum = point.clone();
      for (let offset = 1; offset <= n; offset++) {
        const lo = i - offset,
          hi = i + offset;
        sum.add(
          lo < 0
            ? points[0].clone().multiplyScalar(2).sub(points[-lo])
            : points[lo],
        );
        sum.add(
          hi > end
            ? points[end]
                .clone()
                .multiplyScalar(2)
                .sub(points[2 * end - hi])
            : points[hi],
        );
      }
      return sum.divideScalar(2 * n + 1);
    }),
  );
  path.arcLengthDivisions = 800;
  return path;
}
export function trackPoint(path: CatmullRomCurve3, u: number, side = 0) {
  const p = path.getPointAt(u);
  if (!side) return p;
  const d = path.getTangentAt(u);
  return p.addScaledVector(new Vector3(-d.z, 0, d.x).normalize(), side);
}

// Integrate travel time along equal-length segments. A loss of altitude
// adds speed, climbing the hump takes it away, and the last curve brakes.
export function waveTiming(path: CatmullRomCurve3) {
  const n = 256;
  const times = [0];
  for (let i = 1; i <= n; i++) {
    const u = (i - 0.5) / n;
    const height = path.getPointAt(u).y;
    const speed = Math.sqrt(1 + 1.25 * (3.2 - height));
    const brake = 1 + 1.6 * Math.max(0, (u - 0.75) * 4) ** 2;
    times.push(times[i - 1] + brake / speed);
  }
  return (progress: number) => {
    const time = progress * times[n];
    let lo = 0,
      hi = n;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (times[mid] < time) lo = mid;
      else hi = mid;
    }
    return (lo + (time - times[lo]) / (times[hi] - times[lo])) / n;
  };
}

export function slidePosition(
  t: number,
  seed: number,
  r: number,
  timing?: (progress: number) => number,
) {
  const a = (t - 10) / 10;
  const envelope = Math.sin(Math.PI * a);
  return {
    u:
      (timing ? timing(a) : a - 0.055 * Math.sin(2 * Math.PI * a)) +
      r * 0.012 * envelope * Math.sin(seed + 6 * a),
    side: r * 0.09 * envelope * Math.sin(seed + 13 * a),
  };
}

// Perform stunts on the open stretch past the upper turn.
export function stuntWindow(route: Route) {
  return route.id === "spiral" ? [15.9, 18.5] : [12, 15.6];
}
