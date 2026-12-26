export const sites = [
  { name: "潮音塔", x: -30, z: -5, clue: "西北岸，白塔下的紅光" },
  { name: "朱鳥居", x: 30, z: -5, clue: "東北岸，兩根朱紅門柱" },
  { name: "竹月園", x: -30, z: 5, clue: "西南岸，竹葉沙沙響" },
  { name: "風車埠", x: 30, z: 5, clue: "東南岸，四片轉動的帆" },
];
export const bridges = [-28, -14, 0, 14, 28];
export function bridge(x) {
  return Math.max(-28, Math.min(28, Math.round(x / 14) * 14));
}
export function mission(seed) {
  const from = (seed >>> 4) % 4;
  return { from, to: from ^ 2 ^ ((seed >>> 8) & 1) };
}
export function waypoint(pos, goal) {
  const target = goal.clone();
  target.x = Math.min(34, Math.max(-34, target.x));
  target.z = Math.min(7, Math.max(-7, target.z));
  if (Math.abs(target.z) < 2) target.x = bridge(target.x);
  const crossing = bridge(pos.x);
  if (Math.abs(pos.z) < 2) {
    if (Math.abs(target.z) < 2 && crossing === target.x) return target;
    return target.set(crossing, 0, Math.sign(target.z || pos.z || 1) * 2.25);
  }
  if (pos.z * target.z <= 0 || Math.abs(target.z) < 2) {
    const entry = Math.abs(target.z) < 2 ? target.x : crossing;
    if (Math.abs(pos.x - entry) > 0.34) return target.set(entry, 0, pos.z);
    target.x = entry;
  }
  return target;
}
