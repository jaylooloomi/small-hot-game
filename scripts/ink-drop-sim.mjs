import { Board, makeSequence } from '../games/ink-drop/board.js';
let seed = 37;
Math.random = () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
let attacks = 0,
  counters = 0,
  turns = 0,
  ko = 0,
  wins = [0, 0, 0],
  time = 0,
  short = 0;
for (let r = 0; r < 100; r++) {
  let seq = makeSequence(),
    a = [new Board(true, seq), new Board(true, seq)],
    leader = 0,
    t = 0;
  for (; t < 60000 && !a.some((b) => b.dead); t += 20) {
    for (let i = 0; i < 2; i++) {
      let b = a[i];
      if (!b.advance(20, b.speed)) continue;
      b.lock(a[1 - i]);
      if (b.sent) attacks++;
      if (b.blocked) counters++;
      let d = a[0].score - a[1].score;
      if (Math.abs(d) >= 100) {
        if (leader * d < 0) turns++;
        leader = Math.sign(d);
      }
      if (b.dead) break;
    }
  }
  time += t;
  if (t < 60000) ko++;
  if (t < 20000) short++;
  let d = a[0].dead ? -1 : a[1].dead ? 1 : a[0].score - a[1].score;
  wins[Math.sign(d) + 1]++;
}
console.log({
  attacks,
  counters,
  turns,
  ko,
  wins,
  short,
  meanSeconds: time / 100000,
});
