// Touch and pointer events both reach the atlas. Choose the same axis from
// net travel, not from the first (often diagonal) sample of a resting finger.
const touchSlop = 12;
export function touchIntent(dx: number, dy: number) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= touchSlop) return;
  return Math.abs(dx) > Math.abs(dy) ? "rotate" : "scroll";
}

// Let the finger scrub the same scroll-driven reel as desktop. Only real
// touch displacement advances it; there is no momentum or next scene target.
export function mobilePlayback(root: HTMLElement, paint: () => void) {
  const phone = matchMedia("screen and (pointer: coarse) and (max-width: 720px), screen and (pointer: coarse) and (max-width: 960px) and (max-height: 500px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let listeners: AbortController | undefined;
  let frame = 0;
  type ListEdge = "top" | "bottom";
  let gesture: {
    x: number; y: number; nextY: number; last: number;
    dragging: boolean; globe: boolean; list: HTMLElement | null; edge?: ListEdge;
  } | undefined;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    gesture = undefined;
  }

  function applyMove(now: number) {
    frame = 0;
    if (!gesture) return;
    if (root.inert || root.querySelector(".china-regional-stage")) return stop();

    const distance = gesture.y - gesture.nextY;
    gesture.y = gesture.nextY;
    if (!distance) return;
    if (gesture.list) {
      // The list owns this entire drag, even if it reaches an edge.
      const list = gesture.list;
      list.scrollTop = Math.max(0, Math.min(list.scrollHeight - list.clientHeight, list.scrollTop + distance));
      return;
    }
    // Follow ordinary drags 1:1. Cap a flick at 5% of a screen per frame
    // and discard excess travel rather than playing it after the finger stops.
    const dt = Math.min(1000 / 60, Math.max(0, now - gesture.last));
    const limit = innerHeight * .003 * dt;
    gesture.last = now;
    window.scrollBy({ top: Math.max(-limit, Math.min(limit, distance)), behavior: "instant" });
    paint();
  }

  function begin(event: TouchEvent) {
    stop();
    if (event.touches.length !== 1 || (window.visualViewport?.scale ?? 1) > 1.01) return;
    const el = event.target;
    if (!(el instanceof Element) || root.inert || el.closest(
      'dialog, input, textarea, select, #menu-links'
    ) || root.querySelector('#menu[aria-expanded="true"], .china-regional-stage')) return;
    // A swipe that reaches an edge still belongs to the list. Only a new
    // touch starting there can scrub the page, even during elastic overscroll.
    const list = el.closest<HTMLElement>(".journey-directory__scroll");
    const bottom = list ? list.scrollHeight - list.clientHeight : 0;
    let edge: ListEdge | undefined;
    if (list && bottom > 1) {
      if (list.scrollTop <= 1) edge = "top";
      else if (list.scrollTop >= bottom - 1) edge = "bottom";
    }
    const touch = event.touches[0];
    gesture = {
      x: touch.clientX, y: touch.clientY, nextY: touch.clientY, last: performance.now(),
      dragging: false, globe: !!el.closest(".travel-globe"), list: bottom > 1 ? list : null, edge,
    };
  }

  function move(event: TouchEvent) {
    if (!gesture) return;
    if (event.touches.length !== 1 || !event.cancelable) return stop();
    const touch = event.touches[0];
    const dy = gesture.y - touch.clientY;
    const tolerance = 2;
    if (!gesture.dragging) {
      const intent = gesture.globe ? touchIntent(touch.clientX - gesture.x, dy) : undefined;
      if (intent === "rotate") return stop();
      if (Math.abs(dy) <= touchSlop) {
        // The list's touch-action already excludes native panning. Leave a
        // stationary touch alone so it can still activate a country button.
        if (!gesture.list) event.preventDefault();
        return;
      }
      // Only an intentional outward swipe that *started* on an edge can
      // leave the directory. Decide once, after ignoring finger tremor.
      if ((gesture.edge === "top" && dy < 0) || (gesture.edge === "bottom" && dy > 0)) {
        gesture.list = null;
      }
      gesture.dragging = true;
      gesture.y -= Math.sign(dy) * (touchSlop - tolerance);
      gesture.nextY = gesture.y;
    }
    event.preventDefault();

    // Follow the finger just inside a small band. Reversing a pixel or two
    // while reading doesn't move the page, but a slow steady drag still does.
    const drift = gesture.nextY - touch.clientY;
    if (Math.abs(drift) <= tolerance) return;
    gesture.nextY = touch.clientY + Math.sign(drift) * tolerance;
    if (!frame) frame = requestAnimationFrame(applyMove);
  }

  function end() {
    // A quick swipe can end between the last touchmove and its paint.
    if (frame) {
      cancelAnimationFrame(frame);
      applyMove(performance.now());
    }
    stop();
  }

  function configure() {
    stop();
    listeners?.abort();
    const active = phone.matches && !reduced.matches;
    root.toggleAttribute("data-mobile-reel", active);
    if (!active) return;
    listeners = new AbortController();
    const { signal } = listeners;
    root.addEventListener("touchstart", begin, { signal, passive: true });
    root.addEventListener("touchmove", move, { signal, passive: false });
    root.addEventListener("touchend", end, { signal, passive: true });
    root.addEventListener("touchcancel", stop, { signal, passive: true });
    root.addEventListener("click", event => {
      if (event.target instanceof Element && event.target.closest("a,button,summary,[role=button],canvas")) stop();
    }, { signal, capture: true });
    window.addEventListener("keydown", stop, { signal });
    window.addEventListener("wheel", stop, { signal, passive: true });
    window.addEventListener("hashchange", stop, { signal });
    window.addEventListener("orientationchange", stop, { signal });
    document.addEventListener("visibilitychange", stop, { signal });
  }

  configure();
  phone.addEventListener("change", configure);
  reduced.addEventListener("change", configure);
  return () => {
    stop();
    listeners?.abort();
    root.removeAttribute("data-mobile-reel");
    phone.removeEventListener("change", configure);
    reduced.removeEventListener("change", configure);
  };
}
