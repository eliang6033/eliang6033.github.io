// Only called by the Favorite Frames click, never by the globe preload.
export function loadRoll(page: number, retry = false) {
  const image = new Image();
  image.decoding = "async";
  image.src = "/favorite-frames/roll-" + (page + 1) + ".webp" + (retry ? "?retry=1" : "");
  return image;
}

export async function prepareStock(useLens: boolean) {
  const first = loadRoll(0);
  const ready = first.decode().then(() => true, () => false);
  const shutter = useLens
    ? await import("./precisionLens").then(module => module.shutterLens).catch(() => undefined)
    : undefined;
  // Regional maps and reduced motion use a short fade, with no focusing time.
  if (!shutter && !await ready) throw new Error("Could not load photos");
  return { ready, shutter, rolls: new Map([[0, first]]) };
}

export type Stock = Awaited<ReturnType<typeof prepareStock>>;
