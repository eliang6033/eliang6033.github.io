// Travel's ivory is independent of the regional maps' existing green inks.
// The DOM uses --atlas-*; Three.js receives the same colors directly.
export const atlasInks = {
  plate: "#23342D",
  deep: "#192823",
  surface: "#2B4036",
  paper: "#EFEBDD",
  muted: "#B9C3B1",
  rule: "#687C6E",
  chapter: "#BC9C63",
  "chapter-edge": "#E5CCA0",
  travel: "#D9D6BE",
  "travel-edge": "#ECE7D7",
  "globe-gold": "#E5C995",
  "globe-center": "#17241F",
  "globe-rim": "#101715",
  visited: "#72988D",
  "visited-edge": "#ABCCC0",
} as const;

// Keep the individual square samples legible through the hit surfaces.
export const atlasGlobe = {
  unvisited: "#354A3F",
  visitAlpha: "22",
  landWash: atlasInks.plate + "01",
  hoverWash: atlasInks.muted + "24",
  boundary: atlasInks.muted + "13",
} as const;
