import { useId } from "react";

interface RegionalTerrainProps {
  src: string;
  paths: string[];
  frame?: [number, number, number, number];
}

/** Decorative only: the overlying province/state paths retain all interaction. */
export function RegionalTerrain({ src, paths, frame }: RegionalTerrainProps) {
  const clipId = useId();
  const lightId = useId();
  if (!frame) return null; // A previously cached outline may have no raster frame.
  const [x, y, width, height] = frame;

  return (
    <g className="regional-terrain" aria-hidden="true" pointerEvents="none">
      <defs>
        <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
          {/* A single compound clip avoids a synchronous boolean union of
              dozens of coastline paths on the first visible frame. */}
          <path d={paths.join(" ")} clipRule="evenodd" />
        </clipPath>
        <linearGradient id={lightId} x1="0" y1="0" x2="1" y2="0.85">
          <stop stopColor="#ffdfa0" stopOpacity=".23" />
          <stop offset=".42" stopColor="#ffdea0" stopOpacity=".03" />
          <stop offset="1" stopColor="#070f19" stopOpacity=".41" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <image href={src} x={x} y={y} width={width} height={height} preserveAspectRatio="none" />
        <rect x={x} y={y} width={width} height={height} fill={`url(#${lightId})`} />
      </g>
    </g>
  );
}
