type Shot = { from: number; to: number; ms: number; hold: number };
type Playhead = { start: number; first: number; last: number; duration: number; pauseAt: number; pause: number };

// Observe the actual scroll displacement. Native momentum and trackpads can
// move the viewport without delivering a matching touchmove or wheel event.
export function phoneCuts(root: HTMLElement, reduced: MediaQueryList, queue: () => void) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const passive = { passive: true, signal };
  const paper = root.querySelector<HTMLElement>("#research")!;
  const gap = root.querySelector<HTMLElement>(".chapter--publications")!;
  const coast = root.querySelector<HTMLElement>(".phone-coast")!;
  const stage = root.querySelector<HTMLElement>(".phone-coast-stage")!;
  let previous: number | undefined;
  let hash = location.hash;
  let film: Playhead | undefined;

  function clear() {
    previous = undefined;
    if (!film) return;
    film = undefined;
    document.documentElement.removeAttribute("data-phone-cut");
  }

  function cross(before: number, now: number, mast: number) {
    const y = scrollY;
    if (y === before || root.inert || reduced.matches || (window.visualViewport?.scale ?? 1) > 1.01) return;
    const span = gap.offsetHeight;
    if (!span) return;
    const papers = y + paper.getBoundingClientRect().top;
    const shore = y + coast.getBoundingClientRect().top - mast;
    // One full reading viewport precedes the 34svh match cut spacer.
    // Any extra lines on a short phone are still scrolled natively.
    const shots: Shot[] = [
      { from: Math.max(0, papers - span - span / .34), to: papers - mast, ms: 1660, hold: .365 },
      { from: shore, to: shore + coast.offsetHeight - stage.offsetHeight, ms: 1350, hold: .045 },
    ];
    const forward = y > before;
    if (!forward) shots.reverse();
    for (const { from, to, ms, hold } of shots) {
      // Ignore rounding, rubber banding and a few pixels of finger drift.
      if (to - from < 32) continue;
      if (forward ? before >= to - 2 || y < from + 14 : before <= from + 2 || y > to - 14) continue;
      if (root.querySelector('dialog[open], #menu[aria-expanded="true"]')) return;
      const first = Math.max(from, Math.min(to, before));
      const last = forward ? to : from;
      const pauseAt = (from + (to - from) * hold - first) / (last - first);
      film = {
        start: now, first, last, pauseAt, duration: ms * Math.abs(last - first) / (to - from),
        pause: forward && pauseAt > 0 ? 230 : 0,
      };
      document.documentElement.setAttribute("data-phone-cut", "");
      break;
    }
  }

  // Drive the same document coordinates the layout and the type masks
  // already use. The forward pass gives the complete sentence a beat.
  function advance(now: number, mast: number) {
    if (hash !== location.hash) clear();
    hash = location.hash;
    if (!film && previous !== undefined) cross(previous, now, mast);
    previous = scrollY;
    if (!film) return false;
    const { start, first, last, duration, pauseAt, pause } = film;
    const elapsed = now - start;
    const rest = Math.min(pause, Math.max(0, elapsed - duration * pauseAt));
    const t = Math.min(1, (elapsed - rest) / duration);
    // Most easing lives in the lettering. Ramp the first and last tenth
    // of the camera move to avoid a hard stop on the first paper.
    const u = t < .1 ? t * t / .18 : t > .9 ? 1 - (1 - t) ** 2 / .18 : (t - .05) / .9;
    window.scrollTo({ top: first + (last - first) * u, behavior: "instant" });
    if (t >= 1) clear();
    previous = scrollY;
    return !!film;
  }

  function interrupt() {
    clear();
    queue();
  }
  root.addEventListener("touchstart", event => {
    if (event.touches.length > 1) interrupt();
  }, passive);
  root.addEventListener("click", event => {
    // Opening then closing the menu shouldn't leave half a word behind it.
    // Following a link, even the current hash, always has priority.
    if (event.target instanceof Element && event.target.closest("a,button:not(#menu),summary,[role=button]")) interrupt();
  }, { capture: true, signal });
  for (const name of ["keydown", "hashchange", "pagehide", "orientationchange"]) {
    window.addEventListener(name, interrupt, { signal });
  }
  let width = innerWidth;
  window.addEventListener("resize", () => {
    if (width !== innerWidth || !gap.offsetHeight) clear();
    width = innerWidth;
  }, passive);
  reduced.addEventListener("change", clear, { signal });
  return { advance, dispose() { clear(); listeners.abort(); } };
}
