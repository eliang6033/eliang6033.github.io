import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import { MeshPhongMaterial, SRGBColorSpace, Texture, type PerspectiveCamera } from "three";
import { atlasGlobe, atlasInks } from "../../config/atlasTheme";
import { loadEarthSurface } from "../../data/earthSurface";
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

interface TravelGlobeProps {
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
  const tan = Math.tan(fov * Math.PI / 360) * Math.min(width / height, 1) * 0.86;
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
  const globeRef = useRef<GlobeMethods>();
  const entryView = useRef(initialView ?? { lat: 25, lng: 54 });
  const [rendererConfig, setRendererConfig] = useState<{
    canvas: HTMLCanvasElement; context: WebGL2RenderingContext;
  } | null>(null);
  const [ready, setReady] = useState(false);
  const [countries, setCountries] = useState<CountryFeature[]>([]);
  const [surface, setSurface] = useState<HTMLImageElement | null>(null);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 640, height: 640 });
  const globeMaterial = useMemo(() => {
    const map = surface ? new Texture(surface) : null;
    if (map) {
      map.colorSpace = SRGBColorSpace;
      map.needsUpdate = true;
    }
    return new MeshPhongMaterial({
      color: surface ? atlasGlobe.daylight : atlasInks.deep,
      map,
      emissive: atlasGlobe.emissive,
      specular: atlasGlobe.specular,
      shininess: 4,
    });
  }, [surface]);
  const marker = useMemo(() => selectedLocation ? [selectedLocation.coordinates] : [], [selectedLocation]);

  useEffect(
    () => () => {
      globeMaterial.map?.dispose();
      globeMaterial.dispose();
    },
    [globeMaterial],
  );

  useEffect(() => {
    let active = true;

    let context: WebGL2RenderingContext | null = null;
    let canvas: HTMLCanvasElement | undefined;
    Promise.all([loadCountryFeatures(), loadEarthSurface()])
      .then(([features, image]) => {
        if (!active) return;
        // Pass this very context to Three, so probing support doesn't allocate a second renderer.
        canvas = document.createElement("canvas");
        context = canvas.getContext("webgl2", { antialias: true, alpha: true });
        if (!context) { onUnavailable(); return; }
        canvas.addEventListener("webglcontextlost", onUnavailable);
        setRendererConfig({ canvas, context });
        setSurface(image);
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
    const sunlight = globe.lights().find(light => light.type === "DirectionalLight");
    if (sunlight) {
      sunlight.position.set(-3, 4, 3);
      sunlight.intensity = 2.1;
    }
    const controls = globe.controls();
    controls.autoRotate = false;
    controls.minDistance = 140;
    controls.maxDistance = 2200;
    const fit = () => fittedAltitude(globe, el.clientWidth, el.clientHeight);
    let oldFit = fit();
    globe.pointOfView({ ...entryView.current, altitude: oldFit }, 0);
    const observer = new ResizeObserver(() => {
      const next = fit();
      if (!Number.isFinite(next) || Math.abs(next - oldFit) < .001) return;
      const view = globe.pointOfView();
      globe.pointOfView({ ...view, altitude: (view.altitude + 1) * (next + 1) / (oldFit + 1) - 1 }, 0);
      oldFit = next;
    });
    observer.observe(el);
    const visibility = () => {
      if (document.hidden) globe.pauseAnimation();
      else globe.resumeAnimation();
    };
    document.addEventListener("visibilitychange", visibility);
    visibility();
    // Let the first fitted satellite frame paint before starting the directory reveal.
    const frame = requestAnimationFrame(onReady);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [onReady, ready]);

  useEffect(() => {
    const globe = globeRef.current;
    const location = focusRequest && travelLocationByIsoCode.get(focusRequest.isoCode);
    if (!ready || !globe || !location) return;
    globe.pointOfView({ ...location.coordinates, altitude: globe.pointOfView().altitude }, reduceMotion ? 0 : 720);
  }, [ready, focusRequest, reduceMotion]);

  const polygonLabel = (object: object) => {
    const feature = asCountryFeature(object);
    const location = getLocation(feature);
    if (!location) return "";

    return `<div class="globe-label"><strong>${escapeHtml(location.name)}</strong><span>${travelMapContent.countryLabelSeparator} ${escapeHtml(location.year)}</span></div>`;
  };

  const handlePolygonClick = (object: object) => {
    const feature = asCountryFeature(object);
    const location = getLocation(feature);
    if (location) {
      onSelectLocation(location);
      return;
    }
    onSelectLocation(null);
    onUnavailableCountry(getFeatureName(feature));
  };

  const createMarker = useCallback(() => {
    const point = document.createElement("span");
    point.className = "current-marker";
    point.setAttribute("aria-hidden", "true");
    return point;
  }, []);
  const updateMarkerVisibility = useCallback((element: HTMLElement, visible: boolean) => {
    element.style.visibility = visible ? "visible" : "hidden";
  }, []);

  return (
    <div className="travel-globe" ref={containerRef} data-tier={selectedLocation && getTravelMapTier(selectedLocation)}>
      {rendererConfig && countries.length > 0 ? (
        <Globe
          ref={globeRef}
          rendererConfig={rendererConfig}
          onGlobeReady={() => setReady(true)}
          width={size.width}
          height={size.height}
          backgroundColor="rgba(0,0,0,0)"
          globeMaterial={globeMaterial}
          polygonsData={countries}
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
            // The mesh remains pickable even where the imagery shows through.
            if (!surface) return color;
            if (!visual) return hovered ? atlasGlobe.hoverWash : atlasGlobe.landWash;
            return color + visual.textureAlpha;
          }}
          polygonSideColor={() => atlasGlobe.side}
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
            return borderColor;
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
          onPolygonHover={(object) =>
            setHoveredCode(
              object ? getFeatureCode(asCountryFeature(object)) : null,
            )
          }
          onPolygonClick={handlePolygonClick}
          polygonsTransitionDuration={reduceMotion ? 0 : 280}
          htmlElementsData={marker}
          htmlLat="lat"
          htmlLng="lng"
          htmlAltitude={() => 0.018}
          htmlElement={createMarker}
          htmlElementVisibilityModifier={updateMarkerVisibility}
          htmlTransitionDuration={0}
          showAtmosphere
          atmosphereColor={atlasGlobe.atmosphere}
          atmosphereAltitude={0.045}
          animateIn={false}
        />
      ) : (
        <GlobeLoadingState />
      )}
    </div>
  );
}
