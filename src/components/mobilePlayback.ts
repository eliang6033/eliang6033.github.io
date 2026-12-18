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
    dragging: boolean; globe: boolean; edge?: ListEdge;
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

    // Follow ordinary drags 1:1. Cap a flick at 5% of a screen per frame
    // and discard excess travel rather than playing it after the finger stops.
    const dt = Math.min(1000 / 60, Math.max(0, now - gesture.last));
    const limit = innerHeight * .003 * dt;
    const distance = gesture.y - gesture.nextY;
    gesture.y = gesture.nextY;
    gesture.last = now;
    if (!distance) return;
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
    const list = el.closest(".journey-directory__scroll");
    let edge: ListEdge | undefined;
    if (list) {
      const bottom = list.scrollHeight - list.clientHeight;
      if (bottom > 1) {
        if (list.scrollTop <= 1) edge = "top";
        else if (list.scrollTop >= bottom - 1) edge = "bottom";
        else return;
      }
    }
    const touch = event.touches[0];
    gesture = {
      x: touch.clientX, y: touch.clientY, nextY: touch.clientY, last: performance.now(),
      dragging: false, globe: !!el.closest(".travel-globe"), edge,
    };
  }

  function move(event: TouchEvent) {
    if (!gesture) return;
    if (event.touches.length !== 1 || !event.cancelable) return stop();
    const touch = event.touches[0];
    const dy = gesture.y - touch.clientY;
    if (gesture.edge) {
      // Decide before canceling any movement so inward swipes stay native.
      if (!dy) return;
      if (gesture.edge === "top" ? dy > 0 : dy < 0) return stop();
      gesture.edge = undefined;
    }
    const tolerance = 2;
    if (!gesture.dragging) {
      const intent = gesture.globe ? touchIntent(touch.clientX - gesture.x, dy) : undefined;
      if (intent === "rotate") return stop();
      // Block native momentum even during the quiet lead-in. Discard that
      // distance so crossing the threshold doesn't jump the reel forward.
      event.preventDefault();
      if (Math.abs(dy) <= touchSlop) return;
      gesture.dragging = true;
      gesture.y -= Math.sign(dy) * (touchSlop - tolerance);
      gesture.nextY = gesture.y;
    } else event.preventDefault();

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
