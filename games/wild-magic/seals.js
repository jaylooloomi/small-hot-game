export const towers = ["鏡湖", "回音", "雙生", "時鐘", "藏星"];
const twin = [1, 0, 3, 2, 5, 4];
export function seal(kind, random) {
  const first = Math.floor(random() * 6);
  const clues = [first, (first + 1 + Math.floor(random() * 5)) % 6];
  const answers =
    kind === 0
      ? [...clues].reverse()
      : kind === 2
        ? clues.map((x) => twin[x])
        : clues;
  return { kind, clues, answers, step: 0, mistakes: 0, epoch: 0, retry: 0 };
}
export function phase(c, t) {
  const elapsed = Math.max(0, t - c.epoch);
  if (c.kind === 1) {
    const beat = elapsed % 7;
    return beat < 1.2 ? 0 : beat < 2.4 ? 1 : -1;
  }
  if (c.kind === 3) return elapsed % 3 >= 1.4 ? c.step : -1;
  return c.step;
}
export function attempt(c, id, t) {
  if (c.step === 2) return "open";
  const active = phase(c, t);
  if (c.kind === 1 && active !== -1) return "listen";
  if (c.kind === 3 && active === -1) {
    c.retry = t + 0.65;
    return "early";
  }
  c.retry = 0;
  if (id !== c.answers[c.step]) {
    c.step = 0;
    c.mistakes++;
    c.retry = t + 0.9;
    if (c.kind === 1) c.epoch = c.retry;
    return "miss";
  }
  c.step++;
  if (c.kind === 3) c.epoch = t;
  return c.step === 2 ? "solved" : "next";
}
export function describe(c, t, names) {
  const { kind, step, clues, answers } = c;
  const active = phase(c, t);
  if (step === 2) return "封印解除";
  if (t < c.retry && (kind !== 3 || active === -1))
    return kind === 3 ? "等金光再施法" : "再試一次 · 從第一道開始";
  if (kind === 1 && active >= 0)
    return "記住順序　" + (active + 1) + "　✦　" + names[clues[active]];
  if (kind === 3 && active === -1)
    return "等待金光　準備「" + names[answers[step]] + "」";
  if (c.mistakes >= 2) return "提示　這次施放「" + names[answers[step]] + "」";
  switch (kind) {
    case 0:
      return "倒著施放　" + clues.map((i) => names[i]).join(" → ");
    case 1:
      return "照剛才順序施放 · 第 " + (step + 1) + " 道";
    case 2:
      return "焰↔泉 日↔星 森↔夢　找「" + names[clues[step]] + "」的搭檔";
    case 3:
      return "✦ 現在施放「" + names[answers[step]] + "」";
    case 4:
      return (
        "缺少哪一個？　" + names.filter((_, i) => i !== answers[step]).join(" ")
      );
  }
}
