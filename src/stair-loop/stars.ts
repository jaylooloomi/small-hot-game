export const names = [
  "辣椒",
  "薄荷",
  "芋圓",
  "布丁",
  "蜜桃",
  "海鹽",
  "青豆",
  "番茄",
  "抹茶",
  "葡萄",
  "芒果",
  "莓果",
  "藍莓",
  "奇異果",
  "櫻桃",
] as const;
export const colors = [
  0xf33d2d, 0x00887a, 0x9364e4, 0xffae0a, 0xf2639b, 0x317ae2, 0x7cb929,
  0xf06635, 0x489047, 0x734fbc, 0xff8124, 0xd62672, 0x354fa9, 0x75a342,
  0xaf2144,
];
export const hats = ["毛球", "兔耳", "小熊", "嫩芽", "耳罩"];
export const hatFor = (id: number) => id % hats.length;

// Only visible birds enter the draw. Prioritise missing stamps before repeats.
export class StarHunt {
  readonly album = new Set<number>();
  target = -1;
  remaining = 6;
  last = -1;
  constructor(saved: unknown = []) {
    if (Array.isArray(saved))
      for (const id of saved)
        if (Number.isInteger(id) && id >= 0 && id < names.length)
          this.album.add(id);
  }
  advance(dt: number, count: number, random = Math.random) {
    if (this.target >= count) {
      this.target = -1;
      this.remaining = 2;
    }
    this.remaining -= dt;
    if (this.remaining > 0) return;
    if (this.target !== -1) {
      this.target = -1;
      this.remaining = 14 + random() * 12;
      return;
    }
    const ids = Array.from({ length: count }, (_, i) => i);
    const missing = ids.filter((i) => !this.album.has(i));
    const candidates = missing.length ? missing : ids;
    const pool =
      candidates.length > 1
        ? candidates.filter((i) => i !== this.last)
        : candidates;
    this.target = pool[Math.floor(random() * pool.length)];
    this.last = this.target;
    this.remaining = 9;
  }
  catch(id: number) {
    if (id < 0 || this.target !== id) return false;
    this.album.add(id);
    this.target = -1;
    this.remaining = 14 + Math.random() * 12;
    return true;
  }
}
