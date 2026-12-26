/** Name plates: a small picture and a name shown above each top, e.g. to say which streamer is which. */
export interface Plate { name: string; img: string }
export type Plates = [Plate, Plate];

const KEY = 'spin_arena_plates';
export const NAME_MAX = 12;
export const FACE_PX = 128;

export function cleanName(v: unknown): string {
  if (typeof v !== 'string') return '';
  // By code point, so an emoji or a rare character is never cut in half.
  return [...v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '')].slice(0, NAME_MAX).join('').trim();
}

/** Only pictures this page made itself are read back from storage. */
export function storedImage(v: unknown): string {
  return typeof v === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '';
}

/** Pictures named in the address must be https. */
export function linkedImage(v: string | null): string {
  if (!v) return '';
  try { const u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
}

export function loadPlates(): Plates {
  let raw: unknown = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* storage blocked or damaged */ }
  const at = (i: number): Plate => {
    const p = Array.isArray(raw) ? (raw[i] as Partial<Plate> | null) : null;
    return { name: cleanName(p?.name), img: storedImage(p?.img) };
  };
  return [at(0), at(1)];
}

export function savePlates(p: Plates): void {
  try {
    if (p.some((x) => x.name || x.img)) localStorage.setItem(KEY, JSON.stringify(p));
    else localStorage.removeItem(KEY);
  } catch { /* storage blocked or full: the plate still works until the page closes */ }
}

/** ?p1name= &p1img= &p2name= &p2img= win over the saved plates and are never saved. */
export function withLink(own: Plates, q: URLSearchParams): Plates {
  return own.map((p, i) => ({
    name: cleanName(q.get(`p${i + 1}name`)) || p.name,
    img: linkedImage(q.get(`p${i + 1}img`)) || p.img,
  })) as Plates;
}

/** Centre-crops to a small square in the browser. The original file goes nowhere and is not kept. */
export async function readPicture(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || FACE_PX;
    const h = img.naturalHeight || FACE_PX;
    const s = Math.min(w, h);
    const c = document.createElement('canvas');
    c.width = c.height = FACE_PX;
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    // Portrait pictures usually have the face in the upper part.
    g.drawImage(img, (w - s) / 2, (h - s) * (h > w ? 0.2 : 0.5), s, s, 0, 0, FACE_PX, FACE_PX);
    return storedImage(c.toDataURL('image/webp', 0.86));
  } finally { URL.revokeObjectURL(url); }
}
