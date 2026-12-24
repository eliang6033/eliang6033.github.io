// Each index is one square in the four-column photo atlas. Restore the original
// aspect before framing it. x and y position a crop within the spare space.
export const filmFrames = [
  { name: "Paris", country: "France", aspect: .75, x: .53, y: .17 },
  { name: "Zaandam", country: "Netherlands", aspect: .75, x: .60, y: .98 },
  { name: "Copenhagen", country: "Denmark", aspect: 4/3, x: .53, y: .68 },
  { name: "Singapore", country: "", aspect: 4/3, x: .37, y: .28 },
  { name: "Xinjiang", country: "China", aspect: .75, x: .50, y: .77 },
  { name: "Versailles", country: "France", aspect: 4/3, x: .66, y: .26 },
  { name: "Berlin", country: "Germany", aspect: .75, x: .54, y: .53 },
  { name: "Arizona", country: "USA", aspect: .75, x: .50, y: .44 },
  { name: "Alberta", country: "Canada", aspect: .97, x: .55, y: .73 },
  { name: "Heilongjiang", country: "China", aspect: 4/3, x: .62, y: .56 },
  { name: "Bryce Canyon", country: "USA", aspect: .75, x: .47, y: .49 },
  { name: "Yellowstone", country: "USA", aspect: .75, x: .50, y: .10 },
  { name: "Zaanse Schans", country: "Netherlands", aspect: .75, x: .54, y: .445 },
  { name: "Grant Grove", country: "USA", aspect: .75, x: .45, y: .78 },
] as const;

// Controls for the opening sequence; the same labels apply to its static fallback.
export const introContent = {
  title: "Introduction",
  filmTitle: { marker: "Prologue", lead: "The world", emphasis: "I see." },
  scene: "The camera pulls back from travel photographs to reveal the film reflected in one robot eye, then moves into the other eye to reveal Earth.",
  introLength: (seconds: number) => `${seconds}s intro`,
  pause: "Pause",
  play: "Play",
  skip: "Skip",
} as const;
