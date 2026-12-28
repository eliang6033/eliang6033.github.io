import { Map } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { siteContent } from "../../../config/siteContent";
import { usaStates } from "../../../data/usaStates";
import type { USAMapData, USAStateCode } from "../../../types/usaState";
import { USAPlacesList } from "./USAPlacesList";
import { USARegionalMap } from "./USARegionalMap";
import { loadUSAMapData, preloadUSAMapData } from "./loadUSAMap";

interface USARegionalModeProps {
  albumAction?: React.ReactNode;
  selectedStateCode: USAStateCode | null;
  onSelectState: (code: USAStateCode) => void;
}

export { preloadUSAMapData as preloadUSARegionalMode };

export default function USARegionalMode({
  albumAction,
  selectedStateCode,
  onSelectState,
}: USARegionalModeProps) {
  const content = siteContent.usaRegionalMode;
  const [data, setData] = useState<USAMapData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [hoveredStateCode, setHoveredStateCode] =
    useState<USAStateCode | null>(null);

  useEffect(() => {
    let active = true;
    setLoadError(false);
    loadUSAMapData()
      .then((loadedData) => {
        if (active) setData(loadedData);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const retry = useCallback(() => {
    setLoadError(false);
    setLoadAttempt((attempt) => attempt + 1);
  }, []);

  return (
    <section
      className="china-regional-mode usa-regional-mode"
      aria-label={content.ariaLabel}
    >
      <div className="china-regional-mode__header">
        <div>
          <p>{content.eyebrow}</p>
          <h2>{content.title}</h2>
        </div>
      </div>

      <div className="china-regional-mode__layout">
        <div className="china-regional-mode__map-frame">
          {data ? (
            <USARegionalMap
              data={data}
              selectedStateCode={selectedStateCode}
              hoveredStateCode={hoveredStateCode}
              onSelectState={onSelectState}
              onHoverState={setHoveredStateCode}
            />
          ) : (
            <div className="china-regional-loading" role="status">
              <Map aria-hidden="true" size={54} strokeWidth={1.1} />
              <p>{loadError ? content.loadError : content.loading}</p>
              {loadError ? (
                <button type="button" onClick={retry}>
                  {content.retry}
                </button>
              ) : null}
            </div>
          )}
        </div>

        {albumAction}
        <aside className="china-regional-mode__places">
          <p>{siteContent.journeyMode.statesVisited(usaStates.length)}</p>
          <USAPlacesList
            selectedStateCode={selectedStateCode}
            hoveredStateCode={hoveredStateCode}
            onSelectState={onSelectState}
            onHoverState={setHoveredStateCode}
          />
        </aside>
      </div>
    </section>
  );
}
