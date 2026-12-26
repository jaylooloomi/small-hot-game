import "./style.css";
import { host } from "./cat";
import { codes, narrow, score } from "./rules";
const el = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const act = host(el("#stage"));
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)];
let auto = true,
  round = 0,
  tries = 0,
  secret = "",
  input = "",
  finished = false,
  pool = codes,
  timer = 0;
function say(action: string, ...lines: string[]) {
  act(action);
  el("output").textContent = pick(lines);
}
function later(fn: () => void, ms: number) {
  clearTimeout(timer);
  timer = window.setTimeout(fn, ms);
}
function render() {
  el("#code").innerHTML = Array.from(
    input.padEnd(4, "·"),
    (x) => "<div>" + x + "</div>",
  ).join("");
  el("#count").textContent = tries + " 次猜測";
}
function start() {
  clearTimeout(timer);
  secret = pick(codes);
  pool = codes;
  tries = 0;
  input = "";
  finished = false;
  el("#round").textContent = "ROUND " + String(++round).padStart(2, "0");
  el("aside").textContent = auto ? "● 自動演出" : "● 玩家挑戰";
  el("#mode").textContent = auto ? "自己玩" : "自動演出";
  el("#log").textContent = "還沒有線索，先猜一組吧！";
  render();
  say(
    "wink",
    ...(auto
      ? ["直覺告訴我…", "這次三回合搞定！", "讓我試試手氣～"]
      : ["換你來猜，我幫你記！"]),
  );
  if (auto) later(plan, 1300);
}
function plan() {
  const guess = pick(pool);
  const error = Math.random() < 0.28 ? Math.floor(Math.random() * 4) : -1;
  let corrected = false;
  function type() {
    if (input.length === error && !corrected) {
      corrected = true;
      press(pick([..."0123456789"].filter((x) => !guess.includes(x))));
      later(() => {
        say("oops", "啊！按歪了！", "等等，手滑啦！", "這隻爪子不聽話…");
        later(() => {
          press("⌫");
          say("wink", "當作沒看到喔～", "重來重來！");
          later(type, 780);
        }, 900);
      }, 360);
    } else if (input.length === 4) press("送出");
    else {
      press(guess[input.length]);
      later(type, 300 + Math.random() * 370);
    }
  }
  say(
    "think",
    ...(pool.length === 1
      ? ["只剩一種可能！"]
      : ["把位置換一下…", "嗯…會是這組嗎？", "先試試這幾個！", "讓我算一下…"]),
  );
  later(type, 550 + Math.random() * 950);
}
function press(x: string) {
  if (finished) return;
  const key = buttons.find((b) => b.textContent === x);
  key?.classList.add("hit");
  setTimeout(() => key?.classList.remove("hit"), 180);
  if (x === "⌫") {
    input = input.slice(0, -1);
    act("tap");
  } else if (x === "送出") {
    if (input.length !== 4) return say("oops", "需要四個數字喔！");
    const { a, b } = score(secret, input);
    if (!tries++) el("#log").textContent = "";
    el("#log").insertAdjacentHTML(
      "afterbegin",
      "<p><small>#" +
        tries +
        "</small><b>" +
        input +
        "</b><span>" +
        a +
        "A</span><em>" +
        b +
        "B</em></p>",
    );
    el("#log").scrollTop = 0;
    pool = narrow(pool, input, a, b);
    if (a === 4) {
      finished = true;
      say("win", "猜中了！第 " + tries + " 次破案！", "4A！今天也很聰明！");
      for (let i = 0; i < 55; i++) {
        const dot = document.createElement("div");
        dot.style.cssText =
          "position:absolute;top:-20px;width:10px;height:16px;left:" +
          Math.random() * 100 +
          "%;background:" +
          pick(["#ff7898", "#8774ff", "#ffd345", "#fff"]);
        el("section").append(dot);
        dot.animate(
          [
            { transform: "translateY(0)" },
            { transform: "translateY(650px) rotate(720deg)" },
          ],
          { duration: 1800 + Math.random() * 1700, delay: Math.random() * 500 },
        ).onfinish = () => dot.remove();
      }
      if (auto) later(start, 4200);
    } else {
      if (!a && !b) say("oops", "全錯？！", "一個都沒有喵…");
      else if (a >= 2) say("wink", "快了快了！", "這局有希望！");
      else if (a + b === 4) say("oops", "全都在！順序錯了！");
      else say("think", "還有 " + pool.length + " 種可能…", b + " 個要換位置…");
      input = "";
      if (auto) later(plan, 1700 + Math.random() * 1000);
    }
  } else {
    if (input.includes(x)) return say("oops", "數字不能重複喔！");
    if (input.length === 4) return say("think", "按送出看看吧！");
    input += x;
    act("tap");
    if (!auto)
      el("output").textContent =
        input.length === 4
          ? "準備揭曉！"
          : "還差 " + (4 - input.length) + " 個…";
  }
  render();
}
const buttons = [..."1234567890", "⌫", "送出"].map((x) => {
  const b = document.createElement("button");
  b.textContent = x;
  b.onclick = () => {
    if (!auto) press(x);
  };
  el("#keys").append(b);
  return b;
});
el("#mode").onclick = () => {
  auto = !auto;
  start();
};
el("#next").onclick = start;
const toggle = () => document.body.classList.toggle("clean");
el("#hide").onclick = toggle;
if (new URLSearchParams(location.search).get("clean") === "1") toggle();
window.onkeydown = (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.toLowerCase() === "h") toggle();
  if (!auto && /^(\d|Enter|Backspace)$/.test(e.key)) {
    e.preventDefault();
    press(e.key === "Enter" ? "送出" : e.key === "Backspace" ? "⌫" : e.key);
  }
};
start();
