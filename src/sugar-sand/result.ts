export function personalBest(id: string, value: number) {
  try {
    const key = 'sugar-sand:best:' + id;
    const best = Math.max(value, Number(localStorage.getItem(key)) || 0);
    localStorage.setItem(key, String(best));
    return best;
  } catch {
    return value;
  }
}

export class GuessRun {
  streak = 0;
  total = 0;
  reset() {
    this.streak = this.total = 0;
  }
  submit(correct: boolean, progress: number) {
    if (!correct) {
      this.reset();
      return 0;
    }
    const earned = Math.ceil(100 * Math.max(0, Math.min(1, 1 - progress)));
    this.streak++;
    this.total += earned;
    return earned;
  }
}

// Called synchronously after the WebGL draw, before the swap chain clears it.
export function saveCard(
  board: HTMLCanvasElement,
  name: string,
  flavor: string,
  score: number | null,
  grade: string,
) {
  const card = document.createElement('canvas');
  card.width = 1080;
  card.height = 1280;
  const ctx = card.getContext('2d')!;
  ctx.fillStyle = '#f6debd';
  ctx.fillRect(0, 0, 1080, 1280);
  ctx.fillStyle = '#fffbf3';
  ctx.beginPath();
  ctx.roundRect(32, 32, 1016, 1216, 54);
  ctx.fill();
  ctx.fillStyle = '#693c2b';
  ctx.font = 'bold 40px serif';
  ctx.fillText('糖砂書房', 92, 121);
  ctx.font = 'bold 24px system-ui';
  ctx.fillText('S U G A R   S A N D', 290, 119);
  ctx.drawImage(board, 50, 133, 980, 980);
  ctx.fillStyle = '#aa301e';
  ctx.save();
  ctx.translate(924, 1025);
  ctx.rotate(-0.13);
  ctx.lineWidth = 5;
  ctx.strokeStyle = ctx.fillStyle;
  ctx.strokeRect(-55, -38, 110, 76);
  ctx.font = 'bold 40px serif';
  ctx.fillText(grade, -40, 13);
  ctx.restore();
  ctx.fillRect(90, 1110, 900, 2);
  ctx.fillStyle = '#693c2b';
  ctx.font = 'bold 36px system-ui';
  ctx.fillText('「' + name + '」  ' + flavor, 82, 1190);
  ctx.textAlign = 'right';
  ctx.fillText(score === null ? '手繪作品' : score + ' 分', 982, 1190);
  const link = document.createElement('a');
  link.download = '糖砂書房-' + name + (score === null ? '' : '-' + score) + '.png';
  link.href = card.toDataURL();
  link.click();
}
