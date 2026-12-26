export function shuffle<T>(items: T[], random = Math.random) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function rounds(count: number) {
  const pool = Array.from({ length: count }, (_, i) => i);
  return shuffle(pool)
    .slice(0, 5)
    .map((answer) => ({
      answer,
      choices: shuffle([
        answer,
        ...shuffle(pool.filter((n) => n !== answer)).slice(0, 2),
      ]),
    }));
}
export function award(progress: number) {
  return Math.round(100 * (1 - Math.min(1, Math.max(0, progress)))) + 100;
}
