import { atlasInks } from "../config/atlasTheme";
import type {
  TravelLocation,
  TravelMapTier,
  TravelStat,
  TravelStatus,
} from "../types/travel";

// In order of arrival. Each new stop closes the preceding date range.
export const homeStops: { place: string; chapter: string; from: number; until?: number }[] = [
  { place: "Hainan", chapter: "Elementary School", from: 2007 },
  { place: "San Jose", chapter: "Middle & High School", from: 2019 },
  { place: "San Diego", chapter: "UC San Diego", from: 2024 },
];

export const travelLocations: TravelLocation[] = [
  {
    name: "China",
    isoCode: "CHN",
    status: "lived",
    importance: "home",
    year: "2007–2019",
    highlight: "Home for the first 12 years of my life.",
    cities: ["Hainan"],
    description:
      "The starting point of my story and an important part of how I understand home, culture, and change.",
    coordinates: { lat: 35.86, lng: 104.2 },
  },
  {
    name: "United States",
    isoCode: "USA",
    status: "lived",
    importance: "home",
    year: "2019–Present",
    highlight: "Education and growth",
    cities: ["San Diego", "San Jose", "Los Angeles"],
    description:
      "A major chapter shaped by education, research, friendships, and new opportunities.",
    coordinates: { lat: 37.09, lng: -95.71 },
  },
  {
    name: "Singapore",
    isoCode: "SGP",
    status: "visited",
    importance: "extended-stay",
    year: "2026",
    highlight: "Second international internship (World Action Model)",
    cities: ["Nanyang Technological University", "Ropedia"],
    coordinates: { lat: 1.3521, lng: 103.8198 },
  },
  {
    name: "Japan",
    isoCode: "JPN",
    status: "visited",
    importance: "visited",
    year: "2016",
    coordinates: { lat: 36.2, lng: 138.25 },
  },
  {
    name: "Denmark",
    isoCode: "DNK",
    status: "visited",
    importance: "visited",
    year: "2025",
    coordinates: { lat: 56.26, lng: 9.5 },
  },
  {
    name: "Germany",
    isoCode: "DEU",
    status: "visited",
    importance: "extended-stay",
    year: "2025",
    highlight: "First international internship (Full Stack development)",
    cities: [
      { name: "Technische Universität Berlin", layout: "wide" },
      { name: "Berlin" },
      { name: "München" },
      { name: "Hamburg" },
      { name: "Frankfurt" },
      { name: "Köln" },
      { name: "Berchtesgaden" },
    ],
    description:
      "A new chapter combining research, independence, and the experience of living and working abroad.",
    coordinates: { lat: 51.17, lng: 10.45 },
  },
  {
    name: "Austria",
    isoCode: "AUT",
    status: "visited",
    importance: "visited",
    year: "2025",
    coordinates: { lat: 47.52, lng: 14.55 },
  },
  {
    name: "Poland",
    isoCode: "POL",
    status: "visited",
    importance: "visited",
    year: "2025",
    coordinates: { lat: 51.92, lng: 19.15 },
  },
  {
    name: "France",
    isoCode: "FRA",
    status: "visited",
    importance: "visited",
    year: "2025",
    coordinates: { lat: 46.23, lng: 2.21 },
  },
  {
    name: "Netherlands",
    isoCode: "NLD",
    status: "visited",
    importance: "visited",
    year: "2025",
    coordinates: { lat: 52.13, lng: 5.29 },
  },
  {
    name: "Canada",
    isoCode: "CAN",
    status: "visited",
    importance: "visited",
    year: "2018",
    coordinates: { lat: 56.13, lng: -106.35 },
  },
  {
    name: "Switzerland",
    isoCode: "CHE",
    status: "visited",
    importance: "visited",
    year: "2025",
    coordinates: { lat: 46.82, lng: 8.23 },
  },
  {
    name: "Mexico",
    isoCode: "MEX",
    status: "visited",
    importance: "visited",
    year: "2024",
    coordinates: { lat: 23.63, lng: -102.55 },
  },
];

export const visitedCountryCodes = travelLocations.map(
  ({ isoCode }) => isoCode,
);

export const travelStats: TravelStat[] = [
  { label: "Countries Visited", value: String(visitedCountryCodes.length) },
  { label: "Places Lived", value: String(new Set(homeStops.map(stop => stop.place)).size) },
];

export const travelStatusLabels: Record<TravelStatus, string> = {
  visited: "Visited",
  lived: "Lived",
  current: "Current chapter",
};

export const travelMapContent = {
  unknownCountryName: "Unknown country",
  countryLabelSeparator: "·",
  countryListLabel: "Visited countries",
  countryListToggleLabel: "Countries",
  unavailable: "The interactive globe is unavailable. Select a country to explore its travel record.",
} as const;

export const travelLocationByIsoCode = new Map<string, TravelLocation>(
  travelLocations.map((location) => [location.isoCode, location]),
);

/** Home and internship chapters share an ink, without losing their original metadata. */
export function getTravelMapTier(location: Pick<TravelLocation, "importance">): TravelMapTier {
  return location.importance === "visited" ? "visited" : "chapter";
}

export const travelMapVisuals = {
  chapter: {
    label: "Home & internships",
    fill: atlasInks.chapter,
    border: atlasInks["chapter-edge"],
    altitude: 0.007,
  },
  visited: {
    label: "Travel",
    fill: atlasInks.travel,
    border: atlasInks["travel-edge"],
    altitude: 0.006,
  },
} as const;

const chapterOrder = ["CHN", "USA", "DEU", "SGP"];

function directoryRank(location: TravelLocation) {
  const chapter = chapterOrder.indexOf(location.isoCode);
  return chapter >= 0 ? chapter : Number.parseInt(location.year, 10);
}

export const travelGroups = (["chapter", "visited"] as const).map(tier => ({
  tier,
  label: travelMapVisuals[tier].label,
  locations: travelLocations
    .filter(location => getTravelMapTier(location) === tier)
    .sort((a, b) => directoryRank(a) - directoryRank(b) || a.name.localeCompare(b.name, "en")),
}));
