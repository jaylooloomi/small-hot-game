export const rounds = 10;
export const gap = 2.5;
export const windowSize = 0.5;
export const perfect = 0.18;
export const good = 0.39;

// Each faster segment begins after the previous late-tap window. Integrate
// over the boundaries so frame rate and player input cannot move a beat.
export function arrivalTime(step: number) {
  let seconds = 0;
  for (let i = 0; i < rounds; i++) {
    const length = Math.min(step, gap + (i === 0 ? windowSize : 0));
    seconds += length / (1.45 + 0.12 * i);
    step -= length;
    if (step <= 0) break;
  }
  return seconds;
}

const schedule = Array.from({ length: rounds }, (_, i) => ({
  start: i === 0 ? 0 : i * gap + windowSize,
  time: arrivalTime(i === 0 ? 0 : i * gap + windowSize),
  speed: 1.45 + 0.12 * i,
}));

export function timingZone(distance: number) {
  const error = Math.abs(distance);
  return error <= perfect ? "perfect" : error <= good ? "good" : "miss";
}

// Distance in steps, measured against the next bird to reach the flag.
export class Summit {
  readonly history: {
    score: number;
    zone: ReturnType<typeof timingZone>;
    label: string;
    symbol: string;
    offset: number | null;
  }[] = [];
  elapsed = 0;
  travel = 0;
  private segment = 0;
  distance = gap;
  score = 0;
  streak = 0;
  bestStreak = 0;
  perfects = 0;
  attempts = 0;
  get finished() {
    return this.attempts === rounds;
  }
  advance(seconds: number) {
    if (this.finished) return 0;
    this.elapsed += seconds;
    while (
      this.segment < rounds - 1 &&
      this.elapsed >= schedule[this.segment + 1].time
    )
      this.segment++;
    const { start, time, speed } = schedule[this.segment];
    const next = start + (this.elapsed - time) * speed;
    const steps = next - this.travel;
    this.travel = next;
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
    const offset = tap ? this.distance : null;
    this.distance += gap;
    this.history.push({ score: this.score, zone, label, symbol, offset });
    return { label, points, bullseye, zone, symbol, offset };
  }
}

// Only count taps outside the gold zone. A timeout has no timing direction.
export function coaching(history: Summit["history"]) {
  let early = 0,
    late = 0,
    missed = 0;
  for (const { offset, zone } of history) {
    if (offset === null) missed++;
    else if (zone !== "perfect") {
      if (offset > 0) early++;
      else late++;
    }
  }
  if (missed >= 3 && missed >= Math.max(early, late))
    return `漏了 ${missed} 次，光圈變金色就按空白鍵或點鈴`;
  if (early >= 2 && early > late)
    return `${early} 次偏早，下局等白線再往右一點`;
  if (late >= 2 && late > early) return `${late} 次偏晚，下局白線剛進金色就敲`;
  const perfects = history.length - early - late - missed;
  if (perfects === rounds) return "十次全完美！換人挑戰你的滿分";
  return `下局目標　${perfects + 1} 次完美，瞄準金色中央`;
}
