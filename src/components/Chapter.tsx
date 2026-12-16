import { useLayoutEffect, useRef } from "react";
import { siteContent } from "../config/siteContent";
import "../styles/chapters.css";

const chapters = siteContent.chapters;

// Older browsers scrub the same CSS keyframes with a negative playback delay.
// Modern browsers use a compositor-driven view timeline and no scroll listener.
function syncPlayback(chapter: HTMLElement) {
  const header = document.querySelector<HTMLElement>(".portfolio-root header");
  let frame = 0;
  function update() {
    frame = 0;
    const { top, height } = chapter.getBoundingClientRect();
    if (!height) return;
    const distance = innerHeight + height - (header?.offsetHeight ?? 0);
    const progress = Math.max(0, Math.min(1, (innerHeight - top) / distance));
    chapter.style.setProperty("--seek", `${-progress}s`);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  const observer = new ResizeObserver(schedule);
  observer.observe(document.body);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    observer.disconnect();
  };
}

export function Chapter({ name }: { name: keyof typeof chapters }) {
  const ref = useRef<HTMLDivElement>(null);
  const { lead, emphasis } = chapters[name];
  useLayoutEffect(() => {
    if (ref.current && !CSS.supports("view-timeline-inset: 1px")) {
      return syncPlayback(ref.current);
    }
  }, []);

  return <div className={`chapter chapter--${name}`} ref={ref}>
    <p className="chapter-line">
      <span>{lead}</span>{" "}<i>{emphasis}</i>
    </p>
  </div>;
}
