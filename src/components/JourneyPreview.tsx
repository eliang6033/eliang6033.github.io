import { useCallback, useEffect, useRef, useState } from "react";
import { travelPreviewContent as copy } from "../data/travelPreviewContent";
import { preloadJourneyExperience, shoreUrl } from "../utils/preloadJourney";
import { JourneySession } from "./journey/JourneySession";
import "../styles/travel-preview.css";

export function JourneyPreview() {
  const dock = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [started, setStarted] = useState(false);
  const goHome = useCallback(() => {
    if (location.hash === "#home") window.scrollTo({ top: 0, behavior: "instant" });
    else location.hash = "home";
    document.querySelector<HTMLElement>(".mast .identity")?.focus({ preventScroll: true });
  }, []);
  const replayJourney = useCallback(() => {
    document.getElementById("interests")?.scrollIntoView({ behavior: "instant" });
  }, []);

  useEffect(() => {
    const stage = dock.current!;
    function warm() {
      preloadJourneyExperience();
      setNear(true);
    }
    if (typeof IntersectionObserver === "undefined") {
      warm();
      setStarted(true);
      return;
    }
    // Observers only prepare the assets. Scrolling the section is the sole
    // source of progress, including when returning from the end of the page.
    const preload = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      preload.disconnect();
      warm();
    }, { rootMargin: "95% 0px" });
    const start = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .72) return;
      start.disconnect();
      setStarted(true);
    }, { threshold: .72 });
    preload.observe(stage);
    start.observe(stage);
    return () => { preload.disconnect(); start.disconnect(); };
  }, []);

  return (
    <section id="interests" className="reel-step" data-scene="travel" aria-label={copy.heading}>
      <div className="travel-dock" ref={dock}>
        <div className="reel-plane">
          {near && <img className="travel-shore" src={shoreUrl} alt="" decoding="async" />}
          {started && <JourneySession onClose={goHome} onReplay={replayJourney} />}
        </div>
      </div>
    </section>
  );
}
