type Cut = { name: string; start: number; end: number };
type Shot = { start: number; end: number; duration: number };

// One gesture plays one shot. Extra reading stops keep tall sections (including
// expanded author lists) reachable without tying playback to swipe velocity.
const timings: Record<string, number> = {
  publications: 3750, experience: 2450, travel: 3400, contact: 2500,
};

function shots(cuts: Cut[], viewport: number) {
  const result: Shot[] = [];
  let start = 0;
  const append = (to: number, duration: number) => {
    const end = Math.round(to);
    if (end - start < 2) return;
    result.push({ start, end, duration });
    start = end;
  };
  const readTo = (end: number) => {
    const distance = end - start;
    if (distance <= 1) return;
    const pages = Math.ceil(distance / (viewport * .8));
    const step = distance / pages;
    const origin = start;
    for (let page = 1; page <= pages; page++) {
      append(origin + page * step, Math.max(300, 820 * step / viewport));
    }
  };
  for (const cut of cuts) {
    if (cut.name === "contact") append(cut.start, 3800); // Hainan to the live globe
    else readTo(cut.start);
    append(cut.end, timings[cut.name]);
  }
  readTo(document.documentElement.scrollHeight - innerHeight);
  return result;
}

export function mobilePlayback(root: HTMLElement, cuts: () => Cut[], paint: () => void) {
  const phone = matchMedia("screen and (pointer: coarse) and (max-width: 720px), screen and (pointer: coarse) and (max-width: 960px) and (max-height: 500px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let listeners: AbortController | undefined;
  let frame = 0, direction = 0, position = 0, previous = 0;
  let shot: Shot | undefined;
  let gesture: { x: number; y: number; direction: number; globe: boolean } | undefined;

  function stop() {
    cancelAnimationFrame(frame);
    shot = undefined;
    gesture = undefined;
  }

  function tick(now: number) {
    if (!shot) return;
    // A regional flight pins the dock, even if tapped during a shot.
    if (root.querySelector(".china-regional-stage")) return stop();
    // A stalled frame must not cause the next frame to skip the title.
    const dt = Math.min(34, Math.max(0, now - previous));
    previous = now;
    position = Math.max(0, Math.min(1, position + direction * dt / shot.duration));
    const top = shot.start + (shot.end - shot.start) * position;
    window.scrollTo({ top, behavior: "instant" });
    paint();
    if (position === (direction > 0 ? 1 : 0)) shot = undefined;
    else frame = requestAnimationFrame(tick);
  }

  function play(sign: number) {
    direction = sign;
    if (shot) return; // Reverse the current clock, never queue additional shots.
    const y = window.scrollY;
    const timeline = shots(cuts(), Math.max(1, innerHeight - root.querySelector("header")!.offsetHeight));
    shot = timeline.find(s => sign > 0 ? y >= s.start - 1 && y < s.end - 1
      : y > s.start + 1 && y <= s.end + 1);
    if (!shot) return;
    position = (y - shot.start) / (shot.end - shot.start);
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function begin(event: TouchEvent) {
    gesture = undefined;
    if (event.touches.length !== 1 || (window.visualViewport?.scale ?? 1) > 1.01) {
      stop();
      return;
    }
    const el = event.target;
    if (!(el instanceof Element) || root.inert || el.closest(
      'dialog, input, textarea, select, #menu-links, .journey-directory__scroll'
    ) || root.querySelector('#menu[aria-expanded="true"], .china-regional-stage')) return;
    const touch = event.touches[0];
    gesture = { x: touch.clientX, y: touch.clientY, direction: 0, globe: !!el.closest(".travel-globe") };
  }

  function move(event: TouchEvent) {
    if (!gesture || event.touches.length !== 1) return;
    const touch = event.touches[0];
    const dy = gesture.y - touch.clientY;
    if (gesture.globe && !gesture.direction && Math.abs(touch.clientX - gesture.x) > Math.abs(dy)) {
      gesture = undefined; // Let horizontal drags turn the globe.
      return;
    }
    // Claim the first vertical move, before the browser starts momentum.
    if (!event.cancelable) return;
    event.preventDefault();
    const sign = Math.sign(dy);
    if (gesture.direction === sign) gesture.y = touch.clientY;
    else if (Math.abs(dy) >= (gesture.direction ? 32 : 12)) {
      gesture.y = touch.clientY;
      gesture.direction = sign;
      play(sign);
    }
  }

  function configure() {
    stop();
    listeners?.abort();
    const active = phone.matches && !reduced.matches;
    root.toggleAttribute("data-mobile-reel", active);
    if (!active) return;
    listeners = new AbortController();
    const { signal } = listeners;
    const end = () => { gesture = undefined; };
    root.addEventListener("touchstart", begin, { signal, passive: true });
    root.addEventListener("touchmove", move, { signal, passive: false });
    root.addEventListener("touchend", end, { signal, passive: true });
    root.addEventListener("touchcancel", end, { signal, passive: true });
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
