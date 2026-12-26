export const codes = Array.from({ length: 10000 }, (_, i) =>
  String(i).padStart(4, "0"),
).filter((x) => new Set(x).size === 4);
export function score(secret: string, guess: string) {
  let a = 0,
    b = 0;
  for (let i = 0; i < 4; i++) {
    if (secret[i] === guess[i]) a++;
    else if (secret.includes(guess[i])) b++;
  }
  return { a, b };
}
export function narrow(pool: string[], guess: string, a: number, b: number) {
  return pool.filter((x) => {
    const r = score(x, guess);
    return r.a === a && r.b === b;
  });
}

export function arrangements(digits: string) {
  return codes.filter((code) => [...code].every((d) => digits.includes(d)));
}

// Prefer a single exchange when the remaining clues allow it.
export function nearest(pool: string[], current: string) {
  const matches = pool.map((code) => score(current, code).a);
  const best = Math.max(...matches);
  return pool.filter((_, i) => matches[i] === best);
}
