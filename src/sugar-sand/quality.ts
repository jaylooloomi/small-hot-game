// Adapt only the WebGL back buffer. Physics, pointer coordinates and scoring
// always use the same grid. Leave headroom before raising resolution again.
export class Resolution {
  private maximum = 1;
  private frames = 0;
  private seconds = 0;
  private fastWindows = 0;
  size = 1;

  reset(width: number, pixelRatio: number) {
    this.maximum = Math.max(1, Math.min(1800, Math.ceil(width * pixelRatio)));
    this.size = this.maximum;
    this.skip();
  }

  skip() {
    this.frames = this.seconds = this.fastWindows = 0;
  }

  sample(seconds: number) {
    if (seconds <= 0 || seconds > 0.25) {
      this.skip();
      return false;
    }
    this.frames++;
    this.seconds += seconds;
    if (this.seconds < 2) return false;
    const fps = this.frames / this.seconds;
    this.frames = this.seconds = 0;
    const old = this.size;
    this.fastWindows = fps > 54 ? this.fastWindows + 1 : 0;
    if (fps < 29) this.size = Math.max(Math.min(this.maximum, 640), Math.floor(old * 0.8));
    else if (this.fastWindows >= 5) {
      this.size = Math.min(this.maximum, Math.ceil(old * 1.12));
      this.fastWindows = 0;
    }
    return old !== this.size;
  }
}
