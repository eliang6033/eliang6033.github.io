import paris from "../assets/folio/reel/paris.webp";
import hongyadong from "../assets/folio/reel/hongyadong.webp";
import zaandam from "../assets/folio/reel/zaandam.webp";
import nyhavn from "../assets/folio/reel/nyhavn.webp";
import supertrees from "../assets/folio/reel/supertrees.webp";

// Five travelling frames before the live valley reflection. Coordinates are
// from the top left; a smaller span crops tighter on the landmark.
export const filmFrames = [
  { src: paris,      x: .57, y: .23,  span: 1,   portraitSpan: 1 },
  { src: hongyadong, x: .52, y: .21,  span: .82, portraitSpan: .66 },
  { src: zaandam,    x: .63, y: .985, span: .83, portraitSpan: .72 },
  { src: nyhavn,     x: .55, y: .88,  span: 1,   portraitSpan: 1 },
  { src: supertrees, x: .44, y: .40,  span: 1,   portraitSpan: 1 },
] as const;

// Controls for the opening sequence; the same labels apply to its static fallback.
export const introContent = {
  title: "Introduction",
  filmTitle: { marker: "Prologue", lead: "The world", emphasis: "I see." },
  scene: "A strip of travel photographs leads into an alpine valley reflected in one of a robot’s lenses. Earth emerges in the other.",
  introLength: (seconds: number) => `${seconds}s intro`,
  skip: "Skip",
} as const;
