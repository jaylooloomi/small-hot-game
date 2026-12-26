import { LOCALES, Locale, SkinId, formatSkinScore, getSkinTitle } from '../i18n/locales';
import { SkinItemVisual } from '../skins/types';

export interface ShareCardInput {
  skinId: SkinId;
  locale: Locale;
  score: number;
  itemsCompleted: number;
  completedItemIds: string[];
  itemMap: ReadonlyMap<string, SkinItemVisual>;
  closeCalls: number;
  /** Real global percentile, or null until the skin has enough runs (then the personal best is shown). */
  percentile: number | null;
  personalBest: number;
  escaped: boolean;
  endingEmoji: string;
  endingTitle: string;
  sceneSnapshotUrl?: string | null;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Generates a crisp 720x1280 (9:16) cinema-dark & gold vertical result card with live 3D Polaroid snapshot,
 * ready for IG Stories / TikTok / X.
 */
export async function renderShareCardBlob(data: ShareCardInput): Promise<Blob | null> {
  const W = 720;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const t = LOCALES[data.locale][data.skinId];
  const titleBadge = getSkinTitle(data.score, data.skinId, data.locale);
  const snapImg = data.sceneSnapshotUrl ? await loadImage(data.sceneSnapshotUrl) : null;

  // Deep cinema walnut-teal ambient gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#10191c');
  bg.addColorStop(0.5, '#191c20');
  bg.addColorStop(1, '#241812');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle warm sunset radial glow behind hero
  const glow = ctx.createRadialGradient(W * 0.5, 280, 40, W * 0.5, 280, 460);
  glow.addColorStop(0, data.escaped ? 'rgba(42, 157, 143, 0.28)' : 'rgba(242, 132, 68, 0.3)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  ctx.save();
  ctx.fillStyle = 'rgba(20, 24, 28, 0.88)';
  ctx.strokeStyle = 'rgba(255, 214, 148, 0.28)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 40, 48, W - 80, H - 96, 36);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb85c';
  ctx.font = '800 22px "Fredoka", "Noto Sans TC", sans-serif';
  ctx.fillText(t.seriesTag, W / 2, 108);

  ctx.fillStyle = '#fffaf0';
  ctx.font = '900 46px "Fredoka", "Noto Sans TC", sans-serif';
  ctx.fillText(t.title, W / 2, 164);

  // Live 3D Polaroid Snapshot (or fallback avatar ring)
  let nextY = 472;
  if (snapImg) {
    ctx.save();
    ctx.translate(W / 2, 318);
    ctx.rotate(-0.025);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#fbf4ea';
    drawRoundedRect(ctx, -236, -128, 472, 266, 16);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(W / 2, 318);
    ctx.rotate(-0.025);
    drawRoundedRect(ctx, -220, -112, 440, 212, 10);
    ctx.clip();
    const imgAspect = snapImg.width / snapImg.height;
    const boxAspect = 440 / 212;
    let dw = 440;
    let dh = 212;
    if (imgAspect > boxAspect) {
      dw = dh * imgAspect;
    } else {
      dh = dw / imgAspect;
    }
    ctx.drawImage(snapImg, -dw / 2, -6 - dh / 2, dw, dh);
    ctx.restore();

    // Polaroid bottom caption
    ctx.save();
    ctx.translate(W / 2, 318);
    ctx.rotate(-0.025);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3a291f';
    ctx.font = '800 22px "Fredoka", "Noto Sans TC", sans-serif';
    ctx.fillText(`${data.escaped ? '😼' : data.endingEmoji} ${data.endingTitle}`, 0, 126);
    ctx.restore();
    nextY = 496;
  } else {
    ctx.fillStyle = 'rgba(255, 214, 148, 0.12)';
    ctx.beginPath();
    ctx.arc(W / 2, 286, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = data.escaped ? '#2a9d8f' : '#f27a3d';
    ctx.stroke();
    ctx.font = '68px serif';
    ctx.fillText(data.escaped ? '😼' : data.endingEmoji, W / 2, 310);

    ctx.fillStyle = '#fffaf0';
    ctx.font = '900 32px "Fredoka", "Noto Sans TC", sans-serif';
    ctx.fillText(data.endingTitle, W / 2, 408);
    nextY = 446;
  }

  // Title rank chip
  ctx.fillStyle = 'rgba(255, 209, 102, 0.16)';
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.48)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, W / 2 - 155, nextY, 310, 44, 22);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 22px "Noto Sans TC", sans-serif';
  ctx.fillText(`🏷️ ${titleBadge}`, W / 2, nextY + 30);

  // Total Damage Hero
  ctx.fillStyle = 'rgba(255, 240, 220, 0.68)';
  ctx.font = '700 23px "Noto Sans TC", sans-serif';
  ctx.fillText(t.totalScoreLabel, W / 2, nextY + 96);

  ctx.fillStyle = '#ffd166';
  ctx.font = '900 84px "Fredoka", "Noto Sans TC", sans-serif';
  ctx.fillText(formatSkinScore(data.score, data.skinId, data.locale), W / 2, nextY + 186);

  // Percentile pill
  ctx.fillStyle = data.escaped ? 'rgba(42, 157, 143, 0.25)' : 'rgba(242, 122, 61, 0.24)';
  ctx.strokeStyle = data.escaped ? 'rgba(94, 234, 212, 0.45)' : 'rgba(255, 176, 112, 0.45)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 96, nextY + 216, W - 192, 58, 29);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fffaf0';
  ctx.font = '800 25px "Noto Sans TC", sans-serif';
  const pillText =
    data.percentile !== null
      ? t.percentileText(data.percentile)
      : t.personalBestText(formatSkinScore(data.personalBest, data.skinId, data.locale));
  ctx.fillText(pillText, W / 2, nextY + 254);

  // Receipt box
  const counts = new Map<string, number>();
  for (const id of data.completedItemIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  const rows = [...counts.entries()]
    .map(([id, count]) => ({ spec: data.itemMap.get(id), count }))
    .filter((r): r is { spec: SkinItemVisual; count: number } => Boolean(r.spec))
    .sort((a, b) => b.spec.value - a.spec.value)
    .slice(0, 5);

  const boxY = nextY + 302;
  const boxH = 240;
  ctx.fillStyle = 'rgba(255, 244, 228, 0.06)';
  ctx.strokeStyle = 'rgba(255, 224, 178, 0.16)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 84, boxY, W - 168, boxH, 22);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 236, 208, 0.72)';
  ctx.font = '800 21px "Noto Sans TC", sans-serif';
  ctx.fillText(`${t.receiptTitle} (${t.itemsCountLabel(data.itemsCompleted)})`, 114, boxY + 40);

  if (rows.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 240, 220, 0.56)';
    ctx.font = '600 23px "Noto Sans TC", sans-serif';
    ctx.fillText(t.noItemsText, W / 2, boxY + 136);
  } else {
    rows.forEach((row, idx) => {
      const y = boxY + 84 + idx * 32;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fffaf0';
      ctx.font = '700 21px "Noto Sans TC", sans-serif';
      const itemName = t.items[row.spec.id] ?? row.spec.id;
      ctx.fillText(`${row.spec.emoji} ${itemName} ×${row.count}`, 114, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd166';
      ctx.font = '800 21px "Fredoka", "Noto Sans TC", sans-serif';
      ctx.fillText(
        formatSkinScore(row.spec.value * row.count, data.skinId, data.locale),
        W - 114,
        y
      );
    });
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 232, 200, 0.56)';
  ctx.font = '700 21px "Fredoka", "Noto Sans TC", sans-serif';
  ctx.fillText("DON'T LOOK BACK • 60s MINI-GAME", W / 2, H - 78);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

export async function downloadShareCard(data: ShareCardInput): Promise<boolean> {
  const blob = await renderShareCardBlob(data);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dont-look-back-${data.skinId}-${data.score}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}
