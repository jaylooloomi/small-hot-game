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
  endingSnapshotUrl?: string | null;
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

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Generates a crisp 720x1280 (9:16) vertical result card embedding the live 3D ending screenshot!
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

  // Dark studio warm-sunset backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1c2b2c');
  bg.addColorStop(0.55, '#2b2520');
  bg.addColorStop(1, '#191412');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Main Card Container
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = '#fffbf4';
  drawRoundedRect(ctx, 44, 54, W - 88, H - 108, 32);
  ctx.fill();
  ctx.restore();

  // Header Banner
  ctx.fillStyle = data.escaped ? '#1b7a6f' : '#c84b2a';
  drawRoundedRect(ctx, 44, 54, W - 88, 126, 32);
  ctx.fill();
  ctx.fillRect(44, 134, W - 88, 46);

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '700 22px "Noto Sans TC", sans-serif';
  ctx.fillText(t.seriesTag, W / 2, 102);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px "Noto Sans TC", sans-serif';
  ctx.fillText(t.title, W / 2, 156);

  // Live 3D Ending Snapshot Frame (if available)
  let cursorY = 208;
  const snapImg = data.endingSnapshotUrl ? await loadImage(data.endingSnapshotUrl) : null;
  if (snapImg) {
    const imgW = 280;
    const imgH = 320;
    const imgX = (W - imgW) / 2;
    ctx.save();
    drawRoundedRect(ctx, imgX, cursorY, imgW, imgH, 20);
    ctx.clip();
    const scale = Math.max(imgW / snapImg.width, imgH / snapImg.height);
    const dw = snapImg.width * scale;
    const dh = snapImg.height * scale;
    ctx.drawImage(snapImg, imgX + (imgW - dw) / 2, cursorY + (imgH - dh) / 2, dw, dh);
    ctx.restore();
    ctx.strokeStyle = '#e5d5bf';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, imgX, cursorY, imgW, imgH, 20);
    ctx.stroke();
    cursorY += imgH + 34;
  } else {
    ctx.font = '72px serif';
    ctx.fillText(data.escaped ? '😼' : data.endingEmoji, W / 2, cursorY + 80);
    cursorY += 120;
  }

  // Ending Title & Rank Badge
  ctx.fillStyle = '#241a13';
  ctx.font = '900 34px "Noto Sans TC", sans-serif';
  ctx.fillText(data.endingTitle, W / 2, cursorY);

  ctx.fillStyle = '#f6ebd9';
  drawRoundedRect(ctx, W / 2 - 155, cursorY + 18, 310, 42, 21);
  ctx.fill();
  ctx.fillStyle = '#9a5b00';
  ctx.font = '800 22px "Noto Sans TC", sans-serif';
  ctx.fillText(`🏷️ ${titleBadge}`, W / 2, cursorY + 47);

  // Hero Total Damage
  const heroY = cursorY + 106;
  ctx.fillStyle = '#7c6554';
  ctx.font = '700 22px "Noto Sans TC", sans-serif';
  ctx.fillText(t.totalScoreLabel, W / 2, heroY);

  ctx.fillStyle = '#c83e22';
  ctx.font = '900 76px "Noto Sans TC", sans-serif';
  ctx.fillText(formatSkinScore(data.score, data.skinId, data.locale), W / 2, heroY + 82);

  // Sub-stats + Global Percentile Pill
  ctx.fillStyle = '#6b5647';
  ctx.font = '700 22px "Noto Sans TC", sans-serif';
  ctx.fillText(
    `${t.itemsCountLabel(data.itemsCompleted)}  ·  ${t.closeCallsLabel(data.closeCalls)}`,
    W / 2,
    heroY + 124
  );

  ctx.fillStyle = '#fef0c7';
  drawRoundedRect(ctx, 108, heroY + 148, W - 216, 56, 28);
  ctx.fill();
  ctx.fillStyle = '#8a4b08';
  ctx.font = '800 25px "Noto Sans TC", sans-serif';
  ctx.fillText(t.percentileText(data.percentile), W / 2, heroY + 184);

  // Itemized Top 4 Broken Items
  const counts = new Map<string, number>();
  for (const id of data.completedItemIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  const rows = [...counts.entries()]
    .map(([id, count]) => ({ spec: data.itemMap.get(id), count }))
    .filter((r): r is { spec: SkinItemVisual; count: number } => Boolean(r.spec))
    .sort((a, b) => b.spec.value - a.spec.value)
    .slice(0, 4);

  const listY = heroY + 226;
  if (listY < H - 150) {
    ctx.fillStyle = '#f6eee0';
    drawRoundedRect(ctx, 84, listY, W - 168, Math.min(200, H - listY - 96), 18);
    ctx.fill();

    if (rows.length === 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#927b68';
      ctx.font = '600 22px "Noto Sans TC", sans-serif';
      ctx.fillText(t.noItemsText, W / 2, listY + 76);
    } else {
      rows.forEach((row, idx) => {
        const y = listY + 42 + idx * 34;
        if (y > H - 110) return;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#241a13';
        ctx.font = '700 21px "Noto Sans TC", sans-serif';
        ctx.fillText(`${row.spec.emoji} ${t.items[row.spec.id] ?? row.spec.id} ×${row.count}`, 112, y);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#b45309';
        ctx.font = '800 21px "Noto Sans TC", sans-serif';
        ctx.fillText(formatSkinScore(row.spec.value * row.count, data.skinId, data.locale), W - 112, y);
      });
    }
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7a6352';
  ctx.font = '700 20px "Noto Sans TC", sans-serif';
  ctx.fillText("PAW-TY CRASHER • DON'T LOOK BACK", W / 2, H - 72);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

export async function downloadShareCard(data: ShareCardInput): Promise<boolean> {
  const blob = await renderShareCardBlob(data);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `paw-ty-crasher-${data.score}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}
