import { phoneScroll } from "./phoneScroll";

type Shot = { from: number; to: number; ms: number; hold: number };
type Playhead = { elapsed: number; first: number; last: number; duration: number; pauseAt: number; pause: number };

export function phoneCuts(root: HTMLElement, reduced: MediaQueryList, queue: () => void) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const paper = root.querySelector<HTMLElement>("#research")!;
  const gap = root.querySelector<HTMLElement>(".chapter--publications")!;
  const coast = root.querySelector<HTMLElement>(".phone-coast")!;
  const stage = root.querySelector<HTMLElement>(".phone-coast-stage")!;
  let hash = location.hash;
  let film: Playhead | undefined;
  let remaining = 0;
  let lastTime = 0;

  const enabled = () => !root.inert && !reduced.matches && (window.visualViewport?.scale ?? 1) <= 1.01;
  const gestures = phoneScroll(root, signal, enabled, () => !!film, distance => {
    // Discard old momentum on reversal. Bound the queue as well as the
    // velocity, so a burst of swipes can never run away through the site.
    if (distance * remaining < 0) remaining = 0;
    const limit = innerHeight * .95;
    remaining = Math.max(-limit, Math.min(limit, remaining + distance));
    queue();
  }, () => { remaining = 0; });

  function finish() {
    film = undefined;
    document.documentElement.removeAttribute("data-phone-cut");
  }

  function clear() {
    hash = location.hash;
    remaining = lastTime = 0;
    gestures.reset();
    if (film) finish();
  }

  function shots(y: number, mast: number): Shot[] {
    const span = gap.getBoundingClientRect().height;
    if (!span) return [];
    const papers = y + paper.getBoundingClientRect().top;
    const coastBox = coast.getBoundingClientRect();
    const shore = y + coastBox.top - mast;
    // Short phones have a little more text to read before the first shot.
    return [
      { from: Math.max(0, papers - span - span / .34), to: papers - mast, ms: 1660, hold: .365 },
      { from: shore, to: shore + coastBox.height - stage.offsetHeight, ms: 1350, hold: .045 },
    ];
  }

  function start(shot: Shot, first: number, forward: boolean) {
    const { from, to, ms, hold } = shot;
    const last = forward ? to : from;
    const pauseAt = (from + (to - from) * hold - first) / (last - first);
    // A tab restored midway through a shot has only part of its track left.
    // Keep its travel speed, not an entire shot's runtime for a few pixels.
    const duration = ms * Math.abs(last - first) / (to - from);
    film = { elapsed: 0, first, last, duration, pauseAt, pause: forward && pauseAt > 0 ? 230 : 0 };
    remaining = 0;
    gestures.consume();
    document.documentElement.setAttribute("data-phone-cut", "");
  }

  function play(dt: number, shot: Playhead) {
    shot.elapsed += dt;
    const { elapsed, first, last, duration, pauseAt, pause } = shot;
    const rest = Math.min(pause, Math.max(0, elapsed - duration * pauseAt));
    const t = Math.min(1, (elapsed - rest) / duration);
    // Most easing lives in the lettering. Ramp just the first and last tenth.
    const u = t < .1 ? t * t / .18 : t > .9 ? 1 - (1 - t) ** 2 / .18 : (t - .05) / .9;
    window.scrollTo({ top: first + (last - first) * u, behavior: "instant" });
    if (t >= 1) finish();
  }

  // Step up to the exact cut boundary, never jump to it after the browser
  // has already scrolled past it. Paint both reels in this same frame.
  function read(dt: number, mast: number) {
    const y = scrollY;
    const forward = remaining > 0;
    const distance = Math.abs(remaining);
    const screen = innerHeight * dt / 1000;
    const step = Math.min(distance, 1.8 * screen, Math.max(.3 * screen, distance * (1 - Math.exp(-dt / 85))));
    const end = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    let next = Math.min(end, Math.max(0, y + Math.sign(remaining) * step));
    for (const shot of shots(y, mast)) {
      const { from, to } = shot;
      if (to - from < 32 || (forward ? y >= to - 2 || next < from : y <= from + 2 || next > to)) continue;
      next = forward ? Math.max(y, from) : Math.min(y, to);
      start(shot, next, forward);
      break;
    }
    window.scrollTo({ top: next, behavior: "instant" });
    if (film || next <= 0 || next >= end || step >= distance) remaining = 0;
    else remaining -= Math.sign(remaining) * step;
  }

  function advance(now: number, mast: number) {
    if (hash !== location.hash || !enabled()) clear();
    // Start conservatively until a second frame establishes the refresh rate.
    const dt = lastTime ? Math.min(34, Math.max(0, now - lastTime)) : 1000 / 120;
    if (film) play(dt, film);
    else if (remaining) read(dt, mast);
    const busy = !!film || !!remaining;
    lastTime = busy ? now : 0;
    return busy;
  }

  // Explicit navigation, zoom and accessibility settings take priority.
  root.addEventListener("touchstart", event => {
    if (event.touches.length > 1) clear();
  }, { passive: true, signal });
  root.addEventListener("click", event => {
    if (event.target instanceof Element && event.target.closest("a,button:not(#menu),summary,[role=button]")) clear();
  }, { capture: true, signal });
  root.addEventListener("focusin", event => {
    if (event.target instanceof Element && event.target.matches(":focus-visible")) clear();
  }, { signal });
  for (const name of ["keydown", "hashchange", "pagehide", "orientationchange"]) {
    window.addEventListener(name, clear, { signal });
  }
  let width = innerWidth;
  window.addEventListener("resize", () => {
    if (width !== innerWidth) clear();
    width = innerWidth;
  }, { passive: true, signal });
  reduced.addEventListener("change", clear, { signal });
  return { advance, dispose() { clear(); listeners.abort(); } };
}
