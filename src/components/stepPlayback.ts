import { touchIntent } from "./mobilePlayback";

type Range = { from: number; to: number; ms: number };
type Stroke = (delta: number) => void;
const within = (y: number, range: Range) => Math.max(range.from, Math.min(y, range.to));
const threshold = 24;
const directory = ".journey-directory__scroll";

// Only the spaces between reading surfaces are timed. The scroll position
// remains authoritative for anchors, browser history, focus and the atlas.
export function stepPlayback(root: HTMLElement, paint: () => void, reduced: MediaQueryList,
  measure: () => Range[]) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const coarse = matchMedia("(pointer: coarse)");
  let frame = 0, direction = 0, written = 0;
  let wheelStroke: Stroke | undefined, lastWheel = -Infinity;
  let finger: { x: number; y: number; active: boolean; move: Stroke } | undefined;

  function blocked() {
    return reduced.matches || root.inert || (window.visualViewport?.scale ?? 1) > 1.01 ||
      !!root.querySelector('dialog[open], #menu[aria-expanded="true"], .china-regional-stage, .atlas-scene[data-phase]:not([data-phase="globe"])');
  }
  function reserved(target: EventTarget | null) {
    return !(target instanceof Element) || target.closest("dialog, input, textarea, select, [contenteditable=true]");
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = direction = 0;
  }
  function reset() {
    stop();
    finger = wheelStroke = undefined;
  }
  function configure() {
    reset();
    root.toggleAttribute("data-mobile-reel", coarse.matches && !reduced.matches);
  }
  function write(y: number) {
    window.scrollTo({ top: y, behavior: "instant" });
    written = scrollY;
    paint();
  }
  function play(shot: Range, sign: number) {
    stop();
    direction = sign;
    const start = performance.now();
    const first = within(scrollY, shot);
    const last = sign > 0 ? shot.to : shot.from;
    const duration = Math.max(160, shot.ms * Math.abs(last - first) / (shot.to - shot.from));
    written = scrollY;
    function advance(now: number) {
      if (blocked() || Math.abs(scrollY - written) > 1) return stop();
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      // Each shot already eases its own camera. Round off only the ends
      // of the playhead to keep the flying type from speeding up twice.
      const u = t + .24 * t * (1 - t) * (2 * t - 1);
      write(first + (last - first) * u);
      if (t >= 1) stop();
      else frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
  }

  // Bind the *whole gesture* to the surface it began on. Neither reaching
  // a scroll edge nor completing a shot re-arms the gesture.
  function stroke(target: Element): Stroke {
    const list = target.closest<HTMLElement>(directory);
    const high = list ? list.scrollHeight - list.clientHeight : 0;
    const at = list?.scrollTop ?? 0;
    const busy = direction;
    let delta = 0, used = false;
    let read: Range | undefined;
    let inList = false;
    let ranges: Range[] | undefined;
    return distance => {
      if (used) return;
      if (!read && !inList) {
        delta += distance;
        const sign = Math.sign(delta);
        if (list && high > 1 && (sign > 0 ? at < high - 1 : at > 1)) {
          if (Math.abs(delta) <= 12) return;
          inList = true;
          distance = delta - sign * 12;
        } else {
          if (Math.abs(delta) < 9) return;
          ranges ??= measure();
          const current = sign > 0 ? ranges.find(x => x.to > scrollY + 1)
            : [...ranges].reverse().find(x => x.from < scrollY - 1);
          if (!current) return;
          const slop = current.ms ? threshold : 9;
          if (Math.abs(delta) < slop) return;
          if (current.ms || busy) {
            used = true;
            // A deliberate reverse can turn the current shot around, but
            // a second swipe during playback never queues the next shot.
            if (current.ms && sign !== busy) play(current, sign);
            return;
          }
          read = current;
          distance = delta - sign * slop;
        }
      }
      if (list && inList) {
        list.scrollTop = Math.max(0, Math.min(high, list.scrollTop + distance));
      } else if (read) {
        write(within(within(scrollY, read) + distance, read));
      }
    };
  }

  function wheel(event: WheelEvent) {
    const { deltaMode, deltaX, deltaY, target } = event;
    if (!event.cancelable || event.defaultPrevented || !deltaY || event.ctrlKey ||
        event.shiftKey || event.altKey || event.metaKey || blocked() || reserved(target)) return;
    event.preventDefault();
    if (event.timeStamp - lastWheel > 185 || !wheelStroke) {
      // Lock the axis at the start of each gesture, including its tail.
      wheelStroke = Math.abs(deltaX) > Math.abs(deltaY) ? () => {} : stroke(target as Element);
    }
    lastWheel = event.timeStamp;
    wheelStroke(deltaY * (deltaMode === 1 ? 32 : deltaMode === 2 ? innerHeight : 1));
  }

  function begin(event: TouchEvent) {
    finger = undefined;
    if (event.touches.length !== 1 || blocked() || reserved(event.target)) return;
    const point = event.touches[0];
    finger = { x: point.clientX, y: point.clientY, active: false, move: stroke(event.target as Element) };
  }
  function drag(event: TouchEvent) {
    if (!finger) return;
    if (event.touches.length !== 1 || !event.cancelable || blocked()) {
      finger = undefined;
      return;
    }
    const point = event.touches[0];
    const dy = finger.y - point.clientY;
    if (!finger.active) {
      const intent = touchIntent(point.clientX - finger.x, dy);
      if (intent === "rotate") {
        finger = undefined;
        return;
      }
      event.preventDefault();
      if (!intent) return;
      finger.active = true;
    } else event.preventDefault();
    finger.y = point.clientY;
    finger.move(dy);
  }

  configure();
  root.addEventListener("wheel", wheel, { signal, passive: false });
  root.addEventListener("touchstart", begin, { signal, passive: true });
  root.addEventListener("touchmove", drag, { signal, passive: false });
  for (const name of ["touchend", "touchcancel"]) {
    root.addEventListener(name, () => { finger = undefined; }, { signal, passive: true });
  }
  // Even a click on the current hash must supersede a running shot.
  root.addEventListener("click", event => {
    if (event.target instanceof Element && event.target.closest("a, button, summary, [role=button]")) reset();
  }, { signal, capture: true });
  window.addEventListener("keydown", event => {
    if (event.key === " " || event.code === "Space") {
      const { target } = event;
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
          !(target instanceof Element) || reserved(target) || target.closest("button, summary, [role=button], [role=dialog]") ||
          (target instanceof HTMLElement && target.isContentEditable)) return;
      // Consume auto-repeat even if the first shot has already finished.
      if (event.repeat) {
        event.preventDefault();
        return;
      }
      if (blocked()) return;
      event.preventDefault();
      if (direction) return;
      // Discard the tail of a reading gesture without re-arming the wheel.
      finger = undefined;
      wheelStroke = () => {};
      stroke(target)((event.shiftKey ? -1 : 1) * innerHeight * .85);
      return;
    }
    if (["Tab", "PageDown", "PageUp", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) reset();
  }, { signal });
  for (const name of ["hashchange", "orientationchange"]) {
    window.addEventListener(name, reset, { signal });
  }
  // Browser chrome alone can resize the mobile viewport in mid-shot.
  let width = window.innerWidth;
  window.addEventListener("resize", () => {
    if (!coarse.matches || width !== window.innerWidth) reset();
    width = window.innerWidth;
  }, { signal });
  document.addEventListener("visibilitychange", reset, { signal });
  reduced.addEventListener("change", configure, { signal });
  coarse.addEventListener("change", configure, { signal });
  return () => {
    reset();
    listeners.abort();
    root.removeAttribute("data-mobile-reel");
  };
}
