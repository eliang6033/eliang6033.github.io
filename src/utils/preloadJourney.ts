import shoreUrl from "../assets/journey/haikou-sunrise.jpg";
import { preloadCountryFeatures } from "../data/countryGeometry";
import { loadTravelPoints } from "../components/travelDots";

export { shoreUrl };

let journeyModePromise: ReturnType<typeof importJourneyMode> | null = null;
let travelGlobePromise: ReturnType<typeof importTravelGlobe> | null = null;
let preloadStarted = false;

// The portfolio itself needs neither the travel renderer nor the fine coastal dot grids.
export function prepareAscent() {
  return import("../components/journey/hainanAscent").then(async film => ({
    create: film.createAscent, layers: await film.loadDotLayers(),
  }));
}

function importJourneyMode() {
  return import("../components/journey/JourneyMode");
}

function importTravelGlobe() {
  return import("../components/journey/TravelGlobe").then((module) => ({
    default: module.TravelGlobe,
  }));
}

export function loadJourneyMode() {
  if (!journeyModePromise) {
    journeyModePromise = importJourneyMode().catch((error: unknown) => {
      journeyModePromise = null;
      throw error;
    });
  }
  return journeyModePromise;
}

export function loadTravelGlobe() {
  if (!travelGlobePromise) {
    travelGlobePromise = importTravelGlobe().catch((error: unknown) => {
      travelGlobePromise = null;
      throw error;
    });
  }
  return travelGlobePromise;
}

export function preloadJourneyExperience() {
  if (preloadStarted) return;
  preloadStarted = true;

  const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (animate) {
    // Let the browser cache the original photo without retaining its decoded pixels.
    const photo = new Image();
    photo.fetchPriority = "low";
    photo.src = shoreUrl;
  }
  void Promise.allSettled([
    loadJourneyMode(),
    loadTravelGlobe(),
    preloadCountryFeatures(),
    loadTravelPoints(),
    animate && prepareAscent(),
  ]);
}
