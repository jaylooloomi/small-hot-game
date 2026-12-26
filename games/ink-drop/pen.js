const phrases = [
  '加油',
  '全力衝',
  '全力出手',
  '上吧',
  '快上',
  '來吧',
  '太漂亮',
  '加油加油',
  '大力出手',
  '快來',
  '加分',
  '再來',
  '再一次',
  '我能行',
  '拚到底',
  '小心',
  '衝',
  '爆發',
  '好漂亮',
  '再加油',
  '快出手',
  '好好拚',
  '來一手',
  '全力拚',
  '漂亮',
];

// Draw without replacement. Event calls don't consume unrelated cheers.
export function createDeck(random = Math.random) {
  let bag = [],
    recent = [];
  return (cue) => {
    if (!bag.length) bag = phrases.slice();
    const fresh = bag.filter((p) => !recent.includes(p));
    const pool = fresh.length ? fresh : bag;
    const phrase =
      cue && cue !== recent.at(-1)
        ? cue
        : pool[Math.floor(random() * pool.length)];
    bag = bag.filter((p) => p !== phrase);
    recent = [...recent.slice(-4), phrase];
    return phrase;
  };
}

// Arc length keeps long segments moving at the same speed as short ones.
export function trace(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i],
      [a, b] = points[i - 1];
    lengths.push(lengths[i - 1] + Math.hypot(x - a, y - b));
  }
  const distance = lengths.at(-1);
  return {
    distance,
    point(t) {
      const d = distance * t;
      const j = lengths.findIndex((n) => n >= d);
      if (j < 1) return points[j === 0 ? 0 : points.length - 1];
      const f = (d - lengths[j - 1]) / (lengths[j] - lengths[j - 1]);
      return points[j - 1].map((v, k) => v + (points[j][k] - v) * f);
    },
  };
}
