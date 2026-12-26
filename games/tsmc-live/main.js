import * as T from 'three';
import history from './history.json';
import { parseRows, mean, forecast, simulate } from './market.js';
const $ = (s) => document.querySelector('#' + s);
const ink = $('ink'),
  ctx = ink.getContext('2d'),
  plot = $('plot');
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 100);
camera.position.z = 50;
let renderer;
try {
  renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  plot.prepend(renderer.domElement);
} catch {
  /* Canvas fallback on GPU-disabled streams */
}
const geometry = new T.BoxGeometry();
const red = '#e74752',
  green = '#009983',
  blue = '#356bea',
  gold = '#d8820a';
const materials = new Map();
let data = parseRows(history),
  source = '內建歷史',
  series,
  end,
  bars,
  mode = 0,
  style,
  round = 0;
let width,
  height,
  X,
  Y,
  step,
  plan,
  index,
  elapsed,
  paused = false,
  speed = 1,
  voice = false;
let drawings = [],
  stroke,
  tool = 'line',
  guess,
  wins = 0,
  total = 0;
const names = [
  '階梯上攻',
  '空方回落',
  '區間震盪',
  '跳空衝刺',
  '急跌測試',
  '深 V 反轉',
];
function reset() {
  mode = $('mode').selectedIndex;
  style = Math.floor(Math.random() * names.length);
  series = mode === 2 ? simulate(data.at(-1).c, style) : data;
  end =
    mode === 0
      ? series.length
      : mode === 1
        ? 18 + Math.floor(Math.random() * (series.length - 21))
        : 24;
  guess = null;
  $('result').textContent = mode
    ? '選擇方向，講解結束後揭曉。'
    : '選擇方向，開始歷史猜盤。';
  prepare();
}
function prepare() {
  bars = series.slice(Math.max(0, end - (innerWidth < 640 ? 20 : 34)), end);
  const b = bars.at(-1),
    prev = bars.at(-2),
    diff = b.c - prev.c;
  const range = bars.slice(-11, -1);
  const high = Math.max(...range.map((x) => x.h)),
    low = Math.min(...range.map((x) => x.l));
  const ma = mean(bars.slice(-5)),
    p = forecast(series.slice(0, end));
  const n = bars.length - 1;
  const ratio = (b.v / prev.v).toFixed(2);
  const label =
    mode === 2 ? '模擬 · ' + names[style] : mode ? '歷史回放' : source;
  $('quote').innerHTML =
    b.c.toLocaleString() +
    ' <em style="color:' +
    (diff >= 0 ? red : green) +
    '">' +
    (diff > 0 ? '+' : '') +
    diff +
    '　' +
    ((100 * diff) / prev.c).toFixed(2) +
    '%</em>';
  $('info').textContent =
    label +
    '　' +
    b.date +
    '　開 ' +
    b.o +
    '　高 ' +
    b.h +
    '　低 ' +
    b.l +
    '　收 ' +
    b.c;
  const focus = (price, key) => [
    [n - 10 + range.findIndex((x) => x[key] === price), price],
    [n + 0.55, price],
  ];
  const choices = [
    [
      '壓力測試',
      '前十期高點在 ' +
        high +
        ' 元。' +
        (b.c > high
          ? '收盤已越過這條線，接著觀察回測能否守住。'
          : b.h > high
            ? '盤中越線，收盤卻沒站上，這就是突破失敗的例子。'
            : '收盤還沒越過這裡，先把它當成上方關卡。'),
      focus(high, 'h'),
    ],
    [
      '支撐觀察',
      '把前十期低點 ' +
        low +
        ' 元往右延伸。' +
        (b.c < low
          ? '收盤跌破了，反彈時要留意這裡是否轉為壓力。'
          : b.l <= low
            ? '本期測試這一帶，收盤守住了。'
            : '本期最低 ' + b.l + ' 元，仍在支撐之上。'),
      focus(low, 'l'),
    ],
    [
      '五期均線',
      '藍線是最近五期的平均收盤價。現在是 ' +
        ma.toFixed(1) +
        ' 元，收盤' +
        (b.c === ma
          ? '剛好落在線上。'
          : b.c > ma
            ? '在均線之上，短線偏強。'
            : '低於均線，短線偏弱。'),
      bars
        .map((_, i) => [i, mean(bars.slice(Math.max(0, i - 4), i + 1))])
        .slice(-8),
    ],
    [
      '量價對照',
      '本期成交約 ' +
        Math.round(b.v / 1000) +
        ' 張，是上期的 ' +
        ratio +
        ' 倍。' +
        (b.v > prev.v ? '成交增加，' : '交投降溫，') +
        (diff > 0 ? '收盤走高。' : diff < 0 ? '收盤走低。' : '收盤持平。'),
      [
        [n - 1, 'vol'],
        [n, 'vol'],
      ],
    ],
    [
      '影線拆解',
      '最高 ' +
        b.h +
        '，最低 ' +
        b.l +
        '，振幅共 ' +
        (b.h - b.l) +
        ' 元。' +
        (b.h - Math.max(b.o, b.c) > Math.min(b.o, b.c) - b.l
          ? '上影線較長，高檔有回吐。'
          : b.h - Math.max(b.o, b.c) < Math.min(b.o, b.c) - b.l
            ? '下影線較長，低檔有承接。'
            : '上下影線等長。'),
      [
        [n, b.l],
        [n, b.h],
      ],
    ],
  ];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  plan = [
    [
      '台積電 · 第 ' + ++round + ' 輪',
      (Math.random() < 0.5
        ? '跟著橘色筆尖看最後一根。'
        : '先看台積電這根 K 棒。') +
        '開盤 ' +
        b.o +
        '，收在 ' +
        b.c +
        ' 元，較前期' +
        (diff ? '變動 ' + diff + ' 元。' : '持平。'),
      [
        [n - 1, prev.c],
        [n, b.c],
      ],
    ],
    ...choices.slice(0, 3),
    [
      'AI 方向挑戰',
      '小型模型參考漲跌、均線和量能，下一期' +
        (p >= 0.5 ? '偏多' : '偏空') +
        '。樣本很少，猜猜看，你也這麼想嗎？',
      [
        [n, b.c],
        [n + 0.7, b.c],
      ],
    ],
  ];
  drawings = [];
  stroke = null;
  layout();
  show(0);
}
function show(i) {
  index = i;
  elapsed = 0;
  $('topic').textContent = plan[i][0];
  $('text').textContent = plan[i][1];
  window.speechSynthesis?.cancel();
  if (voice && !paused) {
    const u = new SpeechSynthesisUtterance(plan[i][1]);
    u.lang = 'zh-TW';
    u.rate = Math.min(2, speed);
    speechSynthesis.speak(u);
  }
}
function next() {
  if (index + 1 < plan.length) return show(index + 1);
  if (mode === 0) {
    const saved = drawings,
      unchanged = series.at(-1).date === data.at(-1).date;
    reset();
    if (unchanged) drawings = saved;
    return;
  }
  if (end >= series.length) return reset();
  const change = series[end].c - series[end - 1].c;
  if (guess !== null) {
    const hit = guess === Math.sign(change);
    if (change) total++;
    if (hit) wins++;
    $('score').textContent = wins + ' / ' + total + ' 命中';
    $('result').textContent =
      (hit ? '猜對了！' : change ? '猜錯了！' : '平盤不計分。') +
      '收 ' +
      series[end].c +
      ' 元，再猜一次？';
    guess = null;
  } else $('result').textContent = '選擇方向，講解結束後揭曉。';
  end++;
  prepare();
}
function layout() {
  width = plot.clientWidth;
  height = plot.clientHeight;
  const d = Math.min(devicePixelRatio, 2);
  ink.width = width * d;
  ink.height = height * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  scene.clear();
  Object.assign(camera, { right: width, top: height });
  camera.updateProjectionMatrix();
  renderer?.setPixelRatio(d);
  renderer?.setSize(width, height, false);
  const lo = Math.min(...bars.map((b) => b.l)),
    hi = Math.max(...bars.map((b) => b.h));
  const maxVol = Math.max(...bars.map((b) => b.v));
  step = (width - 58) / (bars.length + 1);
  X = (i) => (i + 0.65) * step;
  Y = (p) => 30 + ((hi - p) / (hi - lo || 1)) * (height * 0.68 - 30);
  function box(x, y, w, h, color) {
    if (!renderer) {
      ctx.fillStyle = color;
      ctx.fillRect(x - w / 2, y - h / 2, w, h);
      return;
    }
    if (!materials.has(color))
      materials.set(color, new T.MeshBasicMaterial({ color }));
    const mesh = new T.Mesh(geometry, materials.get(color));
    mesh.scale.set(w, h, 1);
    mesh.position.set(x, height - y, 0);
    scene.add(mesh);
  }
  function candles() {
    bars.forEach((b, i) => {
      const color = b.c >= b.o ? red : green;
      box(X(i), (Y(b.h) + Y(b.l)) / 2, 1.5, Y(b.l) - Y(b.h), color);
      box(
        X(i),
        (Y(b.o) + Y(b.c)) / 2,
        step * 0.61,
        Math.max(2, Math.abs(Y(b.o) - Y(b.c))),
        color,
      );
      b.bottom = height * 0.93 - (height * 0.14 * b.v) / maxVol;
      box(
        X(i),
        (height * 0.93 + b.bottom) / 2,
        step * 0.62,
        height * 0.93 - b.bottom,
        color === red ? '#f5afb3' : '#85d5c4',
      );
    });
  }
  if (renderer) {
    candles();
    renderer.render(scene, camera);
  }
  function path(points, color, size = 2) {
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineWidth = size;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  paint = () => {
    ctx.clearRect(0, 0, width, height);
    ctx.font = '12px monospace';
    ctx.fillStyle = '#66778a';
    for (let i = 0; i <= 5; i++) {
      const p = Math.round(lo + ((hi - lo) * i) / 5);
      path(
        [
          [0, Y(p)],
          [width - 53, Y(p)],
        ],
        '#95a4b633',
        1,
      );
      ctx.fillText(p, width - 46, Y(p) + 4);
    }
    if (!renderer) candles();
    ctx.fillStyle = blue;
    ctx.fillText('MA5  ' + mean(bars.slice(-5)).toFixed(1), 0, 12);
    path(
      bars
        .map((b, i) => [X(i), Y(mean(bars.slice(Math.max(0, i - 4), i + 1)))])
        .slice(4),
      blue,
      1.6,
    );
    ctx.fillStyle = '#687787';
    ctx.fillText('成交量 / 張', 0, height * 0.76);
    for (let i = 0; i < bars.length; i += Math.ceil(65 / step))
      ctx.fillText(bars[i].date.slice(-5), X(i) - 5, height - 3);
    const last = bars.at(-1);
    ctx.fillStyle = last.c >= last.o ? red : green;
    ctx.fillRect(width - 52, Y(last.c) - 11, 52, 22);
    ctx.fillStyle = 'white';
    ctx.fillText(last.c, width - 42, Y(last.c) + 4);
    const points = plan[index][2].map(([i, p]) => [
      X(i),
      p === 'vol' ? bars[i].bottom : Y(p),
    ]);
    const t = Math.min(1, elapsed / 2600) * (points.length - 1),
      j = Math.min(points.length - 2, Math.floor(t));
    const tip = points[j].map((v, k) => v + (points[j + 1][k] - v) * (t - j));
    path([...points.slice(0, j + 1), tip], gold, 3);
    ctx.beginPath();
    ctx.arc(...tip, 6, 0, Math.PI * 2);
    ctx.fillStyle = gold;
    ctx.fill();
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (const line of drawings)
      path(
        line.map(([x, y]) => [x * width, y * height]),
        '#903de2',
        3,
      );
  };
}
let paint;
ink.onpointerdown = (e) => {
  ink.setPointerCapture(e.pointerId);
  stroke = [[e.offsetX / width, e.offsetY / height]];
  drawings.push(stroke);
  ink.onpointermove(e);
};
ink.onpointermove = (e) => {
  if (!stroke) return;
  const point = [e.offsetX / width, e.offsetY / height];
  if (tool === 'pen') stroke.push(point);
  else if (tool === 'level') stroke.splice(0, 2, [0, point[1]], [1, point[1]]);
  else stroke[1] = point;
  paint();
};
ink.onlostpointercapture = () => (stroke = null);
document.querySelectorAll('[data-tool]').forEach(
  (el) =>
    (el.onclick = () => {
      document.querySelector('.on').classList.remove('on');
      el.classList.add('on');
      tool = el.dataset.tool;
    }),
);
$('clear').onclick = () => {
  drawings = [];
  paint();
};
$('undo').onclick = () => {
  drawings.pop();
  paint();
};
$('mode').onchange = reset;
$('next').onclick = next;
$('speed').onclick = () => {
  speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
  $('speed').textContent = speed + '×';
};
$('pause').onclick = () => {
  paused = !paused;
  $('pause').textContent = paused ? '▶ 繼續' : 'Ⅱ 暫停';
  if (paused) window.speechSynthesis?.pause();
  else window.speechSynthesis?.resume();
};
$('sound').disabled = !window.speechSynthesis;
$('sound').onclick = () => {
  voice = !voice;
  $('sound').textContent = voice ? '關閉語音' : '♬ 開啟語音';
  show(index);
};
for (const id of ['up', 'down'])
  $(id).onclick = () => {
    if (!mode || end === series.length) {
      if (!mode) $('mode').selectedIndex = 1;
      reset();
    }
    guess = id === 'up' ? 1 : -1;
    $('result').textContent =
      '已選' + (guess > 0 ? '上漲' : '下跌') + '，本輪結束後揭曉。';
  };
reset();
new ResizeObserver(layout).observe(plot);
let lastTime = performance.now();
setInterval(() => {
  const now = performance.now();
  if (!paused) {
    elapsed += (now - lastTime) * speed;
    if (
      elapsed > 11000 &&
      (!voice || !speechSynthesis.speaking || elapsed > 30000)
    )
      next();
  }
  lastTime = now;
  document.querySelector('progress').value = elapsed / 11000;
  paint();
}, 40);
async function refresh() {
  try {
    const res = await fetch(
      'https://www.twse.com.tw/exchangeReport/STOCK_DAY?response=json&stockNo=2330',
      { cache: 'no-store', signal: AbortSignal.timeout(10000) },
    );
    const json = await res.json();
    if (json.stat !== 'OK' || !json.title.includes('2330')) return;
    const fresh = parseRows(json.data);
    if (!fresh.length || fresh.at(-1).date < data.at(-1).date) return;
    const [year, month] = fresh.at(-1).date.split('/').map(Number);
    const previous = new Date(Date.UTC(year + 1911, month - 2, 1));
    const stamp = previous.toISOString().slice(0, 10).replaceAll('-', '');
    const prefix =
      previous.getUTCFullYear() - 1911 + '/' + stamp.slice(4, 6) + '/';
    let extra = [];
    if (data.filter((b) => b.date.startsWith(prefix)).length < 15) {
      try {
        const old = await fetch(
          'https://www.twse.com.tw/exchangeReport/STOCK_DAY?response=json&date=' +
            stamp +
            '&stockNo=2330',
          { signal: AbortSignal.timeout(10000) },
        );
        extra = parseRows((await old.json()).data).filter((b) =>
          b.date.startsWith(prefix),
        );
      } catch {}
    }
    const map = new Map([...data, ...extra, ...fresh].map((b) => [b.date, b]));
    data = [...map.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-90);
    source = '證交所日 K';
    if (!mode && !drawings.length && !paused) reset();
  } catch {
    /* Keep the dated snapshot on connection failures. */
  }
}
refresh();
setInterval(refresh, 30 * 60 * 1000);
