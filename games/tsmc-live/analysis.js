import { mean } from './market.js';

export function studies(a) {
  const ma = {};
  for (const period of [5, 10, 20, 60]) {
    if (a.length >= period) ma[period] = mean(a.slice(-period));
  }
  let fast = a[0].c,
    slow = fast,
    signal = 0,
    k = 50,
    d = 50,
    gain = 0,
    loss = 0;
  a.forEach(({ c }, i) => {
    fast += ((c - fast) * 2) / 13;
    slow += ((c - slow) * 2) / 27;
    signal += 0.2 * (fast - slow - signal);
    if (i >= 8) {
      const window = a.slice(i - 8, i + 1),
        lo = Math.min(...window.map((x) => x.l)),
        hi = Math.max(...window.map((x) => x.h));
      k = (2 * k + (hi === lo ? 50 : (100 * (c - lo)) / (hi - lo))) / 3;
      d = (2 * d + k) / 3;
    }
    if (i) {
      const delta = c - a[i - 1].c;
      gain =
        (gain * Math.min(13, i - 1) + Math.max(0, delta)) / Math.min(i, 14);
      loss =
        (loss * Math.min(13, i - 1) + Math.max(0, -delta)) / Math.min(i, 14);
    }
  });
  const rsi = gain + loss ? (100 * gain) / (gain + loss) : 50;
  const bands =
    ma[20] &&
    2 *
      Math.sqrt(a.slice(-20).reduce((s, x) => s + (x.c - ma[20]) ** 2, 0) / 20);
  return { ma, k, d, rsi, dif: fast - slow, signal, bands };
}

export function segments(a, n) {
  const { ma, k, d, rsi, dif, signal, bands } = studies(a);
  const b = a.at(-1),
    prev = a.at(-2),
    f = (x) => x.toFixed(1);
  const recent = a.slice(-12),
    first = n - 11;
  const close = [
    [n - 1, prev.c],
    [n, b.c],
  ];
  const items = [
    [
      '動能｜RSI 14',
      '十四期相對強弱指標是 ' +
        f(rsi) +
        '。' +
        (rsi > 70
          ? '動能偏熱，別把高讀數當作反轉訊號。'
          : rsi < 30
            ? '動能偏冷，低讀數也可能持續。'
            : '讀數介於三十和七十之間，看看收盤位置。'),
      close,
    ],
    [
      '動能｜KD 9',
      '九期隨機指標，K 值 ' +
        f(k) +
        '，D 值 ' +
        f(d) +
        '。短線快線' +
        (k > d ? '在慢線上方。' : k < d ? '在慢線下方。' : '與慢線重合。'),
      close,
    ],
    [
      '缺口檢查',
      b.l > prev.h
        ? '向上跳空，前高 ' + prev.h + ' 到本期低點 ' + b.l + ' 之間沒有重疊。'
        : b.h < prev.l
          ? '向下跳空，前低 ' +
            prev.l +
            ' 到本期高點 ' +
            b.h +
            ' 之間留下缺口。'
          : '兩根 K 棒的高低區間有交集。開盤和前收不同，也未必留下缺口喔。',
      [
        [n - 1, prev.l],
        [n - 1, prev.h],
        [n, b.l],
        [n, b.h],
      ],
    ],
  ];
  if (a.length >= 34)
    items.push([
      '動能｜MACD',
      '十二、二十六期指數均線差 ' +
        f(dif) +
        '，九期訊號線 ' +
        f(signal) +
        '。兩者相差 ' +
        f(dif - signal) +
        ' 元。',
      close,
    ]);
  if (ma[20])
    items.push([
      '波動｜布林通道',
      '二十期均價上下各兩個標準差，範圍從 ' +
        f(ma[20] - bands) +
        ' 到 ' +
        f(ma[20] + bands) +
        ' 元。收盤' +
        (Math.abs(b.c - ma[20]) > bands ? '落在帶外。' : '還在通道內。'),
      [
        [n - 4, ma[20] - bands],
        [n, ma[20] - bands],
        [n, ma[20] + bands],
        [n - 4, ma[20] + bands],
      ],
    ]);
  for (const period of [10, 20, 60]) {
    if (!ma[period]) continue;
    const points = a.slice(-8).flatMap((_, i) => {
      const end = a.length - 7 + i;
      return end >= period
        ? [[n - 7 + i, mean(a.slice(end - period, end))]]
        : [];
    });
    if (points.length === 1) points.unshift([n - 0.5, ma[period]]);
    items.push([
      '均線｜MA' + period,
      period +
        ' 期的平均收盤價是 ' +
        f(ma[period]) +
        ' 元。收盤與均線相差 ' +
        f(b.c - ma[period]) +
        ' 元。',
      points,
    ]);
  }
  const slope = (b.c - recent[0].c) / 11;
  const edge = (key, extreme) => {
    const base = extreme(...recent.map((x, i) => x[key] - i * slope));
    return [
      [first, base],
      [n, base + 11 * slope],
    ];
  };
  items.push([
    '趨勢｜平行通道',
    '連接十二期首尾收盤，再平移到最高和最低的偏離點。通道每期' +
      (slope > 0 ? '上移 ' : slope < 0 ? '下移 ' : '移動 ') +
      f(Math.abs(slope)) +
      ' 元。',
    [
      [first, recent[0].c],
      [n, b.c],
    ],
    [edge('h', Math.max), edge('l', Math.min)],
  ]);
  const pivots = (key, s) =>
    recent
      .flatMap((x, i) =>
        i &&
        i < 11 &&
        s * x[key] > s * recent[i - 1][key] &&
        s * x[key] >= s * recent[i + 1][key]
          ? [[first + i, x[key]]]
          : [],
      )
      .slice(-2);
  const tops = pivots('h', 1),
    bottoms = pivots('l', -1);
  for (const [pair, name] of [
    [tops, '雙頂'],
    [bottoms, '雙底'],
  ]) {
    if (
      pair.length === 2 &&
      pair[1][0] - pair[0][0] >= 3 &&
      Math.abs(pair[0][1] / pair[1][1] - 1) <= 0.01
    )
      items.push([
        '型態掃描｜' + name,
        '兩個轉折點 ' +
          pair[0][1] +
          ' 和 ' +
          pair[1][1] +
          ' 元，相距不到或等於百分之一。這只是疑似' +
          name +
          '，還得檢查頸線。',
        pair,
      ]);
  }
  if (
    tops.length === 2 &&
    bottoms.length === 2 &&
    tops[0][1] > tops[1][1] &&
    bottoms[0][1] < bottoms[1][1] &&
    tops[1][1] > bottoms[1][1]
  )
    items.push([
      '型態掃描｜三角收斂',
      '最近兩個波峰降低、波谷墊高，有三角收斂跡象。方向還要等突破確認。',
      tops,
      [bottoms],
    ]);
  return items;
}
