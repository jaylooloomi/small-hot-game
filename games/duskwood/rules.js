export const cells = Array.from({ length: 63 }, (_, i) => i);
export const distance = (a, b) =>
  Math.abs((a % 9) - (b % 9)) + Math.abs(Math.floor(a / 9) - Math.floor(b / 9));
export function routes(p, blocked) {
  const paths = new Map([[p, []]]);
  for (const [i, path] of paths)
    for (const n of [i - 1, i + 1, i - 9, i + 9])
      if (
        n >= 0 &&
        n < 63 &&
        distance(n, i) === 1 &&
        !blocked.has(n) &&
        !paths.has(n)
      )
        paths.set(n, [...path, n]);
  return paths;
}
export function connected(blocked) {
  return (
    routes(
      cells.find((i) => !blocked.has(i)),
      blocked,
    ).size ===
    63 - blocked.size
  );
}
export function random(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function create(seed, solo) {
  const rng = random(seed);
  const units = [36, 18, 26, 44].map((p, i) => ({
    p,
    team: i >> 1,
    mage: i % 2,
    hp: i % 2 ? 7 : 10,
  }));
  const terrain = new Map();
  const free = cells.filter((i) => ![36, 18, 26, 44, 8, 31].includes(i));
  const take = () => free.splice(Math.floor(rng() * free.length), 1)[0];
  const walls = new Set();
  for (let k = 0; k < 10 + rng() * 5; k++) {
    const i = take();
    walls.add(i);
    if (connected(walls)) terrain.set(i, rng() < 0.53 ? 1 : 2);
    else walls.delete(i);
  }
  for (const type of [3, 3, 4, 4, ...(solo ? [7, 7, 7] : [])])
    terrain.set(take(), type);
  if (solo) terrain.set(8, 8);
  const first = solo ? 0 : Math.floor(random(seed ^ 0x134a5167)() * 2);
  for (const u of units) u.shield = !solo && u.team !== first;
  return {
    units,
    terrain,
    walls,
    rng,
    solo,
    first,
    side: first,
    round: 1,
    ap: 3,
    count: 0,
    win: '',
    danger: [take(), take()],
  };
}
export function moves(s, u) {
  return routes(u.p, new Set([...s.walls, ...s.units.map((v) => v.p)]));
}
export function targets(s, u) {
  return s.units.filter(
    (v) => u.team !== v.team && distance(u.p, v.p) <= (u.mage ? 3 : 1),
  );
}
export function choose(s) {
  let best = -Infinity,
    action;
  for (const u of s.units.filter((v) => v.team === s.side)) {
    for (const v of targets(s, u)) {
      const score = 100 - v.hp + s.rng() * 3;
      if (score > best) {
        best = score;
        action = { u, v };
      }
    }
    if (best > 50) continue;
    for (const [i, path] of moves(s, u)) {
      if (!path.length) continue;
      const d = Math.min(
        ...s.units
          .filter((v) => v.team !== u.team)
          .map((v) => distance(i, v.p)),
      );
      const score =
        -Math.max(0, d - (u.mage ? 3 : 1)) * 5 -
        path.length +
        (s.terrain.get(i) === 3 && u.hp < 6 ? 3 : 0) -
        (s.danger.includes(path[0]) ? 1 : 0) +
        s.rng() * 1.2;
      if (score > best) {
        best = score;
        action = { u, p: path[0] };
      }
    }
  }
  return action;
}
export function resolve(s) {
  s.units = s.units.filter((u) => u.hp > 0);
  if (!s.units.length) s.win = '平局';
  else if (!s.units.some((u) => !u.team))
    s.win = s.solo ? '探索失敗' : '赤焰勝利';
  else if (!s.solo && !s.units.some((u) => u.team)) s.win = '霜月勝利';
  else if (s.solo && s.count === 3 && s.units.some((u) => !u.team && u.p === 8))
    s.win = '探索成功';
}
export function next(s) {
  do {
    s.side = 1 - s.side;
    s.ap = 3;
    if (s.side === s.first) {
      for (const u of s.units) if (s.danger.includes(u.p)) u.hp -= 2;
      resolve(s);
      s.round++;
      const free = cells.filter((i) => !s.terrain.has(i));
      s.danger = Array.from(
        { length: Math.min(4, free.length) },
        () => free.splice(Math.floor(s.rng() * free.length), 1)[0],
      );
      if (s.round % 3 === 0 && free.length)
        s.terrain.set(free[Math.floor(s.rng() * free.length)], 3);
    }
  } while (!s.win && s.side && !s.units.some((u) => u.team));
}
export function apply(s, { u, v, p }) {
  if (v) {
    v.hp -= (u.mage ? 2 : 3) - (v.shield ? 2 : 0);
    v.shield = false;
  } else {
    u.p = p;
    const item = s.terrain.get(p);
    if (item === 3 || item === 4) {
      u.hp = Math.min(u.mage ? 7 : 10, u.hp + (item === 3 ? 4 : 2));
      s.terrain.delete(p);
    } else if (item === 7 && !u.team) {
      s.count++;
      s.terrain.delete(p);
    }
  }
  s.ap--;
  resolve(s);
  if (!s.win && !s.ap) next(s);
}
