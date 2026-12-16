// Observe the dock rather than the moving globe so the live renderer sleeps
// outside the chapter. The Hainan shot is drawn separately on scroll only.
export function observePlayback(element: HTMLElement, play: (visible: boolean) => void) {
  const dock = element.closest(".travel-dock") ?? element;
  let inView = true;
  const sync = () => play(inView && !document.hidden);
  const observer = typeof IntersectionObserver === "undefined" ? null :
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .55;
      sync();
    }, { threshold: .55 });
  observer?.observe(dock);
  document.addEventListener("visibilitychange", sync);
  sync();
  return () => {
    observer?.disconnect();
    document.removeEventListener("visibilitychange", sync);
  };
}
