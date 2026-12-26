// Independent streams keep input, audio and decorative randomness out of world generation.
export function stream(seed, channel = 0) {
  let state = (seed + Math.imul(channel, 0x9e3779b9)) >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export function seedFrom(value) {
  return /^[0-9]{6}$/.test(value) ? Number(value) : null;
}
export const label = (seed) => String(seed).padStart(6, "0");
export function following(seed) {
  // Full-period sequence modulo a million, including 000000.
  return (seed * 421 + 32719) % 1000000;
}
export const climates = [
  { name: "細雨", spell: 2, discovery: "雨後虹橋", color: 0x7899bd },
  { name: "飄雪", spell: 0, discovery: "冰焰花火", color: 0xc5d7e8 },
  { name: "花吹雪", spell: 4, discovery: "春風蝶舞", color: 0xfab5c8 },
];
export function forecast(seed, seconds) {
  const cycle = Math.floor(seconds / 18);
  const t = seconds - cycle * 18;
  const random = stream(seed, 2);
  const start = Math.floor(random() * 3);
  const index = (start + cycle * (random() < 0.5 ? 1 : 2)) % 3;
  const intensity = Math.max(0, Math.min(1, t / 2, (15 - t) / 3));
  return {
    index,
    ...climates[index],
    intensity,
    secondsLeft: Math.ceil(18 - t),
  };
}
