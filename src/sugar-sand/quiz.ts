import { handwriting } from './path';
import { letters } from './letters';

const pairs = [
  ['福', '祝'],
  ['花', '茶'],
  ['吉', '志'],
  ['木', '本'],
  ['米', '果'],
  ['春', '心'],
];
export const seconds = 12;
export const count = pairs.length;
// The link identifies a six-question set. Keep game randomness separate
// from particle noise, device frame rate and player actions.
export function quiz(seed: number) {
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  function shuffle<T>(items: T[]) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[j], result[i]] = [result[i], result[j]];
    }
    return result;
  }
  return shuffle(pairs).map((pair) => {
    const name = pair[Math.floor(random() * 2)];
    const others = shuffle(pairs.filter((p) => p !== pair)).slice(0, 2);
    const choices = shuffle([pair, ...others].flat());
    return { name, choices, strokes: handwriting(letters[name], random) };
  });
}
export function readSeed(value: string | null) {
  if (!value || !/^\d{1,10}$/.test(value) || Number(value) > 0xffffffff) return undefined;
  return Number(value);
}
export function quizLink(href: string, seed: number) {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('quiz', String(seed));
  return url.href;
}
export function quizFrame(time: number, length: number, final: boolean) {
  const progress = Math.min(1, time / seconds);
  const reveal = final ? 6 : 3;
  const sweep = Math.max(0, time - seconds - reveal);
  return {
    cursor: progress * length,
    remaining: Math.max(0, Math.ceil(seconds - time)),
    sweep: Math.min(1, sweep / 1.3),
  };
}
