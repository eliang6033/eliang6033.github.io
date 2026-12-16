import { preloadCountryFeatures } from "../data/countryGeometry";
import { loadTravelPoints } from "../components/travelDots";

let journeyModePromise: ReturnType<typeof importJourneyMode> | null = null;
let travelGlobePromise: ReturnType<typeof importTravelGlobe> | null = null;
let preloadStarted = false;

// The portfolio itself needs neither Three's film renderer nor decoded photos.
export function prepareAscent() {
  return import("../components/journey/hainanAscent").then(async film => ({
    create: film.createAscent, photos: await film.loadPhotographs(),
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

  void Promise.allSettled([
    loadJourneyMode(),
    loadTravelGlobe(),
    preloadCountryFeatures(),
    loadTravelPoints(),
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches && prepareAscent(),
  ]);
}
