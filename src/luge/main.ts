import { crossing, finishers } from "./race";
import {
  scene,
  camera,
  renderer,
  cart,
  colors,
  point,
  pose,
  build,
  lightAt,
} from "./world";
const ui = (id: string) => document.getElementById(id)!;
const names = [...document.querySelectorAll("input")];
const cars = colors.map((color, i) => {
  const button = document.createElement("button");
  button.style.setProperty("--c", color);
  ui("rank").append(button);
  button.onclick = () => {
    focusId = i;
    manual = false;
  };
  return {
    model: cart(color),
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
function start() {
  ({ pads, cones } = build(round++));
  time = done = wait = flash = 0;
  result.hidden = true;
  ui("event").textContent = "";
  ui("round").textContent =
    "R" + round + " · " + ["晴海", "夕照", "雪林"][(round - 1) % 3];
  cars.forEach((c, i) =>
    Object.assign(c, {
      x: (i - 1) * 2.8,
      target: (i - 1) * 2.8,
      s: 0,
      v: 12 + Math.random(),
      next: 1,
      place: 0,
    }),
  );
}
ui("reset").onclick = start;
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
let sound: AudioContext | undefined, filter: BiquadFilterNode | undefined;
ui("sound").onclick = async () => {
  if (!sound) {
    sound = new AudioContext();
    filter = sound.createBiquadFilter();
    const source = sound.createBufferSource(),
      buf = sound.createBuffer(1, sound.sampleRate, sound.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 0.6 - 0.3;
    source.buffer = buf;
    source.loop = true;
    source.connect(filter).connect(sound.destination);
    source.start();
  } else if (sound.state === "running") await sound.suspend();
  else await sound.resume();
  ui("sound").textContent = sound.state === "running" ? "關音效" : "開音效";
};
function notice(text: string) {
  ui("event").textContent = text;
  flash = time + 1;
}
function step(dt: number) {
  if (wait) {
    wait -= dt;
    if (wait <= 0) start();
    return;
  }
  time += dt;
  if (time > flash) ui("event").textContent = "";
  const oldLeader = order()[0];
  const lead = Math.max(...cars.map((c) => c.s));
  for (const c of cars) {
    if (c.place) {
      c.s += c.v * dt;
      c.v *= Math.exp(-dt);
      continue;
    }
    const driver = manual && c.i === focusId;
    if (time > c.next) {
      c.next = time + 1 + Math.random() * 2;
      c.target = Math.random() * 7.6 - 3.8;
    }
    const prev = c.s;
    const steer = +keys.has("ArrowRight") - +keys.has("ArrowLeft");
    c.x +=
      dt *
      (driver ? steer * 6 : Math.max(-4, Math.min(4, (c.target - c.x) * 2)));
    const bend = point(c.s + 1).x + point(c.s - 1).x - 2 * point(c.s).x;
    c.x -= dt * bend * c.v * c.v * 0.14;
    c.v +=
      dt *
      (4.6 -
        2 * Math.cos(c.s / 29) -
        0.009 * c.v * c.v +
        Math.min(2, (lead - c.s) * 0.15) -
        (driver && keys.has("ArrowDown") ? 11 : 0));
    if (Math.abs(c.x) > 4.08) {
      c.x = Math.sign(c.x) * 4.05;
      c.v -= dt * 14;
    }
    c.v = Math.max(7, Math.min(34, c.v));
    c.s += dt * c.v;
    const change = crossing(prev, c.s, c.x, pads, cones);
    if (change) {
      c.v = Math.max(7, c.v + change);
      if (c.i === focusId) notice(change > 0 ? "⚡ 加速！" : "碰到路錐！");
    }
  }
  for (const a of cars)
    for (const b of cars) {
      if (a.i >= b.i || a.place || b.place || Math.abs(a.s - b.s) > 2.1)
        continue;
      const overlap = 1.46 - Math.abs(a.x - b.x);
      if (overlap > 0) {
        const k = a.x > b.x ? 1 : -1;
        a.x += (k * overlap) / 2;
        b.x -= (k * overlap) / 2;
        a.target = a.x + k;
        b.target = b.x - k;
        a.x = Math.max(-4.08, Math.min(4.08, a.x));
        b.x = Math.max(-4.08, Math.min(4.08, b.x));
        const [front, back] = a.s > b.s ? [a, b] : [b, a];
        if (back.v > front.v) {
          const impulse = (back.v - front.v) * 0.8;
          front.v += impulse;
          back.v -= impulse;
        }
      }
    }
  if (lead > 40 && order()[0] !== oldLeader && time > flash)
    notice(nameOf(order()[0].i) + " 搶下領先！");
  for (const c of finishers(cars)) {
    c.place = ++done;
    if (done === 3) {
      wait = 5 * rate;
      result.hidden = false;
      result.replaceChildren();
      const title = document.createElement("strong");
      title.textContent = "抽中 " + nameOf(c.i);
      result.append(
        title,
        document.createElement("br"),
        order()
          .map((r) => r.place + ". " + nameOf(r.i))
          .join("　"),
        document.createElement("br"),
        "即將自動開始下一局",
      );
    }
  }
}
function order() {
  return [...cars].sort((a, b) => (a.place || 4) - (b.place || 4) || b.s - a.s);
}
let last = performance.now();
function frame(now: number) {
  let dt = Math.min(0.15, (now - last) / 1000) * rate;
  last = now;
  const tail = Math.min(...cars.map((c) => c.s));
  if (tail > 880 && done < 3) dt *= 0.55;
  if (!paused)
    while (dt > 0) {
      step(Math.min(dt, 0.016));
      dt -= 0.016;
    }
  const focus = cars[focusId];
  order().forEach((c, i) => {
    pose(c.model, c.s, c.x);
    c.model.visible = cam !== 2 || c !== focus;
    c.button.style.order = String(i);
    c.button.classList.toggle("active", c === focus);
    c.button.textContent = i + 1 + "　" + nameOf(c.i) + (c.place ? " ✓" : "");
  });
  const s = cam === 1 ? Math.min(...cars.map((c) => c.s)) : focus.s,
    x = cam === 1 ? 0 : focus.x;
  lightAt(s);
  camera.position.copy(
    point(s - [6, 10, -0.6][cam], x * (cam === 1 ? 0.3 : 1)),
  );
  camera.position.y += [2.8, 4.35, 1.42][cam];
  const aim = point(s + [6, 4, 13][cam], x * 0.68);
  aim.y += 1.1;
  camera.lookAt(aim);
  camera.fov = 58 + focus.v * 0.64 + (innerWidth < innerHeight ? 15 : 0);
  camera.updateProjectionMatrix();
  if (filter) filter.frequency.value = paused ? 0 : focus.v * 24;
  document.querySelector("b")!.textContent = String(Math.round(focus.v * 3.6));
  document.querySelector("progress")!.value = Math.max(...cars.map((c) => c.s));
  ui("drive").hidden = !manual;
  ui("manual").textContent = manual ? "交回自駕" : "接手駕駛";
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
if (location.search.includes("clean=1"))
  document.querySelector("main")!.hidden = true;
start();
requestAnimationFrame(frame);
