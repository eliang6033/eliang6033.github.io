// Observe the dock rather than the moving globe so the live renderer sleeps
// outside the chapter. The Hainan shot is drawn separately on scroll only.
export function observePlayback(element: HTMLElement, play: (visible: boolean) => void) {
  const phone = !!element.closest("#site[data-phone]");
  const dock = phone ? element : element.closest(".travel-dock") ?? element;
  const threshold = phone ? .01 : .55;
  let inView = true;
  const sync = () => play(inView && !document.hidden);
  const observer = typeof IntersectionObserver === "undefined" ? null :
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= threshold;
      sync();
    }, { threshold });
  observer?.observe(dock);
  document.addEventListener("visibilitychange", sync);
  sync();
  return () => {
    observer?.disconnect();
    document.removeEventListener("visibilitychange", sync);
  };
}
