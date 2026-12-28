import { travelLocations } from "../../data/travel";
import type { TravelView } from "../travelDots";
import { paintPlane } from "./aircraft";
import { smooth } from "./regionalProjection";

export const flightOrigin = { lat: 20.028, lng: 110.33 };
type Globe = TravelView & { x: number; y: number; radius: number };
const rad = Math.PI / 180;

// Take off by the first year listed on the globe. Within the same year
// alternate headings for separation, not an invented month-by-month itinerary.
type Route = { speed: number; bow: number };
const routes: Record<string, Route> = {
  CHN: { speed: .55, bow: -.024 },
  JPN: { speed: .86, bow:  .05 },
  CAN: { speed: 1.18, bow: -.035 },
  USA: { speed: 1.09, bow: .16 },
  MEX: { speed: .91, bow:  .75 },
  AUT: { speed: 1.06, bow: -.145 },
  DNK: { speed: 1.04, bow: .332 },
  NLD: { speed: 1.14, bow: -.075 },
  FRA: { speed: .94, bow: -.56 },
  DEU: { speed: 1.18, bow: .026 },
  CHE: { speed: 1.13, bow: -.32 },
  POL: { speed: 1.2, bow:  .133 },
  SGP: { speed: .57, bow:  .067 },
};
const headings = Object.keys(routes);
const flights = [...travelLocations]
  .sort((a, b) => parseInt(a.year, 10) - parseInt(b.year, 10)
    || headings.indexOf(a.isoCode) - headings.indexOf(b.isoCode))
  .map(({ isoCode, coordinates }, index) => ({
    ...(routes[isoCode] ?? { speed: 1, bow: 0 }),
    // Give the first, larger jet room to bank, then settle into a steady rhythm.
    start: .032 * index + .06 * (1 - Math.exp(-.78 * index)),
    endPoint: coordinates,
  }));

type Sample = { x: number; y: number; z: number };

// Keep the exposure on the sphere after the jet has landed or passed
// over the horizon. Clip the last segment at the limb, never through it.
function trace(ctx: CanvasRenderingContext2D, point: (t: number) => Sample,
    head: number, opacity: number, width: number) {
  if (opacity <= 0) return;
  const from = point(0);
  if (from.z <= 0) return;
  let end = from;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  const steps = 64;
  for (let i = 1; i <= steps; ++i) {
    const t = Math.min(i / steps, head);
    const p = point(t);
    if (p.z <= 0) {
      const u = end.z / (end.z - p.z);
      end = { x: end.x + (p.x - end.x) * u, y: end.y + (p.y - end.y) * u, z: 0 };
      ctx.lineTo(end.x, end.y);
      break;
    }
    end = p;
    ctx.lineTo(p.x, p.y);
    if (t === head) break;
  }
  // Thin the ink at the shared origin so the 13 arcs don't form a bright knot.
  const silver = ctx.createLinearGradient(from.x, from.y, end.x, end.y);
  silver.addColorStop(0, "#ecf8f242");
  silver.addColorStop(.28, "#e9f6f0ae");
  silver.addColorStop(.82, "#f6fcf5de");
  silver.addColorStop(1, `rgba(246, 252, 245, ${.25 + .65 * smooth(0, .12, end.z)})`);
  ctx.globalAlpha = opacity;
  ctx.lineWidth = width;
  ctx.strokeStyle = silver;
  ctx.stroke();
}

// Trace backwards from the engines. Let the two white wisps feather into
// one, then break up into the atlas grain as the camera reaches orbit.
// No particles to accumulate: each frame is a pure function of scroll.
function contrails(ctx: CanvasRenderingContext2D, point: (t: number) => Sample,
    head: number, reach: number, size: number, distance: number, opacity: number) {
  if (opacity <= 0) return;
  const tip = point(head);
  const end = point(head - reach);
  const length = Math.hypot(tip.x - end.x, tip.y - end.y);
  if (length < 5) return;
  const vapour = ctx.createLinearGradient(tip.x, tip.y, end.x, end.y);
  vapour.addColorStop(0, "#fffff5");
  vapour.addColorStop(.25, "#eaf7ee99");
  vapour.addColorStop(.65, "#e3f1ed32");
  vapour.addColorStop(1, "#e3f1ed00");
  ctx.strokeStyle = vapour;
  const dissolve = smooth(.55, .81, distance);
  const left = new Path2D(), right = new Path2D();
  const steps = 32;
  let prev = tip;
  for (let i = 1; i <= steps; i++) {
    const age = i / steps;
    const p = point(head - reach * age);
    const dx = prev.x - p.x, dy = prev.y - p.y;
    const spread = size * (6.5 - 4 * distance) * (1 - .96 * smooth(.02, .71, age));
    const k = spread / Math.max(.01, Math.hypot(dx, dy));
    if (i === 1) {
      left.moveTo(p.x + dy * k, p.y - dx * k);
      right.moveTo(p.x - dy * k, p.y + dx * k);
    } else {
      left.lineTo(p.x + dy * k, p.y - dx * k);
      right.lineTo(p.x - dy * k, p.y + dx * k);
    }
    if (dissolve > 0 && i % 2 === 0) {
      const speck = size * (3 + 3 * dissolve);
      ctx.fillStyle = "#f6fbef";
      ctx.globalAlpha = opacity * dissolve * (1 - age) * .96;
      ctx.fillRect(p.x - speck / 2, p.y - speck / 2, speck, speck);
    }
    prev = p;
  }
  left.addPath(right);
  const ink = opacity * (1 - dissolve * .88) * smooth(5, 26, length);
  ctx.globalAlpha = ink * .14;
  ctx.lineWidth = size * 8;
  ctx.stroke(left);
  ctx.globalAlpha = ink * .29;
  ctx.lineWidth = size * 4;
  ctx.stroke(left);
  ctx.globalAlpha = ink * .73;
  ctx.lineWidth = size * 1.65;
  ctx.stroke(left);
}

