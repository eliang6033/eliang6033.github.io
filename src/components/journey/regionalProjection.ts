import extents from "../../../scripts/terrain-extents.json";
import { atlasInks } from "../../config/atlasTheme";
import { palettes, type TravelView } from "../travelDots";

const rad = Math.PI / 180;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function smooth(a: number, b: number, time: number) {
  const t = Math.max(0, Math.min(1, (time - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Register the actual SVG to the sphere, including viewBox letterboxing.
// The map generator uses a linear lon/lat projection. The terrain image is
// its registration rectangle, not necessarily the centre of the SVG (USA).
export function createProjection(
  canvas: HTMLCanvasElement, svg: SVGSVGElement, iso: "CHN" | "USA",
  focus: TravelView, samples: TravelView[],
) {
  const ctx = canvas.getContext("2d");
  const image = svg.querySelector("image");
  // A resize during flight must sample the destination, not the last frame.
  svg.style.removeProperty("transform");
  const screen = svg.getScreenCTM();
  const bounds = canvas.getBoundingClientRect();
  if (!image || !ctx || !screen || !bounds.width || !bounds.height) return null;
  // Convert the SVG's viewport transform to canvas CSS pixels once, removing
  // any shared chapter translation and scale before the flight is sampled.
  const local = new DOMMatrix()
    .scale(canvas.clientWidth / bounds.width, canvas.clientHeight / bounds.height)
    .translate(-bounds.left, -bounds.top);
  const matrix = local.multiply(screen);
  const [west, south, east, north] = iso === "CHN" ? extents.china : extents.contiguous;
  const { x, y, width, height } = image.getBBox();
  const unitX = width / (east - west), unitY = height / (north - south);
  const origin = new DOMPoint(x + unitX * (focus.lng - west), y + unitY * (north - focus.lat)).matrixTransform(matrix);
  const box = svg.getBoundingClientRect();
  const corner = new DOMPoint(box.left, box.top).matrixTransform(local);
  svg.style.transformOrigin = `${origin.x - corner.x}px ${origin.y - corner.y}px`;
  const finalRadius = matrix.d * unitY / rad;
  const cb = Math.cos(focus.lat * rad), sb = Math.sin(focus.lat * rad);
  function project({ lng, lat }: TravelView) {
    const delta = (lng - focus.lng) * rad;
    const h = Math.cos(lat * rad), v = Math.sin(lat * rad), z = h * Math.cos(delta);
    const sx = h * Math.sin(delta), sy = z * sb - v * cb;
    const depth = v * sb + z * cb;
    return {
      sx, sy, flatX: delta * unitX / unitY, flatY: (focus.lat - lat) * rad,
      shade: Math.min(5, Math.floor(1 + 4.2 * depth - sx * .9 - sy * 1.7)),
      size: .0098 * 1.13 * (.4 + .64 * Math.sqrt(depth)),
    };
  }

  // Alaska is a separate inset in the final map; it must not fly across Canada.
  const dots = samples.filter(p => p.lng >= west && p.lng <= east && p.lat >= south && p.lat <= north).map(project);
  // Both local generators emit absolute M/L rings. Reproject their vertices,
  // rather than cross-fading two incompatible silhouettes.
  const rings = Array.from(svg.querySelectorAll(".china-region-map__outline path")).flatMap(path =>
    (path.getAttribute("d") ?? "").split("M").slice(1).map(ring =>
      Array.from(ring.matchAll(/([\d.]+) ([\d.]+)/g), ([, px, py]) =>
        project({ lng: west + (+px - x) / unitX, lat: north - (+py - y) / unitY }))),
  );
  const ratio = Math.min(window.devicePixelRatio, 2);
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  ctx.scale(ratio, ratio);

  const draw = (cx: number, cy: number, radius: number, t: number) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // The flat photograph and the last spherical samples now use a single
    // lens. Zoom continues through the dissolve without a second coastline.
    svg.style.transform = t > .38 && t < 1 ? `scale(${radius / finalRadius})` : "";
    const appear = smooth(.15, .32, t);
    if (!appear || t >= 1) return;
    const flatten = smooth(.22, .53, t);
    const ox = mix(cx, origin.x, flatten), oy = mix(cy, origin.y, flatten);
    ctx.beginPath();
    for (const ring of rings) {
      for (const p of ring) {
        const x = ox + radius * mix(p.sx, p.flatX, flatten);
        const y = oy + radius * mix(p.sy, p.flatY, flatten);
        if (p === ring[0]) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
    ctx.globalAlpha = appear * (1 - smooth(.51, .73, t));
    ctx.fillStyle = atlasInks["globe-rim"];
    ctx.fill("evenodd");
    ctx.globalAlpha = appear * (1 - smooth(.58, .86, t)) * .83;
    ctx.strokeStyle = atlasInks["chapter-edge"];
    ctx.lineWidth = 1.15;
    ctx.stroke();
    for (const p of dots) {
      // Dissolve into the relief from west to east, never all at once.
      const sweep = .16 * p.flatX + .055 * p.flatY;
      const reveal = smooth(.53 + sweep, .8 + sweep, t);
      const side = radius * p.size * (1 - .86 * reveal);
      ctx.globalAlpha = appear * (1 - reveal);
      ctx.fillStyle = palettes[1][p.shade];
      ctx.fillRect(ox + radius * mix(p.sx, p.flatX, flatten) - side / 2,
        oy + radius * mix(p.sy, p.flatY, flatten) - side / 2, side, side);
    }
  };
  return { finalRadius, draw };
}
