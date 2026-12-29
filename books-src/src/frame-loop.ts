/** Render at full rate during interaction, at a lower rate for decorative motion,
 * and stop entirely when the page is hidden or reduced motion is idle. */
export class FrameLoop {
  private frame = 0;
  private lastRender = 0;
  private activeUntil = 0;
  private visible = true;
  private disposed = false;
  private observer?: IntersectionObserver;
  private render: (timestamp: number) => void;
  private reducedMotion: () => boolean;

  constructor(render: (timestamp: number) => void, reducedMotion: () => boolean, canvas: HTMLCanvasElement) {
    this.render = render;
    this.reducedMotion = reducedMotion;
    document.addEventListener("visibilitychange", this.handleVisibility);
    if (typeof IntersectionObserver !== "undefined") {
      this.observer = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
        if (this.visible) {
          this.invalidate();
        } else {
          cancelAnimationFrame(this.frame);
          this.frame = 0;
        }
      });
      this.observer.observe(canvas);
    }
  }

  invalidate = () => {
    if (this.disposed) return;
    this.activeUntil = performance.now() + 1200;
    this.schedule();
  };

  private schedule() {
    if (!this.disposed && !document.hidden && this.visible && !this.frame) {
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  private tick = (timestamp: number) => {
    this.frame = 0;
    if (this.disposed || document.hidden || !this.visible) return;
    const active = timestamp < this.activeUntil;
    if (active || timestamp - this.lastRender >= 1000 / 30) {
      this.lastRender = timestamp;
      this.render(timestamp);
    }
    if (active || !this.reducedMotion()) this.schedule();
  };

  private handleVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    } else {
      this.invalidate();
    }
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    document.removeEventListener("visibilitychange", this.handleVisibility);
  }
}
