import {
  type MutableRefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import { Vector4, type PerspectiveCamera } from "three";
import { atlasGlobe } from "../../config/atlasTheme";
import { touchIntent } from "../mobilePlayback";
import { defaultTravelView, globeRadiusRatio, loadTravelPoints } from "../travelDots";
import { createLand, createSea } from "./dotAtlas";
import {
  loadCountryFeatures,
  type CountryFeature,
} from "../../data/countryGeometry";
import {
  getTravelMapTier,
  travelMapVisuals,
  travelLocationByIsoCode,
  travelMapContent,
} from "../../data/travel";
import { useReducedMotionPreference } from "../../hooks/useReducedMotionPreference";
import type {
  TravelFocusRequest,
  TravelLocation,
} from "../../types/travel";
import { GlobeLoadingState } from "./GlobeLoadingState";
import type { MapPhase } from "./useRegionalFlight";
import { observePlayback } from "./observePlayback";
import { orbitalSunrise } from "./orbitalSunrise";
import type { PhotoTarget } from "./TravelAlbum";

interface TravelGlobeProps {
  idle: boolean;
  mapHints?: Array<TravelLocation["coordinates"] & { country: string; label: string }>;
  photoTarget: PhotoTarget | null;
  behindPassage: boolean;
  globeRef: MutableRefObject<GlobeMethods | undefined>;
  phase: MapPhase;
  selectedLocation: TravelLocation | null;
  focusRequest: TravelFocusRequest | null;
  initialView?: { lat: number; lng: number };
  onReady: () => void;
  onUnavailable: () => void;
  onSelectLocation: (location: TravelLocation | null) => void;
  onUnavailableCountry: (countryName: string) => void;
}

// Fit the whole Earth on the shorter axis of a portrait or landscape viewport.
function fittedAltitude(globe: GlobeMethods, width: number, height: number) {
  const fov = (globe.camera() as PerspectiveCamera).fov;
  const tan = Math.tan(fov * Math.PI / 360) * Math.min(width / height, 1) * 2 * globeRadiusRatio;
  return Math.hypot(1, 1 / tan) - 1;
}

function asCountryFeature(value: object): CountryFeature {
  return value as CountryFeature;
}

function getFeatureCode(feature: CountryFeature) {
  return feature.properties.isoA3 ?? String(feature.id ?? "");
}

function getLocation(feature: CountryFeature) {
  const code = getFeatureCode(feature);
  return travelLocationByIsoCode.get(code) ?? null;
}

function getFeatureName(feature: CountryFeature) {
  return feature.properties.name ?? travelMapContent.unknownCountryName;
}

function brightenHexColor(hexColor: string, amount: number) {
  const color = hexColor.replace("#", "");
  const channels = [0, 2, 4].map((index) =>
    Number.parseInt(color.slice(index, index + 2), 16),
  );
  return `#${channels
    .map((channel) =>
      Math.round(channel + (255 - channel) * amount)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character] ?? character,
  );
}

export function TravelGlobe({
  idle,
  mapHints,
  photoTarget,
  behindPassage,
  globeRef,
  phase,
  selectedLocation,
  focusRequest,
  onSelectLocation,
  onUnavailableCountry,
  onReady,
  onUnavailable,
  initialView,
}: TravelGlobeProps) {
  const reduceMotion = useReducedMotionPreference();
  const containerRef = useRef<HTMLDivElement>(null);
  const hoveredFeature = useRef<CountryFeature | null>(null);
  const press = useRef<{
    id: number; x: number; y: number; tap: boolean; intent?: ReturnType<typeof touchIntent>;
  } | null>(null);
  const tapFrame = useRef(0);
  const entryView = useRef(initialView ?? defaultTravelView);
  const [rendererConfig, setRendererConfig] = useState<{
    canvas: HTMLCanvasElement; context: WebGL2RenderingContext;
  } | null>(null);
  const [ready, setReady] = useState(false);
  const [countries, setCountries] = useState<CountryFeature[]>([]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [samples, setSamples] = useState<Awaited<ReturnType<typeof loadTravelPoints>>>();
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 640, height: 640 });
  const sun = useMemo(() => new Vector4(-1, 0, 0, 0), []);
  const globeMaterial = useMemo(() => createSea(sun), [sun]);
  const sunrise = useRef<ReturnType<typeof orbitalSunrise>>();
  const marker = useMemo(() => {
    const point = photoTarget ?? selectedLocation?.coordinates;
    if (phase !== "globe") return [];
    if (point) return [point];
    return idle && mapHints ? mapHints : [];
  }, [selectedLocation, photoTarget, phase, idle, mapHints]);

  useEffect(
    () => () => {
      globeMaterial.dispose();
    },
    [globeMaterial],
  );

  useEffect(() => {
    let active = true;

    let context: WebGL2RenderingContext | null = null;
    let canvas: HTMLCanvasElement | undefined;
    Promise.all([loadCountryFeatures(), loadTravelPoints()])
      .then(([features, points]) => {
        if (!active) return;
        // Pass this very context to Three, so probing support doesn't allocate a second renderer.
        canvas = document.createElement("canvas");
        context = canvas.getContext("webgl2", { antialias: true, alpha: true });
        if (!context) { onUnavailable(); return; }
        canvas.addEventListener("webglcontextlost", onUnavailable);
        setRendererConfig({ canvas, context });
        setSamples(points);
        setCountries(features);
      })
      .catch(() => { if (active) onUnavailable(); });

    return () => {
      active = false;
      canvas?.removeEventListener("webglcontextlost", onUnavailable);
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [onUnavailable]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = () => {
      // Measure layout, not the temporary scale applied by the entry animation.
      const { clientWidth: width, clientHeight: height } = container;
      if (!width || !height) return;
      setSize({
        width,
        height,
      });
    };

    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    updateSize();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const globe = globeRef.current;
    const el = containerRef.current;
    if (!globe || !ready || !el) return;
    const radius = globe.getGlobeRadius();
    // A long lens matches the preview's orthographic projection to within a
    // fraction of a pixel, while retaining globe.gl's native picking and orbit.
    const camera = globe.camera() as PerspectiveCamera;
    camera.fov = .16;
    const controls = globe.controls();
    controls.autoRotate = false;
    // Keep wheel and pinch with the browser. Regional flights still drive
    // the camera programmatically, independently of manual zoom.
    controls.enableZoom = false;
    // OrbitControls still registers a non-passive wheel listener even with
    // zoom disabled. Drop only its bound handler so the compositor can scroll
    // without waiting for a WebGL frame. Newer versions may not expose it.
    if ("_onMouseWheel" in controls && typeof controls._onMouseWheel === "function") {
      controls.domElement?.removeEventListener("wheel", controls._onMouseWheel as EventListener);
    }
    const fit = () => {
      const altitude = fittedAltitude(globe, el.clientWidth, el.clientHeight);
      const distance = (altitude + 1) * radius;
      controls.minDistance = distance * .27;
      controls.maxDistance = distance * 5;
      camera.near = distance * .18;
      camera.far = distance * 6;
      camera.updateProjectionMatrix();
      return altitude;
    };
    let oldFit = fit();
    // The library normally scales gesture speed by absolute camera distance.
    // Scale by on-screen magnification instead for the long lens.
    let lastZoom = 0;
    const tuneGestures = () => {
      const scale = camera.position.length() / (radius * (1 + oldFit));
      if (Math.abs(1 / scale - lastZoom) > .00001) {
        lastZoom = 1 / scale;
        el.style.setProperty("--globe-scale", String(lastZoom));
      }
      controls.rotateSpeed = Math.min(1.25, scale * .75);
    };
    controls.addEventListener("change", tuneGestures);
    globe.pointOfView({ ...entryView.current, altitude: oldFit }, 0);
    tuneGestures();
    const observer = new ResizeObserver(() => {
      const next = fit();
      if (!Number.isFinite(next) || Math.abs(next - oldFit) < .001) return;
      const view = globe.pointOfView();
      globe.pointOfView({ ...view, altitude: (view.altitude + 1) * (next + 1) / (oldFit + 1) - 1 }, 0);
      oldFit = next;
      tuneGestures();
    });
    observer.observe(el);
    return () => {
      controls.removeEventListener("change", tuneGestures);
      el.style.removeProperty("--globe-scale");
      observer.disconnect();
    };
  }, [globeRef, ready]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || !ready || !samples) return;
    const scene = globe.scene();
    const land = createLand(samples, globe.getGlobeRadius(), 0, sun);
    scene.add(land);
    return () => {
      scene.remove(land);
      land.geometry.dispose();
      land.material.dispose();
    };
  }, [globeRef, ready, samples, sun]);

  // Stagger tessellation behind the moving canvas. Keep the same feature
  // references so Three can reuse each mesh as later batches arrive.
  useEffect(() => {
    if (!ready || !countries.length) return;
    let count = 0;
    let frame = requestAnimationFrame(append);
    function append() {
      count = Math.min(countries.length, count + 28);
      setVisibleCount(count);
      frame = requestAnimationFrame(count < countries.length ? append : onReady);
    }
    return () => cancelAnimationFrame(frame);
  }, [countries, ready, onReady]);

  const hitAreas = useMemo(() => countries.slice(0, visibleCount), [countries, visibleCount]);

  const paused = behindPassage || phase === "map";
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || !ready || reduceMotion) return;
    sunrise.current = orbitalSunrise(globe, globeMaterial, sun);
    return () => { sunrise.current?.dispose(); sunrise.current = undefined; };
  }, [globeRef, ready, reduceMotion, globeMaterial, sun]);

  useEffect(() => {
    sunrise.current?.setActive(idle && phase === "globe" && !photoTarget && !selectedLocation);
  }, [ready, reduceMotion, idle, phase, photoTarget, selectedLocation]);

  useEffect(() => {
    const globe = globeRef.current;
    const el = containerRef.current;
    if (!ready || !globe || !el) return;
    return observePlayback(el, visible => {
      if (!visible || paused) globe.pauseAnimation();
      else globe.resumeAnimation();
    });
  }, [globeRef, paused, ready]);

  useEffect(() => {
    const globe = globeRef.current;
    const location = focusRequest && travelLocationByIsoCode.get(focusRequest.isoCode);
    if (!ready || !globe || !location) return;
    globe.pointOfView({ ...location.coordinates, altitude: globe.pointOfView().altitude }, reduceMotion ? 0 : 720);
  }, [globeRef, ready, focusRequest, reduceMotion]);

  const polygonLabel = (object: object) => {
    const feature = asCountryFeature(object);
    const location = getLocation(feature);
    if (!location) return "";

    const hint = mapHints?.find(item => item.country === location.isoCode);
    const action = hint ? `<small class="regional-action" hidden>Explore ${escapeHtml(hint.label)} ›</small>` : "";
    return `<div class="globe-label"><strong>${escapeHtml(location.name)}</strong><span>${travelMapContent.countryLabelSeparator} ${escapeHtml(location.year)}</span>${action}</div>`;
  };

  const selectCountry = (feature: CountryFeature) => {
    const location = getLocation(feature);
    if (location) {
      onSelectLocation(location);
      return;
    }
    onSelectLocation(null);
    onUnavailableCountry(getFeatureName(feature));
  };

  // globe.gl samples the hovered polygon at most once per 50 ms. A quick
  // touch has no prior hover: wait one sampling interval for its own hit.
  useEffect(() => () => cancelAnimationFrame(tapFrame.current), []);
  const finishTap = () => {
    const tap = press.current?.tap;
    press.current = null;
    if (!tap) return;
    const after = performance.now() + 55;
    const check = () => {
      if (performance.now() < after) tapFrame.current = requestAnimationFrame(check);
      else if (hoveredFeature.current) selectCountry(hoveredFeature.current);
    };
    tapFrame.current = requestAnimationFrame(check);
  };

  const createMarker = useCallback((datum: object) => {
    const point = document.createElement("span");
    point.setAttribute("aria-hidden", "true");
    if ("label" in datum && "country" in datum) {
      point.className = "regional-beacon";
      point.dataset.map = String(datum.country);
      point.hidden = true;
      return point;
    }
    point.className = "current-marker";
    if ("title" in datum) {
      point.classList.add("photo-marker");
      const label = document.createElement("span");
      label.textContent = String(datum.title);
      point.append(label);
    }
    return point;
  }, []);
  const updateMarkerVisibility = useCallback((element: HTMLElement, visible: boolean) => {
    element.style.visibility = visible ? "visible" : "hidden";
  }, []);

  return (
    <div className="travel-globe" ref={containerRef} data-tier={selectedLocation && getTravelMapTier(selectedLocation)}
      data-hovered-map={mapHints?.find(hint => hint.country === hoveredCode)?.country}
      onPointerDownCapture={e => {
        cancelAnimationFrame(tapFrame.current);
        press.current = e.isPrimary && e.button === 0
          ? { id: e.pointerId, x: e.clientX, y: e.clientY, tap: e.pointerType === "touch" }
          : null;
      }}
      onPointerMoveCapture={e => {
        const start = press.current;
        if (!start || start.id !== e.pointerId) return;
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 5) start.tap = false;
        // Don't feed hand tremor or a vertical page swipe to OrbitControls.
        // A deliberate mouse drag still rotates in either direction.
        start.intent ??= e.pointerType === "touch" ? touchIntent(dx, dy)
          : distance > 4 ? "rotate" : undefined;
        if (start.intent !== "rotate") e.stopPropagation();
      }}
      onPointerCancelCapture={() => { press.current = null; }}
      onPointerUpCapture={finishTap}
    >
      {rendererConfig && countries.length > 0 ? (
        <Globe
          ref={globeRef}
          enablePointerInteraction={phase === "globe"}
          rendererConfig={rendererConfig}
          onGlobeReady={() => setReady(true)}
          width={size.width}
          height={size.height}
          backgroundColor="rgba(0,0,0,0)"
          globeMaterial={globeMaterial}
          polygonsData={hitAreas}
          polygonCapColor={(object) => {
            const feature = asCountryFeature(object);
            const location = getLocation(feature);
            const visual = location ? travelMapVisuals[getTravelMapTier(location)] : null;
            const baseColor = visual?.fill ?? atlasGlobe.unvisited;
            const selected = location && selectedLocation?.isoCode === location.isoCode;
            const hovered = hoveredCode === getFeatureCode(feature);
            const color = selected || hovered
              ? brightenHexColor(baseColor, selected ? 0.17 : 0.09)
              : baseColor;
            if (!visual) return hovered ? atlasGlobe.hoverWash : atlasGlobe.landWash;
            return color + (selected ? "c8" : hovered ? "b5" : atlasGlobe.visitAlpha);
          }}
          polygonSideColor={() => ""}
          polygonStrokeColor={(object) => {
            const feature = asCountryFeature(object);
            const location = getLocation(feature);
            if (!location) return atlasGlobe.boundary;
            const borderColor = travelMapVisuals[getTravelMapTier(location)].border;
            if (selectedLocation?.isoCode === location.isoCode) {
              return brightenHexColor(borderColor, 0.16);
            }
            if (hoveredCode === getFeatureCode(feature)) {
              return brightenHexColor(borderColor, 0.07);
            }
            return borderColor + "70";
          }}
          polygonAltitude={(object) => {
            const feature = asCountryFeature(object);
            const location = getLocation(feature);
            const baseAltitude = location
              ? travelMapVisuals[getTravelMapTier(location)].altitude
              : 0.004;
            if (location && selectedLocation?.isoCode === location.isoCode) {
              return baseAltitude + 0.008;
            }
            if (hoveredCode === getFeatureCode(feature)) {
              return baseAltitude + 0.003;
            }
            return baseAltitude;
          }}
          polygonLabel={polygonLabel}
          onPolygonHover={object => {
            const feature = object ? asCountryFeature(object) : null;
            hoveredFeature.current = feature;
            setHoveredCode(feature ? getFeatureCode(feature) : null);
          }}
          onPolygonClick={(object, event) => {
            if ("pointerType" in event && event.pointerType === "touch") return;
            selectCountry(asCountryFeature(object));
          }}
          polygonsTransitionDuration={reduceMotion ? 0 : 280}
          htmlElementsData={marker}
          htmlLat="lat"
          htmlLng="lng"
          htmlAltitude={() => 0.018}
          htmlElement={createMarker}
          htmlElementVisibilityModifier={updateMarkerVisibility}
          htmlTransitionDuration={0}
          showAtmosphere={false}
          animateIn={false}
        />
      ) : (
        <GlobeLoadingState />
      )}
    </div>
  );
}
