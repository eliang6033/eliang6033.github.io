// Shared by the lens and the portrait. The centre of the optical axis
// coincides with the centre of a cell, even while the camera is moving.
export const cellsPerRadius = 28;
export const portraitAxis = .405;

// Shutter progress, not wall time: a faint grid at sunrise, half revealed
// as "The world machines see." becomes legible, resolved before it fades.
export function earthPixelMix(t: number) {
  return smooth((t - .16) / (.475 - .16));
}

// Spatial noise, never frame noise: dragging the timeline backwards returns
// every point to exactly the same position and size.
export function grain(x: number, y: number) {
  let seed = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  seed = Math.imul(seed ^ (seed >>> 13), 1274126177);
  return ((seed ^ (seed >>> 16)) >>> 0) / 4294967296;
}

export function smooth(value: number) {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
}
