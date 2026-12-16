import { lazy, Suspense, useCallback, useState } from "react";
import { siteContent } from "../../config/siteContent";
import { useReducedMotionPreference } from "../../hooks/useReducedMotionPreference";
import { loadJourneyMode } from "../../utils/preloadJourney";
import { JourneyLoadBoundary } from "./JourneyLoadBoundary";
import { JourneyLoadingShell } from "./JourneyLoadingShell";
import { HainanPassage, landingView, type PassageStage } from "./HainanPassage";
import { StarBackground } from "./StarBackground";
import "../../styles/journey-directory.css";

export function JourneySession({ onClose, onReplay }: { onClose: () => void; onReplay: () => void }) {
  const [Journey, setJourney] = useState(() => lazy(loadJourneyMode));
  const [ready, setReady] = useState(false);
  const reduced = useReducedMotionPreference();
  const [stage, setStage] = useState<PassageStage>("shore");
  const [failed, setFailed] = useState(false);
  const skip = useCallback(() => setFailed(true), []);
  const passage = !reduced && !failed;
  const view = passage ? stage : "globe";
  const onReady = useCallback(() => setReady(true), []);

  return (
    <div className="journey-mode" role="region" aria-label={siteContent.journeyMode.ariaLabel}
      data-ready={ready} data-leading={view === "globe" ? undefined : view}
      data-no-passage={passage ? undefined : ""}>
      <StarBackground />
      <JourneyLoadBoundary onClose={onClose} onRetry={() => setJourney(lazy(loadJourneyMode))}>
        {passage && <HainanPassage ready={ready} onStage={setStage} onFailure={skip} />}
        <Suspense fallback={<JourneyLoadingShell onClose={onClose} />}>
          <Journey onClose={onClose} onReplay={passage ? onReplay : undefined}
            passageStage={view} initialView={landingView} onReady={onReady} />
        </Suspense>
      </JourneyLoadBoundary>
    </div>
  );
}
