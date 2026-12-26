import { orderFor } from "./order.js";

export const recipeId = ({ flavor, round, rolled }) =>
  rolled ? 12 + flavor : flavor * 2 + Number(round);
export const stampKey = "dumpling.stamps.v1";

export function readStamps(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed))
      return new Set(
        parsed.filter((n) => Number.isInteger(n) && n >= 0 && n < 18),
      );
  } catch {}
  return new Set();
}

export function summarize(order, attempts, earned) {
  const stamps = new Set(earned);
  const rows = order.map((item, index) => {
    const steps = attempts.slice(index * 3, index * 3 + 3);
    const score = steps.reduce((sum, step) => sum + step.points, 0);
    const id = recipeId(item);
    const fresh = score === 300 && !stamps.has(id);
    if (fresh) stamps.add(id);
    return { id, steps, score, fresh };
  });
  return {
    rows,
    stamps,
    added: stamps.size - earned.size,
    weakest: rows.findIndex(
      (r) => r.score === Math.min(...rows.map((row) => row.score)),
    ),
  };
}

// Keep the six-digit order sufficient to reconstruct a practice round.
export function practiceCode(id, random = Math.random) {
  const first = Math.floor(random() * 900000);
  for (let n = 0; n < 900000; n++) {
    const code =
      (id >= 12 ? "R" : "") + String(100000 + ((first + n * 7919) % 900000));
    if (recipeId(orderFor(code)[0]) === id) return code;
  }
  throw new Error("No matching order");
}

export function advice(steps) {
  const lowest = Math.min(...steps.map((s) => s.points));
  if (lowest === 100) return "三步全中，拿到這款金印！";
  const index = steps.findIndex((s) => s.points === lowest);
  const { delta, gesture, rolled } = steps[index];
  if (gesture && index === 1)
    return delta < 0 ? "捏褶再滑遠一點" : "捏褶少滑一點";
  if (rolled && gesture && index === 2)
    return delta < 0 ? "再多搓半圈" : "搓圓時早點放開";
  if (gesture && index === 2)
    return delta < 0 ? "封口再多按一會" : "封口早一點放開";
  return (
    ["放餡", "捏褶", rolled ? "搓圓" : "封口"][index] +
    (delta < 0 ? "偏左，靠近金色中心再按" : "偏右，瞄準金色中心")
  );
}
