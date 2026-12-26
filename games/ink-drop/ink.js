// Stroke outlines and pen paths are distributed separately under ARPHICPL.TXT.
import { createDeck, trace } from './pen.js';
const nextPhrase = createDeck();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let accent, width;
const ctx = document.querySelector('#ink').getContext('2d');
let glyphs,
  priority = 0,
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
  const rank = text === '最後衝' ? 3 : text === '加油' ? 2 : 1;
  if (text === '加油' || rank >= priority) {
    queued = text;
    priority = rank;
  }
}
function write() {
  const phrase = nextPhrase(queued);
  ctx.canvas.setAttribute('aria-label', phrase);
  width = phrase.length * 156;
  accent = Math.random() < 0.55;
  priority = 0;
  queued = null;
  age = total = 0;
  held = false;
  strokes = [];
  const count = [...phrase].reduce((n, c) => n + glyphs[c].strokes.length, 0);
  const tempo = (1650 + Math.random() * 560) / count;
  const rise = Math.random() * 9 - 4.5;
  const weight = 0.145 + Math.random() * 0.009;
  const slant = Math.random() * 0.11;
  for (const [index, c] of [...phrase].entries()) {
    const glyph = glyphs[c];
    const x = 400 + (index - phrase.length / 2) * 156 + Math.random() * 6 - 5;
    const y =
      144 + Math.random() * 6 + rise * (index - (phrase.length - 1) / 2);
    const scale = weight + Math.random() * 0.006;
    const tilt = (Math.random() - 0.5) * 0.062;
    for (const [j, outline] of glyph.strokes.entries()) {
      const median = glyph.medians[j];
      const path = new Path2D();
      const { point, distance } = trace(median);
      path.moveTo(...median[0]);
      for (const p of median.slice(1)) path.lineTo(...p);
      const duration =
        tempo *
        (0.38 + Math.min(distance, 950) / 850) *
        (0.85 + Math.random() * 0.3);
      strokes.push({
        outline: new Path2D(outline),
        path,
        distance,
        point,
        x,
        y,
        scale,
        slant,
        tilt,
        start: total,
        duration,
      });
      const next = glyph.medians[j + 1]?.[0];
      const [u, v] = median.at(-1);
      const lift = next ? Math.hypot(next[0] - u, next[1] - v) : 0;
      total += duration + Math.min(65, tempo * (0.08 + lift / 2600));
    }
    total += 65 + Math.random() * 65;
  }
}

// A moving wet edge, followed by a single tapered finishing stroke.
function tip(x, y) {
  const halo = ctx.createRadialGradient(x, y, 1, x, y, 17);
  halo.addColorStop(0, '#fffce2');
  halo.addColorStop(0.32, '#ffc246bb');
  halo.addColorStop(1, '#ffac2100');
  ctx.fillStyle = halo;
  ctx.fillRect(x - 17, y - 17, 34, 34);
}
function flourish(t) {
  const start = 400 - width * 0.47;
  const reach = width * 0.94;
  const y = (u) => 167 - 7 * u - 4 * Math.sin(Math.PI * u);
  ctx.beginPath();
  for (let k = 0; k <= 40; k++) {
    const u = (t * k) / 40;
    ctx.lineTo(start + reach * u, y(u));
  }
  for (let k = 40; k >= 0; k--) {
    const u = (t * k) / 40;
    ctx.lineTo(start + reach * u, y(u) + 7 * Math.pow(1 - u, 0.7));
  }
  ctx.fillStyle = '#ffae46';
  ctx.fill();
  if (t < 1) tip(start + reach * t, y(t));
}
export function ink(dt) {
  if (!glyphs) return;
  age += dt;
  if (!strokes.length || age > total + 1600) write();
  const still = reduced.matches;
  const opacity = still ? 1 : Math.min(1, (total + 1600 - age) / 400);
  if (ctx.canvas.style.opacity !== String(opacity))
    ctx.canvas.style.opacity = String(opacity);
  if (held) return;
  held = still || age >= total + 260;
  ctx.clearRect(0, 0, 800, 180);

  const gold = ctx.createLinearGradient(0, 850, 0, -60);
  gold.addColorStop(0, '#fff9bf');
  gold.addColorStop(0.65, '#ffe578');
  gold.addColorStop(1, '#ffc252');
  ctx.fillStyle = ctx.strokeStyle = gold;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const stroke of strokes) {
    const {
      outline,
      path,
      distance,
      x,
      y,
      scale,
      slant,
      tilt,
      start,
      duration,
      point,
    } = stroke;
    if (!still && age < start) break;
    ctx.save();
    ctx.transform(scale, tilt * scale, slant * scale, -scale, x, y);
    if (still || age >= start + duration) {
      ctx.fill(outline);
      ctx.restore();
      continue;
    }
    const t = (age - start) / duration;
    const progress = t - 0.08 * Math.sin(2 * Math.PI * t);
    ctx.clip(outline);
    ctx.lineWidth = 180;
    ctx.setLineDash([distance * progress, distance + 1]);
    ctx.stroke(path);
    ctx.restore();
    const [u, v] = point(progress);
    tip(x + scale * (u + slant * v), y + scale * (tilt * u - v));
    break;
  }
  if (accent && (still || age >= total))
    flourish(still ? 1 : Math.min(1, (age - total) / 260));
}
