import type { Sample } from './path';

export type Entry = { score: number; image?: string };
const key = (name: string) => 'sugar-sand:best:' + name;
export const grade = (score: number) => (score >= 95 ? '上品' : score >= 80 ? '佳作' : '完成');

export class Book {
  readonly entries = new Map<string, Entry>();
  persistent = true;
  constructor(
    readonly names: string[],
    private storage?: Pick<Storage, 'getItem' | 'setItem'>,
  ) {
    try {
      this.storage ??= window.localStorage;
      for (const name of names) {
        const raw = this.storage.getItem(key(name));
        if (raw === null) continue;
        const score = Number(raw);
        if (!Number.isInteger(score) || score < 0 || score > 100) continue;
        const image = this.storage.getItem(key(name) + ':image');
        this.entries.set(name, {
          score,
          image:
            image?.startsWith('data:image/webp;base64,') || image?.startsWith('data:image/png;base64,')
              ? image
              : undefined,
        });
      }
    } catch {
      this.persistent = false;
    }
  }
  record(name: string, score: number, thumbnail: () => string) {
    const previous = this.entries.get(name);
    if (previous && previous.score > score) return previous;
    const entry: Entry = { score };
    this.entries.set(name, entry);
    try {
      entry.image = thumbnail();
      this.storage?.setItem(key(name), String(score));
      this.storage?.setItem(key(name) + ':image', entry.image);
    } catch {
      this.persistent = false;
    }
    return entry;
  }
  get mastered() {
    return [...this.entries.values()].filter((e) => e.score >= 95).length;
  }
  // Prefer the next uncollected seal, then the lowest personal best.
  suggest(current: string) {
    const i = this.names.indexOf(current);
    const order = this.names.slice(i + 1).concat(this.names.slice(0, i));
    return order.reduce(
      (pick, n) => ((this.entries.get(n)?.score ?? -1) < (this.entries.get(pick)?.score ?? -1) ? n : pick),
      order[0] ?? current,
    );
  }
}

export function thumbnail(board: HTMLCanvasElement) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(board, 0, 0, 192, 192);
  return canvas.toDataURL('image/webp', 0.89);
}

export type Attempt = { samples: Sample[]; score: number };
export class Practice {
  attempts: Attempt[] = [];
  current: Sample[] = [];
  retry = false;
  get score() {
    return Math.round(this.attempts.reduce((total, a) => total + a.score, 0) / this.attempts.length);
  }
  get weakest() {
    let index = 0;
    this.attempts.forEach((a, i) => {
      if (a.score < this.attempts[index].score) index = i;
    });
    return index;
  }
  finish(index: number, score: number) {
    const previous = this.attempts[index];
    const improved = !previous || score > previous.score;
    if (improved) this.attempts[index] = { score, samples: this.current };
    this.current = [];
    this.retry = false;
    return { improved, previous: previous?.score };
  }
}

// Use only drawings the player has actually completed. Blank cells show
// the remaining goals, and older score-only records get a type specimen.
export async function saveBook(book: Book) {
  const paper = document.createElement('canvas');
  paper.width = 1080;
  paper.height = 1440;
  const ctx = paper.getContext('2d')!;
  ctx.fillStyle = '#f8e6ca';
  ctx.fillRect(0, 0, 1080, 1440);
  ctx.fillStyle = '#fffbf3';
  ctx.beginPath();
  ctx.roundRect(30, 30, 1020, 1380, 32);
  ctx.fill();
  ctx.fillStyle = '#653e2a';
  ctx.font = 'bold 58px serif';
  ctx.fillText('糖砂印譜', 90, 140);
  ctx.font = 'bold 20px system-ui';
  ctx.fillText('S U G A R   S A N D', 94, 183);
  ctx.textAlign = 'right';
  ctx.font = 'bold 28px system-ui';
  ctx.fillStyle = '#ad3724';
  ctx.fillText(`已集 ${book.entries.size} / ${book.names.length} 字`, 990, 132);
  ctx.fillText(`上品 ${book.mastered} 枚`, 990, 180);
  ctx.textAlign = 'center';
  for (const [i, n] of book.names.entries()) {
    const x = 240 + (i % 3) * 300,
      y = 348 + Math.floor(i / 3) * 284;
    const entry = book.entries.get(n);
    ctx.beginPath();
    ctx.roundRect(x - 132, y - 112, 264, 260, 12);
    ctx.strokeStyle = entry ? '#daa979' : '#ebddca';
    ctx.lineWidth = 2;
    ctx.stroke();
    let drawn = false;
    if (entry?.image) {
      const img = new Image();
      img.src = entry.image;
      try {
        await img.decode();
        ctx.drawImage(img, x - 105, y - 104, 210, 210);
        drawn = true;
      } catch {
        /* Missing local artwork falls back to the character. */
      }
    }
    if (!drawn) {
      ctx.font = 'bold 110px serif';
      ctx.fillStyle = entry ? '#794328' : '#dfcfb8';
      ctx.fillText(n, x, y + 38);
    }
    ctx.font = 'bold 25px system-ui';
    ctx.fillStyle = entry ? '#a6381f' : '#a99079';
    ctx.fillText(entry ? `${grade(entry.score)}  ·  ${entry.score} 分` : '未集', x, y + 126);
  }
  const anchor = document.createElement('a');
  anchor.download = '糖砂印譜-' + book.entries.size + '字.png';
  anchor.href = paper.toDataURL();
  anchor.click();
}
