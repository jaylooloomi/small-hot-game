import stages from './moves.json';
import { parsePuzzle } from './share.js';

// Each stage uses a different line target. Stay on a failed move until solved.
export function createRun(random = Math.random) {
  let set = Math.floor(random() * stages[0].length),
    index = -1,
    solved = false;
  let clean = 0,
    assisted = false;
  return {
    get stage() {
      return index + 1;
    },
    get clean() {
      return clean;
    },
    get finished() {
      return index === 2 && solved;
    },
    next(original) {
      if (index >= 0 && !solved) return null;
      if (index === 2 || index < 0) {
        clean = 0;
        index = 0;
        // A shared move may itself be from this collection.
        while (stages.some((stage) => stage[set] === original))
          set = (set + 1) % stages[0].length;
      } else index++;
      const move = parsePuzzle('#move=1.' + stages[index][set]);
      if (index === 2) set = (set + 1) % stages[0].length;
      solved = assisted = false;
      return move;
    },
    hint() {
      assisted = true;
    },
    submit(success) {
      if (index < 0 || solved) return;
      if (!success) {
        assisted = true;
        return;
      }
      if (!assisted) clean++;
      solved = true;
    },
  };
}
