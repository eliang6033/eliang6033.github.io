import { lazy, Suspense, useCallback, useState } from "react";
import { siteContent } from "../../config/siteContent";
import { useReducedMotionPreference } from "../../hooks/useReducedMotionPreference";
import { loadJourneyMode } from "../../utils/preloadJourney";
import type { TravelView } from "../travelDots";
import { JourneyLoadBoundary } from "./JourneyLoadBoundary";
import { JourneyLoadingShell } from "./JourneyLoadingShell";
import { HainanPassage, landingView } from "./HainanPassage";
import { StarBackground } from "./StarBackground";
import "../../styles/journey-directory.css";

export function JourneySession({ departure, onClose }: { departure?: TravelView; onClose: () => void }) {
  const [Journey, setJourney] = useState(() => lazy(loadJourneyMode));
  const [ready, setReady] = useState(false);
  const reduced = useReducedMotionPreference();
  // A new trip always starts at the shore, even when the atlas is cached.
  const [playing, setPlaying] = useState(!reduced);
  const finish = useCallback(() => setPlaying(false), []);
  const onReady = useCallback(() => setReady(true), []);

  return (
    <div className="journey-mode" role="dialog" aria-modal="true" aria-label={siteContent.journeyMode.ariaLabel}
      data-ready={ready} data-leading={playing ? "flying" : undefined}>
      <StarBackground />
      <JourneyLoadBoundary onClose={onClose} onRetry={() => setJourney(lazy(loadJourneyMode))}>
        {playing && <HainanPassage ready={ready} finish={finish} />}
        <Suspense fallback={<JourneyLoadingShell onClose={onClose} />}>
          <Journey onClose={onClose} initialView={reduced ? departure : landingView} onReady={onReady} />
        </Suspense>
      </JourneyLoadBoundary>
    </div>
  );
}
