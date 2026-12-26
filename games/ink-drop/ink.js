// Stroke outlines and pen paths are distributed separately under ARPHICPL.TXT.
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
  '守住',
  '漂亮',
];
const ctx = document.querySelector('#ink').getContext('2d');
let glyphs,
  previous,
  queued,
  age = 0,
  total = 0,
  strokes = [],
  held = false;
fetch(import.meta.env.BASE_URL + 'ink-drop/duel-strokes.json')
  .then((response) => response.json())
  .then((data) => {
    glyphs = data.glyphs;
  })
  .catch(() => {
    ctx.font = 'bold 120px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe97a';
    ctx.fillText('加油！', 400, 133);
  });
export function cheer(text) {
  queued = text;
}
function write() {
  const options = phrases.filter((p) => p !== previous);
  const phrase =
    queued && queued !== previous
      ? queued
      : options[Math.floor(Math.random() * options.length)];
  previous = phrase;
  queued = null;
  age = total = 0;
  held = false;
  strokes = [];
  const count = [...phrase].reduce((n, c) => n + glyphs[c].strokes.length, 0);
  const tempo = (1950 + Math.random() * 650) / count;
  const slant = Math.random() * 0.11;
  for (const [index, c] of [...phrase].entries()) {
    const glyph = glyphs[c];
    const x = 400 + (index - phrase.length / 2) * 164 + Math.random() * 6;
    const y = 144 + Math.random() * 10;
    const scale = 0.155 + Math.random() * 0.012;
    for (const [j, outline] of glyph.strokes.entries()) {
      const median = glyph.medians[j];
      const path = new Path2D();
      let distance = 0;
      path.moveTo(...median[0]);
      for (let k = 1; k < median.length; k++) {
        const [u, v] = median[k],
          [a, b] = median[k - 1];
        path.lineTo(u, v);
        distance += Math.hypot(u - a, v - b);
      }
      const duration =
        tempo *
        (0.38 + Math.min(distance, 950) / 850) *
        (0.85 + Math.random() * 0.3);
      strokes.push({
        outline: new Path2D(outline),
        path,
        distance,
        x,
        y,
        scale,
        slant,
        start: total,
        duration,
      });
      total += duration + tempo * 0.13;
    }
    total += 65;
  }
}
export function ink(dt) {
  if (!glyphs) return;
  age += dt;
  if (!strokes.length || age > total + 1600) write();
  if (held && age < total + 1200) return;
  held = age >= total;
  ctx.clearRect(0, 0, 800, 180);
  ctx.globalAlpha = Math.min(1, (total + 1600 - age) / 400);
  ctx.fillStyle = ctx.strokeStyle = '#ffe578';
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const stroke of strokes) {
    const { outline, path, distance, x, y, scale, slant, start, duration } =
      stroke;
    if (age < start) break;
    ctx.save();
    ctx.transform(scale, 0, slant * scale, -scale, x, y);
    if (age >= start + duration) ctx.fill(outline);
    else {
      ctx.clip(outline);
      ctx.lineWidth = 180;
      ctx.setLineDash([(distance * (age - start)) / duration, distance + 1]);
      ctx.stroke(path);
    }
    ctx.restore();
  }
}
