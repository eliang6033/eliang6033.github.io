import { drawTransport } from "./transportArt";

// Once a reel drops through the gate it stays inside the projector. The
// arm is parked in the same pose at either end of the stroke.
const strokeMs = 2610;
const catchPoint = .34;

export function reelChanger(canvas: HTMLCanvasElement, room: HTMLElement, onBusy: (busy: boolean) => void) {
  const ctx = canvas.getContext("2d");
  const keys = Array.from(room.querySelectorAll<HTMLElement>(".sport-item"));
  const motor = matchMedia("(prefers-reduced-motion: reduce)");
  const plate = new Image();
  let frame = 0, last = 0, progress = 0, current = -1, desired = -1, busy = false;
  function draw() {
    if (ctx) drawTransport(ctx, plate, keys[current], progress);
  }
  function clearDrawer() {
    const key = keys[current];
    if (!key) return;
    key.removeAttribute("data-out");
    key.style.removeProperty("--travel");
  }
  function settle() {
    cancelAnimationFrame(frame);
    frame = 0;
    clearDrawer();
    current = desired;
    progress = 0;
    draw();
    if (busy) onBusy(false);
    busy = false;
  }
  function tick(now: number) {
    const dt = Math.min(55, Math.max(0, now - last));
    last = now;
    // An unlatched reel can slide back. Once locked, finish the movement
    // without lighting the screen, then load only the latest selection.
    const withdraw = current !== desired && progress < catchPoint;
    progress += (withdraw ? -1 : 1) * dt / strokeMs;
    if (progress >= 1 && current === desired) return settle();
    if (progress >= 1 || progress <= 0) {
      clearDrawer();
      current = desired;
      progress = 0;
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  plate.onload = draw;
  plate.src = "/hobbies/projector.webp";
  motor.addEventListener("change", settle);
  return {
    sync(index: number) {
      if (desired === index) return;
      desired = index;
      settle();
    },
    select(index: number) {
      if (index === desired) return;
      desired = index;
      if (motor.matches || !ctx) return settle();
      if (busy) return;
      current = desired;
      busy = true;
      onBusy(true);
      last = performance.now();
      frame = requestAnimationFrame(tick);
    },
    dispose() {
      cancelAnimationFrame(frame);
      motor.removeEventListener("change", settle);
      plate.onload = null;
      clearDrawer();
    },
  };
}
