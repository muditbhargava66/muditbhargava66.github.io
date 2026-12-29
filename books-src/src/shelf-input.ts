import type { ShelfMode } from "./ShelfEngine";

type InputActions = {
  mode: () => ShelfMode;
  count: () => number;
  activeIndex: () => number;
  invalidate: () => void;
  wheel: (x: number, y: number) => void;
  drag: (x: number, y: number) => void;
  pointer: (event: PointerEvent) => void;
  hover: () => void;
  clearHover: () => void;
  click: () => void;
  browseBy: (direction: number) => void;
  browseTo: (index: number) => void;
  focus: (index: number) => void;
  returnToShelf: () => void;
  resetFocus: () => void;
};

export class ShelfInput {
  private canvas: HTMLCanvasElement;
  private actions: InputActions;
  private pointerId: number | null = null;
  private startX = 0;
  private lastX = 0;
  private lastY = 0;
  private travel = 0;

  constructor(canvas: HTMLCanvasElement, actions: InputActions) {
    this.canvas = canvas;
    this.actions = actions;
    for (const event of ["wheel", "pointerdown", "pointermove", "pointerup", "pointercancel", "keydown"]) {
      canvas.addEventListener(event, actions.invalidate, { capture: true, passive: true });
    }
    canvas.addEventListener("wheel", this.handleWheel, { passive: false });
    canvas.addEventListener("pointerdown", this.handleDown);
    canvas.addEventListener("pointermove", this.handleMove);
    canvas.addEventListener("pointerup", this.handleUp);
    canvas.addEventListener("pointercancel", this.handleCancel);
    canvas.addEventListener("pointerleave", this.handleLeave);
    canvas.addEventListener("keydown", this.handleKey);
    window.addEventListener("blur", this.handleBlur);
  }

  get isDragging() {
    return this.pointerId !== null;
  }

  private handleWheel = (event: WheelEvent) => {
    if (this.actions.mode() !== "browse") return;
    event.preventDefault();
    this.actions.wheel(event.deltaX, event.deltaY);
  };

  private handleDown = (event: PointerEvent) => {
    if (this.actions.mode() !== "browse") return;
    this.pointerId = event.pointerId;
    this.startX = this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.travel = 0;
    this.canvas.setPointerCapture(event.pointerId);
  };

  private handleMove = (event: PointerEvent) => {
    this.actions.pointer(event);
    if (this.actions.mode() !== "browse") return;
    if (event.pointerId === this.pointerId) {
      const x = event.clientX - this.lastX;
      const y = event.clientY - this.lastY;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      this.travel += Math.abs(x) + Math.abs(y);
      this.actions.drag(x, y);
      this.canvas.classList.add("is-dragging");
    } else if (!this.isDragging) {
      this.actions.hover();
    }
  };

  private handleUp = (event: PointerEvent) => {
    if (event.pointerId !== this.pointerId) return;
    const wasClick = this.travel < 7 && Math.abs(event.clientX - this.startX) < 7;
    this.clearDrag();
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    if (this.actions.mode() === "browse" && wasClick) {
      this.actions.pointer(event);
      this.actions.click();
    }
  };

  private handleCancel = (event: PointerEvent) => {
    if (event.pointerId === this.pointerId) this.clearDrag();
  };

  private handleLeave = () => {
    if (!this.isDragging) {
      this.actions.clearHover();
      this.canvas.style.cursor = "grab";
    }
  };

  private clearDrag = () => {
    this.pointerId = null;
    this.canvas.classList.remove("is-dragging");
  };

  private handleBlur = () => this.clearDrag();

  private handleKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      this.actions.returnToShelf();
      return;
    }
    if ((event.key === "r" || event.key === "R") && this.actions.mode() === "inspect") {
      this.actions.resetFocus();
      return;
    }
    if (this.actions.mode() !== "browse") return;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowLeft":
        event.preventDefault();
        this.actions.browseBy(event.key === "ArrowRight" ? 1 : -1);
        break;
      case "Home":
      case "End":
        event.preventDefault();
        this.actions.browseTo(event.key === "Home" ? 0 : this.actions.count() - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        this.actions.focus(this.actions.activeIndex());
        break;
    }
  };

  dispose() {
    for (const event of ["wheel", "pointerdown", "pointermove", "pointerup", "pointercancel", "keydown"]) {
      this.canvas.removeEventListener(event, this.actions.invalidate, true);
    }
    this.canvas.removeEventListener("wheel", this.handleWheel);
    this.canvas.removeEventListener("pointerdown", this.handleDown);
    this.canvas.removeEventListener("pointermove", this.handleMove);
    this.canvas.removeEventListener("pointerup", this.handleUp);
    this.canvas.removeEventListener("pointercancel", this.handleCancel);
    this.canvas.removeEventListener("pointerleave", this.handleLeave);
    this.canvas.removeEventListener("keydown", this.handleKey);
    window.removeEventListener("blur", this.handleBlur);
    this.clearDrag();
  }
}
