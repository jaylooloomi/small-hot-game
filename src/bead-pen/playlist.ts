import { names, textPages } from './art';

export type Item = string | number;
export const limit = 24;
export const caption = (item: Item) =>
  typeof item === 'number' ? names[item] : item;

export function parseRequests(value: string, remaining: number) {
  const entries = value
    .split(/[\n,，、]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (!entries.length) throw new Error('請輸入數字或短句');
  if (entries.length > remaining)
    throw new Error('排播最多可放 ' + limit + ' 項');
  if (entries.some((entry) => Array.from(entry).length > 4))
    throw new Error('每項最多四字，請用逗號或換行分隔');
  return entries;
}

export class Playlist {
  private pages: { item: Item; index: number }[] = [];
  private cursor = 0;
  items: Item[] = [];
  active = false;
  current = -1;
  set(items: Item[], afterCurrent = false) {
    // If the host only appended items, keep the position even at the old loop boundary.
    const resume =
      afterCurrent &&
      this.active &&
      this.current >= 0 &&
      this.items.every((v, i) => items[i] === v);
    const nextPage = resume ? this.cursor || this.pages.length : 0;
    this.items = items.slice();
    this.pages = [];
    items.forEach((item, index) => {
      if (typeof item === 'string')
        textPages(item).forEach((page) =>
          this.pages.push({ item: page, index }),
        );
      else this.pages.push({ item, index });
    });
    this.cursor = this.pages.length ? nextPage % this.pages.length : 0;
    if (!resume) this.current = -1;
    this.active = this.pages.length > 0;
  }
  next() {
    if (!this.active) return;
    const page = this.pages[this.cursor];
    this.current = page.index;
    this.cursor = (this.cursor + 1) % this.pages.length;
    return page.item;
  }
  stop() {
    this.active = false;
    this.current = -1;
  }
}
