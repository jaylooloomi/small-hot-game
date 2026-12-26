export function cursor(seconds, piece) {
  const phase = (seconds * (0.78 + 0.12 * (piece - 1))) % 2;
  return 1 - Math.abs(phase - 1);
}
export function judge(position, center) {
  const error = Math.abs(position - center);
  return error <= 0.060001 ? 100 : error <= 0.140001 ? 70 : 20;
}