export function paintAirTrails(ctx: CanvasRenderingContext2D, globe: Globe, progress: number) {
  if (progress <= 0 || globe.radius <= 0) return;
  const { x, y, lat, lng, radius } = globe;
  const north = Math.sin(lat * rad), equator = Math.cos(lat * rad);
  function project(point: TravelView) {
    const a = point.lat * rad, b = (point.lng - lng) * rad;
    const r = Math.cos(a), h = Math.sin(a), f = r * Math.cos(b);
    return { x: r * Math.sin(b), y: f * north - h * equator, z: f * equator + h * north };
  }

  const origin = project(flightOrigin);
  const transform = ctx.getTransform();
  const span = Math.min(ctx.canvas.width / transform.a, ctx.canvas.height / transform.d);
  const height = smooth(.11, .78, progress);
  const size = Math.min(.96, span / 800) * (1 - .44 * height);
  const turn = .49 * (1 - smooth(.28, .68, progress));
  const opacity = ctx.globalAlpha;
  const weight = Math.min(1.45, Math.max(.95, span / 655));
  const jets = [];
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  for (const { start, endPoint, bow, speed } of flights) {
    const elapsed = progress - start;
    if (elapsed <= 0) continue;
    const to = project(endPoint);
    const angle = Math.acos(Math.min(1, origin.x * to.x + origin.y * to.y + origin.z * to.z));
    const chord = Math.sin(angle);
    if (chord < .001) continue;

    const travel = elapsed * speed * span / (radius * angle);
    const head = Math.min(1, travel);
    const dx = (origin.y * to.z - origin.z * to.y) / chord;
    const dy = (origin.z * to.x - origin.x * to.z) / chord;
    const dz = (origin.x * to.y - origin.y * to.x) / chord;
    const point = (t: number) => {
      const a = Math.sin((1 - t) * angle) / chord, b = Math.sin(t * angle) / chord;
      const d = bow * Math.sin(t * Math.PI);
      const scale = radius / Math.sqrt(1 + d * d);
      // Ease out of a bank over the coast before following Earth's curvature.
      const px = scale * (a * origin.x + b * to.x + d * dx) - radius * origin.x;
      const py = scale * (a * origin.y + b * to.y + d * dy) - radius * origin.y;
      const lean = turn * (1 - smooth(0, .35, Math.hypot(px, py) / span)) * (1 - t);
      const u = Math.cos(lean), v = Math.sin(lean);
      return {
        x: x + radius * origin.x + px * u - py * v,
        y: y + radius * origin.y + py * u + px * v,
        z: a * origin.z + b * to.z + d * dz,
      };
    };

    const takeoff = smooth(0, .058, elapsed);
    trace(ctx, point, head, opacity * takeoff * (.47 + .44 * height), weight);
    if (travel >= 1.14 || progress >= .93) continue;
    const tip = point(head);
    if (tip.z <= 0) continue;
    const prev = point(head - .001);
    const heading = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    const lead = start === 0 ? 1 + .28 * (1 - smooth(.06, .29, progress)) : 1;
    const bank = Math.sign(bow) * Math.sin(Math.PI * smooth(0, .8, head + elapsed * .46));
    const scale = size * lead * (.64 + .36 * takeoff)
      * (1 - .3 * smooth(.36, .95, head)) * (.83 + .17 * tip.z);
    const visibility = opacity * takeoff * smooth(.02, .34, tip.z) * (1 - smooth(.76, .9, progress));
    const wake = Math.min(head, .23 * span / (radius * Math.hypot(angle, bow * Math.PI)));
    contrails(ctx, point, head, wake, scale, progress,
      visibility * (1 - smooth(.84, 1.14, travel)));

    const alpha = visibility * (1 - smooth(.72, .98, head));
    if (alpha > 0) jets.push({ tip, alpha, heading, bank, scale });
  }
  for (const { tip, alpha, heading, bank, scale } of jets) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(tip.x, tip.y);
    ctx.rotate(heading);
    ctx.scale(scale, scale);
    paintPlane(ctx, bank);
    ctx.restore();
  }
  ctx.restore();
}
