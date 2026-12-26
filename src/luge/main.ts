import { Prediction, pickSeconds } from "./prediction";
import { RoadSound } from "./sound";
import {
  routes,
  gap,
  splitAt,
  type Fork,
  advance,
  finishers,
  seeded,
  tick,
  FinishTape,
} from "./race";
import {
  scene,
  camera,
  renderer,
  cart,
  colors,
  center,
  point,
  pose,
  build,
  lightAt,
} from "./world";
let forks: Fork[] = [];
const ui = (id: string) => document.getElementById(id)!;
const prediction = new Prediction();
const pickPanel = ui("pick");
const countdown = pickPanel.querySelector("time")!;
const picks = colors.map((color, i) => {
  const button = document.createElement("button");
  button.style.setProperty("--c", color);
  button.onclick = () => {
    if (!prediction.open(time)) return;
    prediction.choose(i, time);
    if (!manual) focusId = i;
    notice("★ 支持 " + nameOf(i));
  };
  pickPanel.querySelector("nav")!.append(button);
  return button;
});
const names = [...document.querySelectorAll("input")];
const cars = colors.map((color, i) => {
  const button = document.createElement("button");
  button.style.setProperty("--c", color);
  ui("rank").append(button);
  button.onclick = () => {
    focusId = i;
    manual = false;
  };
  const tag = document.createElement("span");
  tag.className = "tag";
  tag.style.setProperty("--c", color);
  ui("labels").append(tag);
  return {
    tag,
    finishTime: 0,
    steering: 0,
    model: cart(color, i + 1),
    i,
    button,
    x: 0,
    s: 0,
    v: 0,
    target: 0,
    next: 0,
    place: 0,
  };
});
const nameOf = (i: number) => names[i].value.trim() || "車手 " + (i + 1);
let focusId = 0,
  manual = false,
  paused = false,
  cam = 0,
  rate = 1,
  round = 0,
  time = 0,
  wait = 0,
  done = 0,
  pads: number[] = [],
  cones: number[] = [],
  flash = 0;
const result = document.querySelector("article")!,
  keys = new Set<string>();

let seed = 0,
  random = seeded(0),
  tape = new FinishTape(),
  replay = -1,
  bank = 0;
