import { ArrowUpRight, Plane } from "lucide-react";
import { useEffect, useRef } from "react";
import type { PointerEvent } from "react";
import { visitedCountryCodes } from "../data/travel";
import { travelPreviewContent as content } from "../data/travelPreviewContent";
import { defaultTravelView, globeRadiusRatio, mountTravelDots } from "./travelDots";
import type { TravelView } from "./travelDots";
import "../styles/travel-preview.css";

interface JourneyPreviewProps {
  onOpenJourney: (view: TravelView, canvas: HTMLCanvasElement | null) => void;
  onPreloadJourney?: () => void;
}

export function JourneyPreview({ onOpenJourney, onPreloadJourney }: JourneyPreviewProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dots = useRef<ReturnType<typeof mountTravelDots> | null>(null);
  const view = useRef<TravelView>(defaultTravelView);
  const drag = useRef<{ x: number; y: number; id: number; start: TravelView } | null>(null);
  const preventClick = useRef(false);
  const count = `${visitedCountryCodes.length} ${content.countLabel}`;

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    function mount() {
      if (element && !dots.current) dots.current = mountTravelDots(element, () => view.current);
      onPreloadJourney?.();
    }
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer?.disconnect();
      mount();
    }, { rootMargin: "360px 0px" });
    if (observer) observer.observe(element); else mount();
    return () => { observer?.disconnect(); dots.current?.dispose(); dots.current = null; };
  }, [onPreloadJourney]);

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    preventClick.current = false;
    if (event.target !== canvas.current || !canvas.current) return;
    canvas.current.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, id: event.pointerId, start: view.current };
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    const gesture = drag.current;
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    if (!preventClick.current && Math.hypot(dx, dy) < 6) return;
    if (!preventClick.current && event.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) {
      // The first movement chose a page swipe, not a globe rotation.
      preventClick.current = true;
      drag.current = null;
      return;
    }
    preventClick.current = true;
    const scale = 61 / (event.currentTarget.clientWidth * globeRadiusRatio);
    view.current = {
      lat: Math.min(82, Math.max(-82, gesture.start.lat + dy * scale)),
      lng: (((gesture.start.lng - dx * scale) % 360) + 540) % 360 - 180,
    };
    dots.current?.redraw();
  }
  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (event.pointerId === drag.current?.id) drag.current = null;
  }

  return (
    <section className="wrap travel-feature" id="interests" aria-labelledby="interests-heading">
      <h2 id="interests-heading">{content.heading}</h2>
      <button className="travel-feature__door" type="button" aria-haspopup="dialog"
        aria-label={`${content.action}, ${count}`} onPointerDown={start}
        onPointerEnter={onPreloadJourney} onFocus={onPreloadJourney}
        onClick={event => {
          if (event.detail === 0 || !preventClick.current) {
            // Safari doesn't always focus a button on pointer activation.
            event.currentTarget.focus({ preventScroll: true });
            onOpenJourney({ ...view.current }, canvas.current);
          }
          preventClick.current = false;
        }}>
        <span className="travel-feature__copy">
          <span className="travel-feature__title">{content.title}</span>
          <span className="travel-feature__count">{count}</span>
          <span className="travel-feature__action">{content.action}<ArrowUpRight size={17} aria-hidden="true" /></span>
        </span>
        <span className="travel-feature__flight" aria-hidden="true">
          <svg viewBox="0 0 500 72" preserveAspectRatio="none" fill="none" className="travel-feature__route">
            <path d="M5 49C76 64 137 53 186 33S265 7 276 20C288 36 236 54 242 28C247 5 320 13 365 26S448 47 495 22"
              stroke="currentColor" strokeDasharray="3 5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <circle cx="5" cy="49" r="2.7" fill="currentColor" />
          </svg>
          <Plane className="travel-feature__plane" size={22} />
        </span>
        <canvas id="travel-preview" ref={canvas} width={680} height={680} aria-hidden="true" title={content.globeHint}
          onPointerMove={move} onPointerUp={finish} onLostPointerCapture={finish} onPointerCancel={finish} />
      </button>
      <p className="travel-feature__other">{content.other}</p>
    </section>
  );
}
