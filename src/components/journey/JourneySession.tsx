import { lazy, Suspense, useCallback, useLayoutEffect, useRef, useState } from "react";
import { siteContent } from "../../config/siteContent";
import { useReducedMotionPreference } from "../../hooks/useReducedMotionPreference";
import { loadJourneyMode } from "../../utils/preloadJourney";
import { defaultTravelView, mountTravelDots, type TravelView } from "../travelDots";
import { JourneyLoadBoundary } from "./JourneyLoadBoundary";
import { JourneyLoadingShell } from "./JourneyLoadingShell";
import { HainanPassage, landingView } from "./HainanPassage";
import { StarBackground } from "./StarBackground";
import "../../styles/journey-directory.css";

export interface Departure {
  pose: TravelView;
  canvas: HTMLCanvasElement;
  bounds: DOMRect;
}

type Phase = "flying" | "approaching" | "aligned" | "finished";

// Sample one curved dolly move for the compositor. Translation and magnification
// share the same tangent, even if loading the WebGL scene occupies the main thread.
function flightPath(target: DOMRect, start?: DOMRect) {
  const x = start ? start.x + start.width / 2 - target.x - target.width / 2 : 0;
  const y = start ? start.y + start.height / 2 - target.y - target.height / 2 : 0;
  const size = start ? start.width / target.width : .78;
  const distance = Math.hypot(x, y);
  const bend = Math.min(.068, 34 / Math.max(1, distance));
  const duration = start ? 715 + Math.min(305, distance * .42) : 710;
  const frames = Array.from({ length: 49 }, (_, i) => {
    const t = i / 48;
    // Short acceleration, long deceleration; zero velocity and acceleration on arrival.
    const u = t * t * (6 - 8 * t + 3 * t * t);
    const arc = 4 * u * (1 - u);
    const dx = x * (1 - u) + y * bend * arc;
    const dy = y * (1 - u) - x * bend * arc;
    const scale = size + (1 - size) * (u + .055 * arc);
    return {
      transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`,
      opacity: start ? 1 : 1 - (1 - u) ** 2,
    };
  });
  return { duration, frames };
}

// This layer lives outside Suspense: the button's last frame can move while
// the interactive atlas is still loading, without a second globe or spinner.
function Passage({ departure, onPhase }: {
  departure?: Departure;
  onPhase: (phase: Phase) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = canvas.current;
    const layer = el?.parentElement;
    if (!el || !layer) return;
    const { frames, duration } = flightPath(el.getBoundingClientRect(), departure?.bounds);
    if (departure) {
      el.width = departure.canvas.width;
      el.height = departure.canvas.height;
      el.getContext("2d")?.drawImage(departure.canvas, 0, 0);
    }
    const dots = mountTravelDots(el, () => departure?.pose ?? defaultTravelView);
    const flight = layer.animate(frames, { duration });
    // The index rule and title can lead the camera by a beat, never its hit targets.
    const approach = window.setTimeout(() => onPhase("approaching"), duration * .73);
    flight.onfinish = () => {
      window.clearTimeout(approach);
      onPhase("aligned");
    };
    return () => {
      window.clearTimeout(approach);
      flight.onfinish = null;
      flight.cancel();
      dots.dispose();
    };
  }, [departure, onPhase]);

  return (
    <div className="journey-passage" aria-hidden="true"
      onAnimationEnd={event => { if (event.animationName === "dot-handoff") onPhase("finished"); }}>
      <canvas ref={canvas} width="680" height="680" />
    </div>
  );
}

let visitedAtlas = false;

export function JourneySession({ departure, onClose }: { departure?: Departure; onClose: () => void }) {
  const [Journey, setJourney] = useState(() => lazy(loadJourneyMode));
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<Phase>("flying");
  const reduced = useReducedMotionPreference();
  const [firstVisit] = useState(() => !visitedAtlas && !reduced);
  const cinematic = firstVisit && !reduced && phase !== "finished";
  const finish = useCallback(() => {
    visitedAtlas = true;
    setPhase("finished");
  }, []);
  const onReady = useCallback(() => setReady(true), []);
  const leading = !ready || phase === "flying" || phase === "approaching";

  return (
    <div className="journey-mode" role="dialog" aria-modal="true" aria-label={siteContent.journeyMode.ariaLabel}
      data-ready={ready}
      data-leading={!reduced && leading && phase !== "finished" ? (ready ? phase : "flying") : undefined}
      onPointerDownCapture={event => {
        if (cinematic && (event.target as Element).closest(".travel-globe")) finish();
      }}
      onWheelCapture={cinematic ? finish : undefined}>
      <StarBackground />
      <JourneyLoadBoundary onClose={onClose} onRetry={() => setJourney(lazy(loadJourneyMode))}>
        {cinematic && <HainanPassage departure={departure} ready={ready} finish={finish} />}
        {!firstVisit && !reduced && phase !== "finished" && <Passage departure={departure} onPhase={setPhase} />}
        <Suspense fallback={<JourneyLoadingShell onClose={onClose} />}>
          <Journey onClose={onClose} initialView={firstVisit ? landingView : departure?.pose} onReady={onReady} />
        </Suspense>
      </JourneyLoadBoundary>
    </div>
  );
}