function start(course?: number, classic = false, rematch = false) {
  prediction.reset(rematch);
  round++;
  seed =
    course ?? Math.floor(Math.random() * 100000000) * 3 + ((round - 1) % 3);
  forks = classic ? [] : routes(seed);
  random = seeded(seed ^ 0x58a215);
  tape = new FinishTape();
  replay = -1;
  bank = 0;
  ui("share").textContent = "複製賽道連結";
  ({ pads, cones } = build(seed % 3, seeded(seed), forks));
  time = done = wait = flash = 0;
  result.hidden = true;
  ui("event").textContent = "";
  ui("round").textContent =
    "R" + round + " · " + ["晴海", "夕照", "雪林"][seed % 3];
  cars.forEach((c, i) =>
    Object.assign(c, {
      x: (i - 1) * 2.8,
      target: (i - 1) * 2.8,
      s: 0,
      finishTime: 0,
      steering: 0,
      v: 12 + random(),
      next: 1,
      place: 0,
    }),
  );
}
ui("reset").onclick = () => start();
ui("share").onclick = async () => {
  const url = new URL(location.href);
  url.search = "";
  if (forks.length) url.searchParams.set("v", "2");
  url.searchParams.set("course", String(seed));
  try {
    await navigator.clipboard.writeText(url.href);
    ui("share").textContent = "已複製賽道";
  } catch {
    window.prompt("複製這條賽道", url.href);
  }
};
ui("pause").onclick = () => {
  paused = !paused;
  ui("pause").textContent = paused ? "繼續" : "暫停";
};
ui("manual").onclick = () => (manual = !manual);
ui("cam").onclick = () => {
  cam = (cam + 1) % 3;
  ui("cam").textContent = ["追車視角", "轉播視角", "第一人稱"][cam];
};
ui("rate").onclick = () => {
  rate = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
  ui("rate").textContent = rate + "×";
};
onkeydown = (e) => {
  if (e.target instanceof HTMLInputElement) return;
  keys.add(e.key);
  if (e.key === "h")
    document.querySelector("main")!.hidden =
      !document.querySelector("main")!.hidden;
};
onkeyup = (e) => keys.delete(e.key);
onblur = () => keys.clear();
document.querySelectorAll<HTMLButtonElement>("[data-key]").forEach((b) => {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys.add(b.dataset.key!);
  };
  b.onlostpointercapture = () => keys.delete(b.dataset.key!);
});
let sound: AudioContext | undefined, roadSound: RoadSound | undefined;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) roadSound?.silence();
});
ui("sound").onclick = async () => {
  const button = ui("sound") as HTMLButtonElement;
  button.disabled = true;
  try {
    if (!sound) {
      sound = new AudioContext();
      roadSound = new RoadSound(sound);
      await sound.resume();
    } else if (sound.state === "running") await sound.suspend();
    else await sound.resume();
    button.textContent = sound.state === "running" ? "關音效" : "開音效";
  } catch {
    button.textContent = "重試音效";
  } finally {
    button.disabled = false;
  }
};
function notice(text: string) {
  ui("event").textContent = text;
  flash = time + 1;
}
function step(dt: number) {
  time += dt;
  if (time > flash) ui("event").textContent = "";
  const oldLeader = order()[0];
  const lead = Math.max(...cars.map((c) => c.s));
  const effect = advance(
    cars,
    time,
    lead,
    random,
    center,
    pads,
    cones,
    {
      driver: manual ? focusId : -1,
      steer: +keys.has("ArrowRight") - +keys.has("ArrowLeft"),
      brake: keys.has("ArrowDown"),
      watch: focusId,
    },
    forks,
  );
  if (effect && sound?.state === "running") roadSound?.effect(effect);
  if (effect)
    notice(
      effect === 8
        ? "⚡ 精準加速！"
        : effect === 2
          ? "穩定加速"
          : effect === -3
            ? "偏離加速帶"
            : effect > 0
              ? "⚡ 加速！"
              : "碰到路錐！",
    );
  const focus = cars[focusId];
  const entered = splitAt(focus.s, forks);
  if (entered && focus.s - focus.v * dt < entered.start) {
    notice(
      focus.x * entered.fast > 0
        ? "高速線 · 對準橘色條紋"
        : "穩定線 · 綠色區域加速",
    );
  }
  const upcoming = forks.find(
    (f) => f.start - focus.s > 0 && f.start - focus.s < 55,
  );
  if (upcoming) {
    ui("event").textContent =
      (upcoming.fast < 0 ? "← 高速　穩定 →" : "← 穩定　高速 →") +
      "  " +
      Math.ceil(upcoming.start - focus.s) +
      " m";
    flash = time + 0.08;
  }
  if (lead > 40 && order()[0] !== oldLeader && time > flash)
    notice(nameOf(order()[0].i) + " 搶下領先！");
  for (const c of finishers(cars)) {
    c.finishTime = time - (c.s - 900) / c.v;
    c.place = ++done;
    if (done === 3) {
      wait = 7;
      ui("event").textContent = "";
      const title = document.createElement("strong");
      title.textContent = "抽中 " + nameOf(c.i);
      result.replaceChildren(title);
      const ranked = order();
      const score = prediction.finish(ranked[0].i);
      if (score) {
        const summary = document.createElement("p");
        summary.textContent = score.correct
          ? "猜中冠軍！　連中 " + score.streak + " 局"
          : "預測 " +
            nameOf(prediction.pick!) +
            "　冠軍是 " +
            nameOf(ranked[0].i);
        result.append(summary);
      }
      for (const r of ranked) {
        const row = document.createElement("div"),
          stamp = document.createElement("span");
        row.style.setProperty("--c", colors[r.i]);
        stamp.textContent =
          (r.place === 1
            ? r.finishTime.toFixed(3)
            : "+" + (r.finishTime - ranked[0].finishTime).toFixed(3)) + " 秒";
        row.append(r.place + "　" + nameOf(r.i), stamp);
        result.append(row);
      }
      const watch = document.createElement("button"),
        retry = document.createElement("button"),
        next = document.createElement("button");
      watch.textContent = "衝線重播";
      watch.onclick = () => {
        replay = 0;
        result.hidden = true;
        ui("event").textContent = "◉ 衝線重播　0.5×";
      };
      retry.textContent = "再戰同場";
      retry.onclick = () => start(seed, !forks.length, true);
      next.textContent = "下一局";
      next.className = "active";
      next.onclick = () => start();
      result.append(watch, retry, next, document.createElement("small"));
      result.hidden = false;
    }
  }
  if (lead > 550) tape.record(cars);
}
function order() {
  return [...cars].sort((a, b) => (a.place || 4) - (b.place || 4) || b.s - a.s);
}
let last = performance.now();
function frame(now: number) {
  const elapsed = Math.min(0.15, (now - last) / 1000);
  last = now;
  if (!paused) {
    if (replay >= 0) {
      replay += elapsed * 0.5;
      if (replay >= 2.5) {
        replay = -1;
        wait = 7;
        result.hidden = false;
        ui("event").textContent = "";
      }
    } else if (wait > 0) {
      wait -= elapsed;
      if (wait <= 0) start();
    } else {
      bank +=
        elapsed * rate * (Math.min(...cars.map((c) => c.s)) > 880 ? 0.55 : 1);
      while (bank >= tick && !wait) {
        bank -= tick;
        step(tick);
      }
    }
  }
  if (wait)
    result.querySelector("small")!.textContent =
      Math.ceil(wait) + " 秒後自動出發";
  const states = replay >= 0 ? tape.sample(replay) : cars;
  const view = replay >= 0 ? 1 : cam;
  const focus = states[focusId];
  const ranked = cars
    .slice()
    .sort(
      (a, b) =>
        (states[a.i].place || 4) - (states[b.i].place || 4) ||
        states[b.i].s - states[a.i].s,
    );
  ranked.forEach((c, i) => {
    const state = states[c.i];
    pose(c.model, state.s, state.x);
    const curvature =
      point(state.s + 1, state.x).x +
      point(state.s - 1, state.x).x -
      2 * point(state.s, state.x).x;
    c.model.animate(
      state.s,
      state.v,
      curvature,
      state.steering,
      view === 2 && c.i === focusId,
    );
    c.button.style.order = String(i);
    c.button.classList.toggle("active", c.i === focusId);
    const branch = splitAt(state.s, forks);
    const label = branch
      ? branch.fast * state.x > 0
        ? "　⚡高速"
        : "　◆穩定"
      : state.place
        ? " ✓"
        : "";
    c.button.textContent =
      i +
      1 +
      "　" +
      (prediction.pick === c.i ? "★ " : "") +
      nameOf(c.i) +
      label;
  });

  const s = view === 1 ? Math.min(...states.map((c) => c.s)) : focus.s;
  const x = view === 1 ? 0 : focus.x;
  lightAt(s);
  camera.position.copy(point(s - [5.25, 10, 0.18][view], x));
  if (view === 1) {
    const spread = gap(s + 5, forks) / 6.5;
    camera.position.y += spread * (camera.aspect < 1 ? 10 : 3.5);
    camera.position.z += spread * (camera.aspect < 1 ? 10 : 0);
  }
  camera.position.y += [2.42, 4.35, 1.34][view];
  const aim = point(s + [6, 4, 13][view], x * 0.68);
  aim.y += 1.1;
  camera.lookAt(aim);
  camera.fov = 58 + focus.v * 0.64 + (innerWidth < innerHeight ? 15 : 0);
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  if (view === 1) {
    // Keep the outside riders inside the portrait frame when the route widens.
    const margin = Math.max(0.58, 1 - 88 / innerWidth);
    const extent = Math.max(
      margin,
      ...cars.map((c) => Math.abs(c.model.position.clone().project(camera).x)),
    );
    camera.zoom = Math.max(0.57, margin / extent);
    camera.updateProjectionMatrix();
  }
  const taken: { x: number; y: number }[] = [];
  for (const c of ranked.slice().reverse()) {
    const p = c.model.position.clone();
    p.y += 2.02;
    p.project(camera);
    const left = ((p.x + 1) * innerWidth) / 2;
    let top = ((1 - p.y) * innerHeight) / 2;
    while (
      taken.some((t) => Math.abs(left - t.x) < 100 && Math.abs(top - t.y) < 28)
    )
      top -= 28;
    c.tag.hidden =
      (view === 2 && c.i === focusId) ||
      !result.hidden ||
      Math.abs(p.z) > 1 ||
      top < 80 ||
      left < 30 ||
      left > innerWidth - 30 ||
      states[c.i].s - s > 55;
    if (c.tag.hidden) continue;
    taken.push({ x: left, y: top });
    c.tag.style.left = left + "px";
    c.tag.style.top = top + "px";
    c.tag.textContent = (prediction.pick === c.i ? "★ " : "") + nameOf(c.i);
  }

  pickPanel.hidden = !prediction.open(time) || !!wait;
  if (!pickPanel.hidden) {
    pickPanel.classList.toggle("driving", manual);
    countdown.textContent = Math.ceil(pickSeconds - time) + " 秒";
    picks.forEach((b, i) => {
      const name = nameOf(i);
      if (b.textContent !== name) b.textContent = name;
    });
  }
  if (sound?.state === "running") {
    const curve =
      point(focus.s + 1, focus.x).x +
      point(focus.s - 1, focus.x).x -
      2 * point(focus.s, focus.x).x;
    roadSound?.update(
      states,
      focusId,
      gap(focus.s, forks),
      curve,
      manual && keys.has("ArrowDown") && replay < 0,
      paused || !result.hidden || document.hidden,
    );
  }
  document.querySelector("b")!.textContent = String(Math.round(focus.v * 3.6));
  document.querySelector("progress")!.value = Math.max(
    ...states.map((c) => c.s),
  );
  document.querySelector("footer nav")!.toggleAttribute("inert", replay >= 0);
  ui("drive").hidden = !manual || !!wait;
  ui("manual").textContent = manual ? "交回自駕" : "接手駕駛";
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
if (location.search.includes("clean=1"))
  document.querySelector("main")!.hidden = true;
const course = new URLSearchParams(location.search).get("course");
const valid = course !== null && /^\d{1,9}$/.test(course);
start(
  valid ? Number(course) : undefined,
  valid && new URLSearchParams(location.search).get("v") !== "2",
);
requestAnimationFrame(frame);
