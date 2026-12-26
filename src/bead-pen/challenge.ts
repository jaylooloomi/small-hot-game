import { shuffle } from './quiz';

export type Question = { answer: number; choices: number[] };

// A replay link carries five questions, including the original option order.
// Each three-character code represents three base-16 shape IDs and a pick.
const size = 16;
export function packQuiz(deck: Question[]) {
  return deck
    .map(({ answer, choices }) => {
      const value = choices.reduce(
        (acc, id) => acc * size + id,
        choices.indexOf(answer),
      );
      return value.toString(36).padStart(3, '0');
    })
    .join('');
}
export function unpackQuiz(code: string): Question[] | undefined {
  if (!/^[a-z0-9]{15}$/.test(code)) return;
  const result: Question[] = [];
  for (let i = 0; i < code.length; i += 3) {
    let value = parseInt(code.slice(i, i + 3), 36);
    const choices: number[] = [];
    for (let k = 0; k < 3; k++) {
      choices.unshift(value % size);
      value = Math.floor(value / size);
    }
    if (value >= 3 || new Set(choices).size !== 3) return;
    const answer = choices[value];
    if (result.some((q) => q.answer === answer)) return;
    result.push({ answer, choices });
  }
  return result;
}
export function nextChallenge(previous: Question[] = []) {
  const pool = Array.from({ length: size }, (_, i) => i);
  const used = new Set(previous.map((q) => q.answer));
  return shuffle(pool.filter((id) => !used.has(id)))
    .slice(0, 5)
    .map((answer) => ({
      answer,
      choices: shuffle([
        answer,
        ...shuffle(pool.filter((id) => id !== answer)).slice(0, 2),
      ]),
    }));
}
export function validBest(raw: string | null) {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= 1000 ? n : 0;
}
