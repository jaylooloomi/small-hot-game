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
  percentile: number;
  escaped: boolean;
  endingEmoji: string;
  endingTitle: string;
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
 * Generates a crisp 720x1280 (9:16) vertical result card ready for IG Stories / TikTok / X.
 */
export function renderShareCardBlob(data: ShareCardInput): Promise<Blob | null> {
  const W = 720;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);

  const t = LOCALES[data.locale][data.skinId];
  const titleBadge = getSkinTitle(data.score, data.skinId, data.locale);

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f9e7cc');
  bg.addColorStop(1, '#f3d1a4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.shadowColor = 'rgba(65, 36, 16, 0.16)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#fffcf5';
  drawRoundedRect(ctx, 48, 72, W - 96, H - 144, 34);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = data.escaped ? '#2a9d8f' : '#e85d3f';
  drawRoundedRect(ctx, 48, 72, W - 96, 150, 34);
  ctx.fill();
  ctx.fillRect(48, 170, W - 96, 52);

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '700 24px "Fredoka", "Noto Sans TC", sans-serif';
  ctx.fillText(t.seriesTag, W / 2, 126);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px "Fredoka", "Noto Sans TC", sans-serif';
  ctx.fillText(t.title, W / 2, 188);

  ctx.fillStyle = '#fff3de';
  ctx.beginPath();
  ctx.arc(W / 2, 326, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = data.escaped ? '#2a9d8f' : '#f2994a';
  ctx.stroke();

  ctx.font = '72px serif';
  ctx.fillText(data.escaped ? '😼' : data.endingEmoji, W / 2, 352);

  ctx.fillStyle = '#2b1e16';
  ctx.font = '900 34px "Fredoka", "Noto Sans TC", sans-serif';
  ctx.fillText(data.endingTitle, W / 2, 452);

  // Title rank chip
  ctx.fillStyle = '#f8f1e5';
  drawRoundedRect(ctx, W / 2 - 150, 474, 300, 44, 22);
  ctx.fill();
  ctx.fillStyle = '#b45309';
  ctx.font = '800 22px "Noto Sans TC", sans-serif';
  ctx.fillText(`🏷️ ${titleBadge}`, W / 2, 504);

  ctx.save();
  ctx.strokeStyle = '#dfd0bc';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(96, 542);
  ctx.lineTo(W - 96, 542);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#8b6e58';
  ctx.font = '700 24px "Noto Sans TC", sans-serif';
  ctx.fillText(t.totalScoreLabel, W / 2, 592);

  ctx.fillStyle = '#d64527';
  ctx.font = '900 80px "Fredoka", "Noto Sans TC", sans-serif';
  ctx.fillText(formatSkinScore(data.score, data.skinId, data.locale), W / 2, 686);

  ctx.fillStyle = '#fef0cd';
  drawRoundedRect(ctx, 102, 720, W - 204, 62, 31);
  ctx.fill();
  ctx.fillStyle = '#8a4b08';
  ctx.font = '800 26px "Noto Sans TC", sans-serif';
  ctx.fillText(t.percentileText(data.percentile), W / 2, 761);

  const counts = new Map<string, number>();
  for (const id of data.completedItemIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  const rows = [...counts.entries()]
    .map(([id, count]) => ({ spec: data.itemMap.get(id), count }))
    .filter((r): r is { spec: SkinItemVisual; count: number } => Boolean(r.spec))
    .sort((a, b) => b.spec.value - a.spec.value)
    .slice(0, 5);

  ctx.fillStyle = '#f8f1e5';
  drawRoundedRect(ctx, 88, 814, W - 176, 256, 22);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#5c4637';
  ctx.font = '800 22px "Noto Sans TC", sans-serif';
  ctx.fillText(`${t.receiptTitle} (${t.itemsCountLabel(data.itemsCompleted)})`, 118, 856);

  if (rows.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9b8471';
    ctx.font = '600 24px "Noto Sans TC", sans-serif';
    ctx.fillText(t.noItemsText, W / 2, 958);
  } else {
    rows.forEach((row, idx) => {
      const y = 902 + idx * 34;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#2b1e16';
      ctx.font = '700 22px "Noto Sans TC", sans-serif';
      const itemName = t.items[row.spec.id] ?? row.spec.id;
      ctx.fillText(`${row.spec.emoji} ${itemName} ×${row.count}`, 118, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#b45309';
      ctx.font = '800 22px "Fredoka", "Noto Sans TC", sans-serif';
      ctx.fillText(
        formatSkinScore(row.spec.value * row.count, data.skinId, data.locale),
        W - 118,
        y
      );
    });
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7a6352';
  ctx.font = '700 23px "Fredoka", "Noto Sans TC", sans-serif';
  ctx.fillText("DON'T LOOK BACK • 60s MINI-GAME", W / 2, 1148);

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
