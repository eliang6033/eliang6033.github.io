// Controls for the opening sequence; the same labels apply to its static fallback.
export const introContent = {
  title: "Introduction",
  filmTitle: { marker: "Prologue", lead: "The world", emphasis: "I see." },
  scene: "An alpine valley reflected in one of a robot’s lenses gives way to Earth in the other.",
  location: {
    name: "Königssee",
    region: "Bavaria, Germany",
    date: "2025-07",
    month: "July 2025",
  },
  introLength: (seconds: number) => `${seconds}s intro`,
  skip: "Skip",
} as const;
