export const districts = [-21, -7, 7, 21];
export const names = [
  "空地",
  "燈籠架",
  "花車",
  "茶攤",
  "長椅",
  "風鈴門",
  "盆松",
];
export const slots = districts.flatMap((center, district) =>
  [-1, 1].flatMap((side) =>
    [-2.45, 0, 2.45].map((offset) => ({
      district,
      x: center + offset,
      z: side * 6.45,
      side,
    })),
  ),
);
export const blank = "0".repeat(slots.length);
export function validPlan(plan) {
  return (
    typeof plan === "string" &&
    plan.length === slots.length &&
    /^[0-6]+$/.test(plan)
  );
}
export function change(plan, index, kind) {
  if (
    !validPlan(plan) ||
    !Number.isInteger(index) ||
    !slots[index] ||
    !Number.isInteger(kind) ||
    !names[kind]
  )
    return plan;
  return plan.slice(0, index) + kind + plan.slice(index + 1);
}
export function workshopState(storage, shared) {
  const key = "glyph-harbor.quay.v1";
  let home = blank;
  let persisted = true;
  try {
    const raw = storage.getItem(key);
    if (validPlan(raw)) home = raw;
  } catch {
    persisted = false;
  }
  let visiting = validPlan(shared);
  let plan = visiting ? shared : home;
  const history = [];

  function save(next) {
    plan = next;
    if (visiting) return;
    try {
      storage.setItem(key, plan);
      persisted = true;
    } catch {
      persisted = false;
    }
  }
  return {
    get plan() {
      return plan;
    },
    get visiting() {
      return visiting;
    },
    get persisted() {
      return persisted;
    },
    get canUndo() {
      return history.length > 0;
    },
    place(index, kind) {
      const next = change(plan, index, kind);
      if (next === plan) return false;
      history.push(plan);
      if (history.length > 64) history.shift();
      save(next);
      return true;
    },
    undo() {
      if (history.length) save(history.pop());
    },
    leave() {
      if (visiting) {
        history.length = 0;
        plan = home;
        visiting = false;
      }
    },
  };
}
