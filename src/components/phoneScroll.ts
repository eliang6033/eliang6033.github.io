import { touchIntent } from "./mobilePlayback";

type Drag = {
  x: number; y: number; time: number; speed: number;
  state: "pending" | "scroll" | "consumed";
};

// The document owns vertical swipes, but not taps, zoom, horizontal controls,
// or the contents of an open sheet. A gesture can only start one shot.
export function phoneScroll(root: HTMLElement, signal: AbortSignal, enabled: () => boolean,
  locked: () => boolean, move: (distance: number) => void, stop: () => void) {
  const passive = { signal, passive: true };
  const active = { signal, passive: false };
  let drag: Drag | undefined;
  let wheelTime = -Infinity;
  let wheelBlocked = false;
  let wheelDelta = 0;

  // Establish the vertical gesture owner before the browser can begin a
  // compositor fling. Give native panning back when the user zooms in.
  const viewport = window.visualViewport;
  function syncZoom() {
    root.toggleAttribute("data-paced", (viewport?.scale ?? 1) <= 1.01);
  }
  syncZoom();
  viewport?.addEventListener?.("resize", syncZoom, passive);
  signal.addEventListener("abort", () => root.removeAttribute("data-paced"));

  function accepts(target: EventTarget | null) {
    return enabled() && target instanceof Element &&
      !target.closest('dialog, #menu-links, input, textarea, select, [contenteditable=true]') &&
      !root.querySelector('dialog[open], #menu[aria-expanded="true"]');
  }

  root.addEventListener("touchstart", event => {
    drag = undefined;
    if (event.touches.length !== 1 || !accepts(event.target)) return;
    const point = event.touches[0];
    stop();
    drag = { x: point.clientX, y: point.clientY, time: event.timeStamp, speed: 0,
      state: locked() ? "consumed" : "pending" };
  }, passive);

  root.addEventListener("touchmove", event => {
    if (!drag || event.touches.length !== 1) return;
    const point = event.touches[0];
    const dy = drag.y - point.clientY;
    const dx = point.clientX - drag.x;
    // Preserve the browser's tap on links and buttons despite slight tremor.
    if (drag.state !== "scroll" && Math.max(Math.abs(dx), Math.abs(dy)) < 5 &&
        event.target instanceof Element && event.target.closest("a,button,summary,[role=button]")) return;
    if (event.cancelable) event.preventDefault();
    if (drag.state === "pending") {
      const axis = touchIntent(dx, dy);
      if (!axis) return;
      if (axis === "rotate") {
        // The globe handles rotation via pointer events. Don't let a
        // diagonal start hand the rest of the swipe to native inertia.
        if (event.target instanceof Element && event.target.closest(".travel-globe")) drag.state = "consumed";
        return;
      }
      drag.state = "scroll";
    }
    if (drag.state === "consumed" || Math.abs(dy) < 1) return;
    const dt = Math.max(8, event.timeStamp - drag.time);
    drag.speed = dy / dt;
    drag.time = event.timeStamp;
    drag.y = point.clientY;
    // Lift slow drags toward a comfortable reading speed, but never
    // amplify a tiny finger adjustment by more than 1.8x.
    const minimum = Math.min(Math.abs(dy) * 1.8, innerHeight * .00024 * Math.min(32, dt));
    move(Math.sign(dy) * Math.max(minimum, Math.abs(dy)));
  }, active);

  root.addEventListener("touchend", event => {
    if (drag?.state === "scroll" && event.timeStamp - drag.time < 70 && Math.abs(drag.speed) > .35) {
      move(Math.sign(drag.speed) * Math.min(innerHeight * .34, (Math.abs(drag.speed) - .35) * 92));
    }
    drag = undefined;
  }, passive);
  root.addEventListener("touchcancel", () => { drag = undefined; }, passive);

  root.addEventListener("wheel", event => {
    if (event.ctrlKey || !event.cancelable || !event.deltaY || !accepts(event.target)) return;
    event.preventDefault();
    if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    if (event.timeStamp - wheelTime > 150) {
      wheelBlocked = false;
      wheelDelta = 0;
    }
    wheelTime = event.timeStamp;
    if (locked()) wheelBlocked = true;
    if (wheelBlocked) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    wheelDelta += event.deltaY * unit;
    if (Math.abs(wheelDelta) < 10) return;
    move(wheelDelta);
    wheelDelta = 0;
  }, active);

  return {
    consume() {
      if (drag) drag.state = "consumed";
      wheelBlocked = true;
    },
    reset() {
      drag = undefined;
      wheelDelta = 0;
      wheelBlocked = false;
    },
  };
}
