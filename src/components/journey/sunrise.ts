import type { CSSProperties } from "react";

// Coordinates in the full, uncropped Haikou photograph, measured from the top left.
export const sun = { x: .762, y: .464 };
// Level the horizon in the viewport, without resampling the source file.
export const roll = 2.8 * Math.PI / 180;
export const startZoom = 1.04;
export const photoHandoff = 1.43;
export const sunriseStyle = {
  "--shore-focus": `${sun.x * 100}% 50%`,
  "--shore-roll": `${roll}rad`,
  "--shore-zoom": startZoom,
} as CSSProperties;
