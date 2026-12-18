// WheelEvent has no device identifier. Only ease discrete notches; once a
// gesture shows continuous input, leave it native through its inertial tail.
export function wheelPlayback(root: HTMLElement, paint: () => void, reduced: MediaQueryList) {
  const listeners = new AbortController();
  const { signal } = listeners;
  let lastWheel = -Infinity, travel = 0, continuous = false;
  let inDirectory = false;
  let frame = 0, start = 0, from = 0, target = 0, written = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function advance(now: number) {
    // Native scrolling, navigation and layout changes take precedence.
    if (Math.abs(scrollY - written) > 1 || root.inert) return stop();
    const t = Math.max(0, Math.min(1, (now - start) / 150));
    window.scrollTo({ top: target + (from - target) * (1 - t) ** 3, behavior: "instant" });
    written = scrollY;
    paint();
    frame = t < 1 ? requestAnimationFrame(advance) : 0;
  }

  function wheel(event: WheelEvent) {
    const directory = event.target instanceof Element && !!event.target.closest(".journey-directory__scroll");
    if (event.timeStamp - lastWheel > 150 || directory !== inDirectory) {
      continuous = false;
      travel = 0;
    }
    inDirectory = directory;
    lastWheel = event.timeStamp;
    const { deltaMode, deltaX, deltaY } = event;
    if (!event.cancelable || event.defaultPrevented || !deltaY || reduced.matches ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || root.inert ||
        root.hasAttribute("data-mobile-reel") || root.querySelector(".china-regional-stage") ||
        (event.target instanceof Element && event.target.closest(
          "dialog, input, textarea, select, #menu-links"
        ))) return stop();

    // Filter touchpad pressure in the nested list too. Real scrolling here
    // stays native; never send a wheel notch over a country to the page tween.
    if (directory) {
      stop();
      if (!deltaMode && Math.abs(deltaX) <= Math.abs(deltaY) && Math.abs(travel) <= 12) {
        travel += deltaY;
        if (Math.abs(travel) <= 12) event.preventDefault();
      }
      return;
    }

    const lines = deltaMode === 1 && Number.isInteger(deltaY);
    const pixels = deltaMode === 0 && (deltaY % 100 === 0 || deltaY % 120 === 0);
    if (deltaX || !(pixels || lines)) continuous = true;
    if (continuous) {
      stop();
      // Ignore tiny pressure jitter at the very start of a trackpad gesture.
      if (!deltaMode && Math.abs(deltaX) <= Math.abs(deltaY) && Math.abs(travel) < 8) {
        travel += deltaY;
        if (Math.abs(travel) < 8) event.preventDefault();
      }
      return;
    }

    event.preventDefault();
    const delta = lines ? deltaY * 34 : deltaY;
    // A second notch adds distance, never another queued animation. Reverse
    // from the actual displayed position, discarding any unfinished travel.
    from = written = scrollY;
    const base = frame && (target - from) * delta > 0 ? target : from;
    target = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, base + delta));
    start = performance.now();
    if (target === from) return stop();
    if (!frame) frame = requestAnimationFrame(advance);
  }

  root.addEventListener("wheel", wheel, { signal, passive: false });
  for (const name of ["pointerdown", "touchstart", "keydown", "hashchange", "resize"]) {
    window.addEventListener(name, stop, { signal, passive: true });
  }
  reduced.addEventListener("change", stop, { signal });
  document.addEventListener("visibilitychange", stop, { signal });
  return () => { stop(); listeners.abort(); };
}
