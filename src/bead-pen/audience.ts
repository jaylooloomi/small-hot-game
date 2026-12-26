import styles from './audience.css?inline';

export interface QuizView {
  message: string;
  labels: string[];
  correct: number;
  progress: number;
}
interface Framing {
  width: number;
  height: number;
  centerY: number;
  unitsPerPixel: number;
}

// Copy the game canvas only. Never clone the host DOM or capture the desktop.
export class Audience {
  private screen?: Window;
  private surface?: CanvasRenderingContext2D;
  private frame?: number;
  private framing?: Framing;
  private quizVisible = false;
  private lastMessage = '';
  private lastLabels = '';
  private lastAnswer = -1;
  constructor(
    private button: HTMLElement,
    private refresh: () => void,
    private tick: () => void,
  ) {
    button.onclick = () => this.toggle();
    window.addEventListener('pagehide', () => this.close());
    document.addEventListener('visibilitychange', () => this.schedule());
  }
  private toggle() {
    if (this.screen && !this.screen.closed) {
      this.close();
      return;
    }
    const screen = window.open('', '_blank', 'popup,width=1152,height=648');
    if (!screen) {
      this.button.textContent = '請允許彈窗';
      window.setTimeout(() => {
        if (!this.screen) this.button.textContent = '觀眾窗';
      }, 3500);
      return;
    }
    const doc = screen.document;
    doc.title = 'DOT CLUB · 觀眾畫面';
    doc.addEventListener('dblclick', () => {
      if (doc.fullscreenElement) void doc.exitFullscreen().catch(() => {});
      else if (doc.fullscreenEnabled)
        void doc.documentElement.requestFullscreen().catch(() => {});
    });
    doc.documentElement.lang = 'zh-Hant';
    const style = doc.createElement('style');
    style.textContent = styles;
    doc.head.append(style);
    doc.body.innerHTML =
      '<main><canvas aria-label="磁力排珠筆"></canvas></main><section hidden><div id="prompt"></div><div id="track"><div></div></div><div id="options"><span></span><span></span><span></span></div></section>';
    const surface = doc.querySelector('canvas')!.getContext('2d');
    if (!surface) {
      screen.close();
      return;
    }
    this.surface = surface;
    this.screen = screen;
    this.lastAnswer = -1;
    this.quizVisible = false;
    this.lastLabels = this.lastMessage = '';
    this.button.textContent = '關觀眾窗';
    this.button.classList.add('active');
    screen.addEventListener(
      'pagehide',
      () => {
        if (this.screen === screen) this.release();
      },
      { once: true },
    );
    screen.addEventListener('resize', () => this.layout());
    doc.addEventListener('visibilitychange', () => this.schedule());
    this.schedule();
    this.refresh();
  }
  private close() {
    const screen = this.screen;
    this.release();
    screen?.close();
  }
  private release() {
    if (this.frame !== undefined) this.screen?.cancelAnimationFrame(this.frame);
    this.frame = undefined;
    this.screen = undefined;
    this.surface = undefined;
    this.button.textContent = '觀眾窗';
    this.button.classList.remove('active');
  }
  // When the host minimises its controls use the visible window's animation clock.
  private schedule() {
    const screen = this.screen;
    if (!screen || screen.closed) return;
    if (this.frame !== undefined) screen.cancelAnimationFrame(this.frame);
    this.frame = undefined;
    if (document.hidden && !screen.document.hidden) {
      const loop = () => {
        if (
          this.screen !== screen ||
          !document.hidden ||
          screen.document.hidden
        )
          return;
        this.tick();
        this.frame = screen.requestAnimationFrame(loop);
      };
      this.frame = screen.requestAnimationFrame(loop);
    }
  }
  fit(framing: Framing) {
    this.framing = framing;
    this.layout();
  }
  private layout() {
    const screen = this.screen,
      f = this.framing;
    if (!screen || screen.closed || !this.surface || !f) return;
    const main = screen.document.querySelector('main')!;
    const scale =
      Math.min(main.clientWidth / 39, main.clientHeight / 25) * f.unitsPerPixel;
    const style = this.surface.canvas.style;
    style.width = f.width * scale + 'px';
    style.height = f.height * scale + 'px';
    style.left = (main.clientWidth - f.width * scale) / 2 + 'px';
    style.top = main.clientHeight / 2 - f.centerY * scale + 'px';
  }
  get open() {
    return !!this.screen && !this.screen.closed;
  }
  paint(source: HTMLCanvasElement, quiz?: QuizView) {
    const screen = this.screen;
    if (!screen || !this.surface) return;
    if (screen.closed) {
      this.release();
      return;
    }
    const doc = screen.document;
    const output = this.surface.canvas;
    if (output.width !== source.width || output.height !== source.height) {
      output.width = source.width;
      output.height = source.height;
    }
    this.surface.globalCompositeOperation = 'copy';
    this.surface.drawImage(source, 0, 0);
    let resized = false;
    if (this.quizVisible !== !!quiz) {
      this.quizVisible = !!quiz;
      doc.querySelector('section')!.hidden = !quiz;
      doc.body.classList.toggle('quiz', !!quiz);
      resized = true;
    }
    if (!quiz) {
      if (resized) this.layout();
      return;
    }
    if (this.lastMessage !== quiz.message) {
      resized = true;
      this.lastMessage = quiz.message;
      doc.getElementById('prompt')!.textContent = quiz.message;
    }
    const key = quiz.labels.join('|');
    if (this.lastLabels !== key || this.lastAnswer !== quiz.correct) {
      resized = true;
      this.lastLabels = key;
      this.lastAnswer = quiz.correct;
      doc.querySelectorAll('#options span').forEach((option, i) => {
        option.textContent = quiz.labels[i];
        option.classList.toggle('correct', i === quiz.correct);
      });
    }
    if (resized) this.layout();
    doc.querySelector<HTMLElement>('#track div')!.style.transform =
      'scaleX(' + quiz.progress + ')';
  }
}
