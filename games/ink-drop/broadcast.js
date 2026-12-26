import { puzzleLink } from './share.js';
import { starter } from './challenge.js';
import { DURATION } from './duel.js';

export function createBroadcast() {
  const $ = (id) => document.getElementById(id);
  const chart = $('chart'),
    ctx = chart.getContext('2d');
  const panel = $('broadcast');
  const enableQR = new URLSearchParams(location.search).get('qr') === '1';
  let rolls = [],
    lead = 0,
    changes = 0,
    lastPaint = -1,
    request = 0;
  const cyan = '#53edff',
    pink = '#ff689e';
  async function invite(puzzle, source) {
    if (!enableQR) return;
    const current = ++request;
    try {
      const { default: qrcode } = await import('qrcode-generator');
      if (current !== request) return;
      const code = qrcode(0, 'M');
      const link = puzzleLink(puzzle, location.href);
      code.addData(link);
      code.make();
      $('invite').href = link;
      const qr = $('qr'),
        g = qr.getContext('2d');
      const n = code.getModuleCount(),
        scale = 8;
      qr.width = qr.height = (n + 8) * scale;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, qr.width, qr.height);
      g.fillStyle = '#06091b';
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++)
          if (code.isDark(y, x))
            g.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
      $('source').textContent = source;
      $('target').textContent = '一塊消 ' + puzzle.lines + ' 行';
      panel.classList.add('with-qr');
    } catch {
      panel.classList.remove('with-qr');
    }
  }
  invite(starter(), '暖身題');
  function reset() {
    rolls = [{ time: 0, diff: 0, changes: 0 }];
    lead = changes = 0;
    lastPaint = -1;
  }
  function record(boards, left) {
    const diff = boards[0].score - boards[1].score;
    if (diff === rolls.at(-1).diff) return;
    if (Math.abs(diff) >= 100) {
      if (lead * diff < 0) changes++;
      lead = Math.sign(diff);
    }
    rolls.push({ time: DURATION - left, diff, changes });
    lastPaint = -1;
  }
  function render(left) {
    const elapsed = DURATION - left;
    const key = Math.floor(elapsed / 100);
    if (lastPaint === key) return;
    lastPaint = key;
    if (!chart.offsetWidth) return;
    const history = rolls.filter((p) => p.time <= elapsed);
    const { diff, changes: count } = history.at(-1);
    $('margin').textContent = diff
      ? (diff > 0 ? 'NOVA' : 'PULSE') + ' +' + Math.abs(diff)
      : '平手';
    $('margin').style.color = diff ? (diff > 0 ? cyan : pink) : 'white';
    $('swings').textContent = '易主 ' + count + ' 次';
    const scale = 59 / Math.max(200, ...history.map((p) => Math.abs(p.diff)));
    const x = (t) => 8 + (884 * t) / DURATION;
    ctx.clearRect(0, 0, 900, 144);
    ctx.strokeStyle = '#ffffff22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      ctx.moveTo(x(i * 10000), 8);
      ctx.lineTo(x(i * 10000), 136);
    }
    ctx.moveTo(8, 72);
    ctx.lineTo(892, 72);
    ctx.stroke();
    const stroke = ctx.createLinearGradient(0, 0, 0, 144);
    stroke.addColorStop(0.499, cyan);
    stroke.addColorStop(0.501, pink);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(8, 72);
    let previous = 0;
    for (const point of history) {
      ctx.lineTo(x(point.time), 72 - previous * scale);
      ctx.lineTo(x(point.time), 72 - point.diff * scale);
      previous = point.diff;
    }
    ctx.lineTo(x(elapsed), 72 - diff * scale);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x(elapsed), 72 - diff * scale, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  return { reset, record, render, invite };
}
