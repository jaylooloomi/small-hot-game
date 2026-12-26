export const pickSeconds = 8;
export class Prediction {
  pick: number | null = null;
  streak = 0;
  private settled = false;
  reset(rematch: boolean) {
    this.pick = null;
    this.settled = rematch;
  }
  open(time: number) {
    return !this.settled && this.pick === null && time < pickSeconds;
  }
  choose(rider: number, time: number) {
    if (!this.open(time)) return;
    this.pick = rider;
  }
  finish(winner: number) {
    if (this.settled || this.pick === null) return;
    this.settled = true;
    const correct = this.pick === winner;
    this.streak = correct ? this.streak + 1 : 0;
    return { correct, streak: this.streak };
  }
}
