import { lazy, Suspense, useCallback, useLayoutEffect, useRef, useState } from "react";
import { siteContent } from "../../config/siteContent";
import { travelMapContent } from "../../data/travel";
import { useReducedMotionPreference } from "../../hooks/useReducedMotionPreference";
import { loadJourneyMode } from "../../utils/preloadJourney";
import { JourneyLoadBoundary } from "./JourneyLoadBoundary";
import { JourneyLoadingShell } from "./JourneyLoadingShell";
import { HainanPassage, landingView, type PassageStage } from "./HainanPassage";
import { StarBackground } from "./StarBackground";
import { HomeRoute } from "./HomeRoute";
import "../../styles/journey-directory.css";
import "../../styles/journey-directory-desktop.css";

export function JourneySession({ onClose, phone = false }: { onClose: () => void; phone?: boolean }) {
  const [Journey, setJourney] = useState(() => lazy(loadJourneyMode));
  const [ready, setReady] = useState(false);
  const reduced = useReducedMotionPreference();
  const [stage, setStage] = useState<PassageStage>("shore");
  const [settled, setSettled] = useState(false);
  const [failed, setFailed] = useState(false);
  const skip = useCallback(() => setFailed(true), []);
  const passage = !phone && !reduced && !failed;
  const view = passage ? stage : "globe";
  const onReady = useCallback(() => setReady(true), []);
  const mode = useRef<HTMLDivElement>(null);
  const requestedDirectory = useRef(false);

  // Only activating the keyboard link should move focus. The actual directory
  // stays inert during the shot and may become available after the scroll.
  useLayoutEffect(() => {
    if (view !== "globe" || !requestedDirectory.current) return;
    requestedDirectory.current = false;
    if (document.activeElement !== document.body) return;
    const targets = mode.current?.querySelectorAll<HTMLButtonElement>(".journey-directory button");
    Array.from(targets ?? []).find(button => button.getClientRects().length)
      ?.focus({ preventScroll: true });
  }, [view]);

  return (
    <div ref={mode} className="journey-mode" role="region" aria-label={siteContent.journeyMode.ariaLabel}
      data-ready={ready} data-leading={view === "globe" ? undefined : view}
      data-no-passage={passage ? undefined : ""}>
      <StarBackground phone={phone} />
      <JourneyLoadBoundary onClose={onClose} onRetry={() => setJourney(lazy(loadJourneyMode))}>
        {passage && <HainanPassage ready={ready} onStage={setStage} onSettled={setSettled} onFailure={skip} />}
        {view !== "globe" && (
          <button type="button" className="ascent-forward" onClick={event => {
            requestedDirectory.current = true;
            event.currentTarget.closest(".reel-step")?.scrollIntoView({ block: "end", behavior: "instant" });
          }}>
            {travelMapContent.countryListLabel} <span aria-hidden="true">↓</span>
          </button>
        )}
        <Suspense fallback={<JourneyLoadingShell onClose={onClose} />}>
          <Journey onClose={onClose} phone={phone} settled={ready && (!passage || settled)}
            passageStage={view} initialView={landingView} onReady={onReady} />
        </Suspense>
        {!phone && <HomeRoute />}
      </JourneyLoadBoundary>
    </div>
  );
}
