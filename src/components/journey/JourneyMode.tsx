import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight, ChevronDown, X } from "lucide-react";
import { flushSync } from "react-dom";
import {
  Component,
  type ReactNode,
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { siteContent, uiStatusText } from "../../config/siteContent";
import { travelPreviewContent } from "../../data/travelPreviewContent";
import { chinaRegions } from "../../data/chinaRegions";
import { usaStates } from "../../data/usaStates";
import {
  getTravelMapTier,
  travelGroups,
  travelLocationByIsoCode,
  travelLocations,
  travelMapContent,
} from "../../data/travel";
import { useReducedMotionPreference } from "../../hooks/useReducedMotionPreference";
import type { ChinaRegionCode } from "../../types/chinaRegion";
import type { USAStateCode } from "../../types/usaState";
import type {
  IsoAlpha3Code,
  TravelFocusRequest,
  TravelLocation,
} from "../../types/travel";
import { loadTravelGlobe } from "../../utils/preloadJourney";
import { HomeRoute } from "./HomeRoute";
import { useRegionalFlight, type MapPhase } from "./useRegionalFlight";
import { GlobeLoadingState } from "./GlobeLoadingState";
import type { PassageStage } from "./HainanPassage";
import type TravelAlbum from "./TravelAlbum";
import type { PhotoTarget } from "./TravelAlbum";
import { prepareStock, type Stock } from "./frameStock";

const TravelGlobe = lazy(loadTravelGlobe);
const SkyTales = lazy(() => import("./SkyTales").catch(() => ({ default: () => <></> })));
// A missing decorative layer should never send the atlas to its error screen.
const PhoneDepartures = lazy(() => import("./PhoneDepartures").catch(() => ({ default: () => <></> })));
const loadChinaRegionalMode = () => import("./china/ChinaRegionalMode");
const ChinaRegionalMode = lazy(loadChinaRegionalMode);
const loadUSARegionalMode = () => import("./usa/USARegionalMode");
const USARegionalMode = lazy(loadUSARegionalMode);

function regionalMapCode(location: TravelLocation | null) {
  if (location?.isoCode === "CHN") return "CHN";
  if (location?.isoCode === "USA") return "USA";
}

// The directory and the globe share the same two detail-map destinations.
const mapHints = travelLocations.flatMap(location => {
  const country = regionalMapCode(location);
  if (!country) return [];
  const copy = siteContent.journeyMode;
  const label = country === "CHN"
    ? copy.provinceCount(chinaRegions.length)
    : copy.stateCount(usaStates.length);
  return [{ ...location.coordinates, country, label }];
});

function RegionalMapLabel({ location }: { location: TravelLocation }) {
  const hint = mapHints.find(item => item.country === location.isoCode);
  if (!hint) return null;
  return (
    <span className="atlas-map-label">
      {hint.label}<span className="atlas-map-verb"> visited</span> <span aria-hidden="true">›</span>
    </span>
  );
}

// Keep the directory and both regional maps usable if a renderer/chunk cannot initialize.
class GlobeBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

interface JourneyModeProps {
  onClose: () => void;
  phone?: boolean;
  passageStage: PassageStage;
  settled: boolean;
  onReady: () => void;
  initialView?: { lat: number; lng: number };
}

export default memo(function JourneyMode({ onClose, onReady, initialView, passageStage, settled, phone = false }: JourneyModeProps) {
  const content = siteContent.journeyMode;
  const reduceMotion = useReducedMotionPreference();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const directoryRef = useRef<HTMLElement>(null);
  const directoryToggleRef = useRef<HTMLButtonElement>(null);
  const keyboardReturnCountry = useRef<IsoAlpha3Code | null>(null);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [globeFailed, setGlobeFailed] = useState(false);
  const handleFailure = useCallback(() => {
    setGlobeFailed(true);
    onReady();
  }, [onReady]);
  const focusRequestCounterRef = useRef(0);
  const unavailableTimerRef = useRef<number>();
  const [selectedLocation, setSelectedLocation] =
    useState<TravelLocation | null>(null);
  const [focusRequest, setFocusRequest] =
    useState<TravelFocusRequest | null>(null);
  const [unavailableCountry, setUnavailableCountry] = useState<string | null>(
    null,
  );
  const [phase, setPhase] = useState<MapPhase>("globe");
  const country = regionalMapCode(selectedLocation);
  const finish = useCallback((back: boolean) => {
    if (back) setSelectedLocation(null);
    setPhase(back ? "globe" : "map");
  }, []);
  const { root, globeRef } = useRegionalFlight(country, phase, phone || reduceMotion || globeFailed, finish);
  const [albumView, setAlbum] = useState<{ Album: typeof TravelAlbum; stock: Stock }>();
  const [loading, setLoading] = useState<"loading" | "error" | null>(null);
  const [covered, setCovered] = useState(false);
  const [target, setTarget] = useState<PhotoTarget | null>(null);
  const loadTicket = useRef(0);
  useLayoutEffect(() => {
    if (!phone || reduceMotion || country || !root.current || !window.IntersectionObserver) return;
    // The dock is mounted well ahead of the reader. Keep the fan of prints
    // and the school timeline for when they actually enter the viewport.
    const mode = root.current.closest(".journey-mode");
    if (!mode) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.toggleAttribute("data-in-view", entry.isIntersecting);
      }
    });
    const items = mode.querySelectorAll(".home-route, .journey-frames, .star-field");
    for (const item of items) observer.observe(item);
    return () => {
      observer.disconnect();
      for (const item of items) item.removeAttribute("data-in-view");
    };
  }, [phone, reduceMotion, country, root]);
  const albumError = useCallback(() => {
    setAlbum(undefined);
    setCovered(false);
    setLoading("error");
  }, []);
  useEffect(() => {
    setLoading(null);
    return () => { loadTicket.current += 1; };
  }, [passageStage, phase, selectedLocation]);

  async function openAlbum({ currentTarget }: React.MouseEvent<HTMLButtonElement>) {
    const ticket = ++loadTicket.current;
    if (loading === "loading") { setLoading(null); return; }
    setLoading("loading");
    try {
      // The three tiny cover prints are independent of the on-demand album.
      const useLens = !reduceMotion && phase === "globe" && !globeFailed && !!globeRef.current;
      const [album, stock] = await Promise.all([import("./TravelAlbum"), prepareStock(useLens)]);
      if (ticket !== loadTicket.current) return;
      setLoading(null);
      const bounds = currentTarget.getBoundingClientRect();
      if (bounds.top >= innerHeight || bounds.bottom < 1 || document.querySelector("dialog[open]")) return;
      setAlbum({ Album: album.default, stock });
    } catch {
      if (ticket === loadTicket.current) setLoading("error");
    }
  }

  function returnToAtlas(place?: PhotoTarget) {
    if (!place) {
      setCovered(false);
      return;
    }
    // Set the destination while the print is opaque. Reuse the country flight
    // unless the right map is already open, in which case just change its focus.
    keyboardReturnCountry.current = null;
    flushSync(() => {
      setCovered(false);
      setDirectoryOpen(false);
      setUnavailableCountry(null);
      setFocusRequest(null);
      setSelectedChinaRegionCode(place.country === "CHN" ? place.region : null);
      setSelectedUSAStateCode(place.country === "USA" ? place.region : null);
      if (place.region) {
        setTarget(null);
        setSelectedLocation(travelLocationByIsoCode.get(place.country)!);
        if (country !== place.country) setPhase("approach");
      } else {
        finish(true);
        setTarget(place);
      }
    });
    if (place.region) return;
    if (phone) root.current?.closest(".travel-dock")?.scrollIntoView({block:"start", behavior:"instant"});
    globeRef.current?.pointOfView({lat:place.lat, lng:place.lng}, reduceMotion ? 0 : 1320);
  }
  useLayoutEffect(() => {
    if (root.current) root.current.inert = passageStage !== "globe";
  }, [root, passageStage]);
  const [selectedChinaRegionCode, setSelectedChinaRegionCode] =
    useState<ChinaRegionCode | null>(null);
  const [selectedUSAStateCode, setSelectedUSAStateCode] =
    useState<USAStateCode | null>(null);

  useEffect(() => () => window.clearTimeout(unavailableTimerRef.current), []);

  const requestCountryFocus = useCallback((isoCode: IsoAlpha3Code) => {
    focusRequestCounterRef.current += 1;
    setFocusRequest({
      isoCode,
      requestId: focusRequestCounterRef.current,
    });
  }, []);

  const backToGlobe = useCallback(() => {
    setSelectedChinaRegionCode(null);
    setSelectedUSAStateCode(null);
    setPhase("return");
  }, []);

  const handleSelectLocation = useCallback((location: TravelLocation | null) => {
    setTarget(null);
    setDirectoryOpen(false);
    setUnavailableCountry(null);
    if (location && location === selectedLocation && country) {
      backToGlobe();
      return;
    }
    setSelectedLocation(location);
    if (regionalMapCode(location)) {
      setFocusRequest(null);
      setPhase("approach");
    } else {
      setPhase("globe");
      if (location) requestCountryFocus(location.isoCode);
    }
  }, [backToGlobe, country, selectedLocation, requestCountryFocus]);

  // A keyboard choice can replace the focused country button with another view.
  // Return to that country (or its compact menu) after a keyboard selection.
  useEffect(() => {
    const iso = keyboardReturnCountry.current;
    if (!iso) return;
    if (phase !== "globe") {
      closeButtonRef.current?.focus({ preventScroll: true });
      return;
    }

    const row = directoryRef.current?.querySelector<HTMLButtonElement>(`button[data-country="${iso}"]`);
    (row?.getClientRects().length ? row : directoryToggleRef.current)?.focus({ preventScroll: true });
    if (!selectedLocation) keyboardReturnCountry.current = null;
  }, [phase, selectedLocation]);

  useEffect(() => {
    if (!directoryOpen) return;
    const dismissOnOutsidePress = (event: PointerEvent) => {
      if (event.target instanceof Node && !directoryRef.current?.contains(event.target)) {
        setDirectoryOpen(false);
      }
    };
    document.addEventListener("pointerdown", dismissOnOutsidePress);
    return () => document.removeEventListener("pointerdown", dismissOnOutsidePress);
  }, [directoryOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        const bounds = root.current?.getBoundingClientRect();
        if (!bounds || root.current?.inert || root.current?.closest("[data-passing]") ||
          bounds.top > innerHeight / 2 || bounds.bottom < innerHeight / 2 ||
          document.querySelector("dialog[open], #menu[aria-expanded=true]")) return;
        event.preventDefault();
        if (directoryOpen && directoryToggleRef.current?.getClientRects().length) {
          setDirectoryOpen(false);
          directoryToggleRef.current.focus();
          return;
        }
        if (selectedChinaRegionCode) {
          setSelectedChinaRegionCode(null);
          return;
        }
        if (selectedUSAStateCode) {
          setSelectedUSAStateCode(null);
          return;
        }
        if (country) {
          backToGlobe();
          return;
        }
        if (selectedLocation) {
          keyboardReturnCountry.current = selectedLocation.isoCode;
          handleSelectLocation(null);
          return;
        }
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [
    root,
    directoryOpen,
    selectedLocation,
    handleSelectLocation,
    backToGlobe,
    country,
    onClose,
    selectedChinaRegionCode,
    selectedUSAStateCode,
  ]);

  const showUnavailableCountry = useCallback((countryName: string) => {
    window.clearTimeout(unavailableTimerRef.current);
    setUnavailableCountry(countryName);
    unavailableTimerRef.current = window.setTimeout(
      () => setUnavailableCountry(null),
      2400,
    );
  }, []);

  const browsing = passageStage === "globe" && !directoryOpen && !albumView && !loading && !unavailableCountry;
  // Load the stars only on the first visit. Keep their camera alive while the
  // flight film covers the globe, so scrolling away cannot strand it mid-turn.
  const [skyLoaded, setSkyLoaded] = useState(false);
  useEffect(() => {
    if (!phone && browsing) setSkyLoaded(true);
  }, [phone, browsing]);
  const frames = (
    <button type="button" className="favorite-frames" aria-haspopup="dialog"
      aria-busy={loading === "loading"} onClick={openAlbum}>
      <span className="frame-stack" aria-hidden="true">
        <img src="/frame-canyon.jpg" alt="" decoding="async" loading="lazy" />
        <img src="/frame-nyhavn.jpg" alt="" decoding="async" loading="lazy" />
        <img src="/frame-kanas.jpg" alt="" decoding="async" loading="lazy" />
      </span>
      <span className="frame-label">
        <span><i>Favorite</i> Frames</span>
        {loading === "error" && <span>Retry photos</span>}
      </span>
      <ArrowUpRight aria-hidden="true" strokeWidth={1.5}/>
    </button>
  );

  return (
    <div ref={root} className="atlas-scene" data-phase={phase}>
      <div className="journey-mode__topbar">
        {phone && !country && <h2>{travelPreviewContent.title}</h2>}
        <button
          className="journey-back"
          type="button"
          onClick={country ? backToGlobe : onClose}
          ref={closeButtonRef}
        >
          <ArrowLeft aria-hidden="true" size={18} />
          <span>{country ? content.backToGlobe : content.backToHome}</span>
        </button>
      </div>

      {!country && <div className="journey-frames">{frames}</div>}
      {!country && <div className="journey-map-key">
        {selectedLocation && (
          <div className="selection-note" role="status" data-tier={getTravelMapTier(selectedLocation)}>
            <div>
              <strong>{selectedLocation.name}</strong>
              <span>{selectedLocation.year}</span>
              <button type="button" aria-label={content.closeDetails} onClick={() => {
                keyboardReturnCountry.current = selectedLocation.isoCode;
                handleSelectLocation(null);
              }}><X size="1.1em" strokeWidth={1.7} aria-hidden="true" /></button>
            </div>
            {!!selectedLocation.cities?.length && (
              <p>{selectedLocation.cities.filter(place => typeof place === "string" || place.layout !== "wide")
                .map(place => typeof place === "string" ? place : place.name).join(" · ")}</p>
            )}
          </div>
        )}
        {!globeFailed && !selectedLocation && <p>{phone ? "Swipe sideways to rotate · Tap to explore" : content.instructions}</p>}
      </div>}

      {phone && !country && <HomeRoute />}
      <nav
        ref={directoryRef}
        className="journey-directory"
        data-open={directoryOpen}
        aria-label={travelMapContent.countryListLabel}
      >
        <button
          type="button"
          ref={directoryToggleRef}
          className="journey-directory__toggle"
          aria-label={travelMapContent.countryListLabel}
          aria-expanded={directoryOpen}
          aria-controls="journey-country-list"
          onClick={() => setDirectoryOpen(!directoryOpen)}
        >
          {travelMapContent.countryListToggleLabel} ({travelLocations.length})
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        <div className="journey-directory__index" id="journey-country-list">
          <p className="journey-directory__heading">
            {travelMapContent.countryListLabel}
            <span>{travelLocations.length}</span>
          </p>
          <div className="journey-directory__scroll">
            {travelGroups.map(({ tier, label, locations }) => (
              <section key={tier} data-tier={tier} aria-labelledby={`heading-${tier}`}>
                <h3 id={`heading-${tier}`}>{label}<span>{locations.length}</span></h3>
                <ul>
                  {locations.map(location => (
                    <li key={location.isoCode}>
                      <button
                        type="button"
                        data-country={location.isoCode}
                        aria-pressed={(target?.country ?? selectedLocation?.isoCode) === location.isoCode}
                        onClick={event => {
                          keyboardReturnCountry.current = event.detail === 0 ? location.isoCode : null;
                          // Bring both the frames and the globe back above the directory.
                          if (phone && !regionalMapCode(location) && location !== selectedLocation) {
                            root.current?.closest(".travel-dock")?.scrollIntoView({
                              block: "start", behavior: reduceMotion ? "instant" : "smooth",
                            });
                          }
                          handleSelectLocation(!country && selectedLocation === location ? null : location);
                        }}
                      >
                        {location.name}
                        <span className="atlas-year">{location.year}</span>
                        <RegionalMapLabel location={location} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </nav>

      <div className="journey-globe-stage" aria-hidden={!!country} onPointerDown={() => setTarget(null)}>
        {globeFailed ? (
          <p className="journey-globe-unavailable" role="status">{travelMapContent.unavailable}</p>
        ) : (
          <GlobeBoundary onFail={handleFailure}>
            <Suspense fallback={<GlobeLoadingState />}>
              <TravelGlobe
                globeRef={globeRef}
                behindPassage={passageStage === "shore" || covered}
                idle={settled && browsing}
                mapHints={phone ? undefined : mapHints}
                photoTarget={target}
                phase={phase}
                initialView={initialView}
                selectedLocation={selectedLocation}
                focusRequest={focusRequest}
                onSelectLocation={handleSelectLocation}
                onUnavailableCountry={showUnavailableCountry}
                onReady={onReady}
                onUnavailable={handleFailure}
              />
            </Suspense>
          </GlobeBoundary>
        )}
        {phone && !reduceMotion && !globeFailed && <Suspense fallback={null}>
          <PhoneDepartures globeRef={globeRef} ready={settled}
            engaged={!!(selectedLocation || target || albumView || loading || unavailableCountry || country)} />
        </Suspense>}
      </div>

      {!phone && skyLoaded && phase === "globe" && !globeFailed && !selectedLocation && !target && (
        <Suspense fallback={null}><SkyTales globeRef={globeRef} visible={browsing} /></Suspense>
      )}

      {albumView && <albumView.Album stock={albumView.stock} onCovered={setCovered} onReturn={returnToAtlas} onClose={() => setAlbum(undefined)}
        onError={albumError} globe={globeFailed ? undefined : globeRef.current}/>}

      {country && (
        <div key={country} className={country === "USA" ? "china-regional-stage usa-regional-stage" : "china-regional-stage"}
          aria-hidden={phase !== "map"}>
          {country === "CHN" ? (
            <Suspense fallback={<ChinaRegionalLoadingShell />}>
              <ChinaRegionalMode
                albumAction={frames}
                selectedRegionCode={selectedChinaRegionCode}
                onSelectRegion={setSelectedChinaRegionCode}
              />
            </Suspense>
          ) : (
            <Suspense fallback={<USARegionalLoadingShell />}>
              <USARegionalMode
                albumAction={frames}
                selectedStateCode={selectedUSAStateCode}
                onSelectState={setSelectedUSAStateCode}
              />
            </Suspense>
          )}
        </div>
      )}
      {country && <canvas className="atlas-transfer" aria-hidden="true" />}

      <AnimatePresence>
        {unavailableCountry ? (
          <motion.div
            className="country-toast"
            role="status"
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <strong>{unavailableCountry}</strong>
            <span>{uiStatusText.notVisited}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
});

function ChinaRegionalLoadingShell() {
  const content = siteContent.chinaRegionalMode;
  return (
    <section className="china-regional-mode" aria-label={content.ariaLabel}>
      <div className="china-regional-mode__header">
        <div>
          <p>{content.eyebrow}</p>
          <h2>{content.title}</h2>
        </div>
      </div>
      <div className="china-regional-suspense" role="status">
        <div aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <p>{content.loading}</p>
      </div>
    </section>
  );
}

function USARegionalLoadingShell() {
  const content = siteContent.usaRegionalMode;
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
      <div className="china-regional-suspense" role="status">
        <div aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <p>{content.loading}</p>
      </div>
    </section>
  );
}
