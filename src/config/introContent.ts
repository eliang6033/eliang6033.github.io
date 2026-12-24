// The atlas contains the common crop for each photo. Restore its aspect ratio
// and anchor the remaining viewport-dependent trim with x and y.
export const filmFrames = [
  { name: "Paris", country: "France", aspect: .75, x: .53, y: .17 },
  { name: "Zaandam", country: "Netherlands", aspect: .75, x: .705, y: .956 },
  { name: "Copenhagen", country: "Denmark", aspect: 4/3, x: .51, y: .50 },
  { name: "Singapore", country: "", aspect: 4/3, x: .37, y: .28 },
  { name: "Xinjiang", country: "China", aspect: .75, x: .546, y: .777 },
  { name: "Versailles", country: "France", aspect: 4/3, x: .98, y: .135 },
  { name: "Berlin", country: "Germany", aspect: .75, x: .652, y: .477 },
  { name: "Arizona", country: "USA", aspect: .75, x: .50, y: .44 },
  { name: "Alberta", country: "Canada", aspect: .97, x: .5, y: .68 },
  { name: "Heilongjiang", country: "China", aspect: 4/3, x: .62, y: .56 },
  { name: "Bryce Canyon", country: "USA", aspect: .75, x: .47, y: .49 },
  { name: "Yellowstone", country: "USA", aspect: .75, x: .01, y: .294 },
  { name: "Zaanse Schans", country: "Netherlands", aspect: .75, x: .583, y: .466 },
  { name: "Napa Valley", country: "USA", aspect: .75, x: .38, y: .24 },
] as const;

// Controls for the opening sequence; the same labels apply to its static fallback.
export const introContent = {
  title: "Introduction",
  filmTitle: { marker: "Prologue", lead: "The world", emphasis: "I see." },
  scene: "The camera pulls back from travel photographs to reveal the film reflected in one robot eye, then moves into the other eye to reveal Earth.",
  // The page is interactive around 10.3s; only the type finishes behind it.
  introLength: "10s intro",
  pause: "Pause",
  play: "Play",
  skip: "Skip",
} as const;
