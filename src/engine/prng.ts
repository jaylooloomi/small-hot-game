/**
 * Deterministic 32-bit PRNG (Mulberry32) shared between client simulation and server replay verification.
 */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  /** Returns a float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns a float in [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Returns an integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** Quantizes a random duration to multiples of stepMs for exact replay consistency. */
  quantizedRange(minMs: number, maxMs: number, stepMs: number): number {
    const raw = this.range(minMs, maxMs);
    return Math.max(stepMs, Math.round(raw / stepMs) * stepMs);
  }
}

export function generateSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] || 1337;
  }
  return ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1337;
}
