export const rounds = 10;
export const gap = 2.5;
export const windowSize = 0.5;
export const perfect = 0.18;
export const good = 0.39;

export function timingZone(distance: number) {
  const error = Math.abs(distance);
  return error <= perfect ? "perfect" : error <= good ? "good" : "miss";
}

// Distance in steps, measured against the next bird to reach the flag.
export class Summit {
  distance = gap;
  score = 0;
  streak = 0;
  bestStreak = 0;
  perfects = 0;
  attempts = 0;
  get finished() {
    return this.attempts === rounds;
  }
  get speed() {
    return 1.45 + 0.12 * this.attempts;
  }
  advance(seconds: number) {
    if (this.finished) return 0;
    const steps = seconds * this.speed;
    this.distance -= steps;
    return steps;
  }
  judge(tap: boolean) {
    if (
      this.finished ||
      (tap && this.distance > 1) ||
      (!tap && this.distance >= -windowSize)
    )
      return;
    const zone = tap ? timingZone(this.distance) : "miss";
    const hit = zone !== "miss";
    const bullseye = zone === "perfect";
    this.attempts++;
    this.streak = hit ? this.streak + 1 : 0;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    if (bullseye) this.perfects++;
    const points = hit ? (bullseye ? 100 : 50) + 10 * (this.streak - 1) : 0;
    this.score += points;
    const label = bullseye
      ? "完美"
      : hit
        ? "命中"
        : this.distance > 0
          ? "太早了"
          : tap
            ? "太晚了"
            : "錯過了";
    const symbol = bullseye
      ? "★"
      : hit
        ? "中"
        : !tap
          ? "漏"
          : this.distance > 0
            ? "早"
            : "晚";
    this.distance += gap;
    return { label, points, bullseye, zone, symbol };
  }
}
