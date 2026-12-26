import { MathUtils } from "three";

// The order is independent of frame rate, materials and random scene decoration.
export function orderFor(code) {
  const hasRoll = String(code).startsWith("R");
  let seed = Number(hasRoll ? code.slice(1) : code);
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const flavors = [0, 1, 2, 3, 4, 5];
  const shapes = [true, true, false, false];
  const order = Array.from({ length: 4 }, () => ({
    flavor: flavors.splice(Math.floor(random() * flavors.length), 1)[0],
    round: shapes.splice(Math.floor(random() * shapes.length), 1)[0],
    count: 9 + Math.floor(random() * 6),
    seed: random() * 6,
    angle: random() * 0.36 - 0.18,
    targets: Array.from({ length: 3 }, () => 0.32 + random() * 0.36),
  }));
  if (hasRoll) {
    const piece = order.find((item) => item.round);
    piece.rolled = true;
    piece.targets[2] = 0.44 + 0.23 * random();
  }
  return order;
}
export function progressFor(stage, dx, seconds, width, piece) {
  const travel = Math.min(260, width * 0.44);
  return MathUtils.clamp(
    stage === 1 ? Math.abs(dx) / travel : seconds / (1.55 - 0.12 * (piece - 1)),
    0,
    1,
  );
}
export function previewTime(stage, position) {
  return stage === 1 ? 0.38 + 0.14 * position : 0.55 + 0.115 * position;
}
