import { useCallback, useEffect, useRef, useState } from "react";
import { travelPreviewContent as copy } from "../data/travelPreviewContent";
import { HainanCaption } from "./journey/HainanCaption";
import { preloadJourneyExperience, shoreUrl } from "../utils/preloadJourney";
import { JourneySession } from "./journey/JourneySession";
import { Chapter } from "./Chapter";
import { sunriseStyle } from "./journey/sunrise";
import "../styles/travel-preview.css";
import "../styles/phone-globe.css";

export function JourneyPreview({ phone = false }: { phone?: boolean }) {
  const dock = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [started, setStarted] = useState(false);
  const goHome = useCallback(() => {
    if (location.hash === "#home") window.scrollTo({ top: 0, behavior: "instant" });
    else location.hash = "home";
    document.querySelector<HTMLElement>(".mast .identity")?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const stage = dock.current!;
    // A continuous phone page can show less than a whole directory at once.
    // Mount just ahead of the viewport without downloading the ascent film.
    if (phone) {
      if (typeof IntersectionObserver === "undefined") {
        setStarted(true);
        return;
      }
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        setStarted(true);
      }, { rootMargin: "650px 0px" });
      observer.observe(stage);
      return () => observer.disconnect();
    }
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
    const start = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.intersectionRatio >= .72)) return;
      start.disconnect();
      setStarted(true);
    }, { threshold: .72 });
    preload.observe(stage);
    start.observe(stage);
    // A direct jump past the coast still needs the globe on the way back.
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.querySelectorAll("#sports, #contact").forEach(section => start.observe(section));
    }
    return () => { preload.disconnect(); start.disconnect(); };
  }, [phone]);

  if (phone) return (
    <section className="reel-step" data-scene="travel" id="interests" aria-label={copy.heading}>
      <div className="phone-coast">
        <span className="shore-stop" id="hainan" aria-hidden="true" />
        <div className="phone-coast-stage">
          <Chapter name="travel" />
          <figure className="phone-shore" style={sunriseStyle}>
            <img src={shoreUrl} alt="" loading="lazy" decoding="async" />
            <figcaption><HainanCaption /></figcaption>
          </figure>
        </div>
      </div>
      <div className="travel-dock" ref={dock}>
        <span id="globe" aria-hidden="true" />
        {started && <JourneySession phone onClose={goHome} />}
      </div>
    </section>
  );

  return (
    <section className="reel-step" id="hainan" data-scene="travel" aria-label={copy.heading}>
      <span id="interests" className="travel-title-anchor" aria-hidden="true" />
      <span id="globe" aria-hidden="true" />
      <div className="travel-dock" ref={dock} style={sunriseStyle}>
        <div className="reel-plane">
          {near && <img className="travel-shore" src={shoreUrl} alt="" decoding="async" />}
          {started && <JourneySession onClose={goHome} />}
        </div>
      </div>
    </section>
  );
}
