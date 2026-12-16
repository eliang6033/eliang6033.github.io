import { travelLocations } from "../../data/travel";
import type { TravelView } from "../travelDots";

export const flightOrigin = { lat: 20.028, lng: 110.33 };
type Globe = TravelView & { x: number; y: number; radius: number };
const rad = Math.PI / 180;
function smooth(a: number, b: number, t: number) {
  const f = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return f * f * (3 - 2 * f);
}

// Illustrative departures, not an itinerary. Alternate headings at takeoff
// and fan out the European routes before they converge near the horizon.
type Flight = { start: number; speed: number; bow: number };
const departures: Record<string, Flight> = {
  SGP: { start: .000, speed: .45, bow:  .044 },
  POL: { start: .032, speed: .91, bow:  .185 },
  MEX: { start: .064, speed: .78, bow:  .600 },
  AUT: { start: .096, speed: .87, bow: -.130 },
  JPN: { start: .128, speed: .68, bow:  .050 },
  DNK: { start: .160, speed: .96, bow:  .315 },
  FRA: { start: .192, speed: .86, bow: -.490 },
  USA: { start: .224, speed: 1.44, bow: .175 },
  DEU: { start: .256, speed: 1.08, bow: .086 },
  CHE: { start: .288, speed: 1.18, bow: -.285 },
  CAN: { start: .320, speed: 1.38, bow: -.028 },
  NLD: { start: .352, speed: 1.12, bow: -.075 },
  CHN: { start: .384, speed: .73, bow:  .013 },
};
const flights = travelLocations.map(({ isoCode, coordinates }) => ({
  ...(departures[isoCode] ?? { start: .2, speed: 1, bow: 0 }),
  endPoint: coordinates,
}));

// Swept wings, nacelles and tail, with nose facing right. Cache the contours
// lazily so importing the travel scene doesn't require a rendering context.
let jet: Path2D | undefined;
function aircraft(ctx: CanvasRenderingContext2D, bank: number) {
  jet ??= new Path2D(
    "M11 0 Q10.5 -1.65 7 -1.65 H3 L1.3 -4 H2 V-5.4 H.2 L-3.8 -10.2 H-5.3 " +
    "L-2 -1.55 -6.7 -1 -9.45 -4.15 H-10.8 L-9.65 0 -10.8 4.15 H-9.45 " +
    "L-6.7 1 -2 1.55 -5.3 10.2 H-3.8 L.2 5.4 H2 V4 H1.3 L3 1.65 H7 Q10.5 1.65 11 0Z",
  );
  ctx.scale(1, 1 - .10 * Math.abs(bank));
  ctx.lineWidth = 1.55;
  ctx.strokeStyle = "rgba(5,24,29,.92)";
  ctx.stroke(jet);
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#fffef4";
  ctx.fill(jet);
  ctx.scale(1, bank > 0 ? 1 : -1);
  ctx.beginPath();
  ctx.moveTo(2.35, 1.55); ctx.lineTo(-4.9, 9.8); ctx.lineTo(-2, 1.55);
  ctx.fillStyle = "#ffde91";
  ctx.fill();
  ctx.fillStyle = "#324342";
  ctx.beginPath();
  ctx.ellipse(8.4, 0, .48, .96, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function paintAirTrails(ctx: CanvasRenderingContext2D, globe: Globe, progress: number) {
  if (progress <= 0 || progress >= 1 || globe.radius <= 0) return;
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
  const size = 1.19 + .5 * smooth(320, 820, span);
  const opacity = ctx.globalAlpha * (1 - smooth(.83, .997, progress));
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

    // Pace the flights in screen lengths so they stay in view as the camera
    // recedes. Once a flight lands the whole route stays anchored to Earth.
    const head = Math.min(1, elapsed * speed * span / (radius * angle));
    const dx = (origin.y * to.z - origin.z * to.y) / chord;
    const dy = (origin.z * to.x - origin.x * to.z) / chord;
    const dz = (origin.x * to.y - origin.y * to.x) / chord;
    const point = (t: number) => {
      const a = Math.sin((1 - t) * angle) / chord, b = Math.sin(t * angle) / chord;
      const d = bow * Math.sin(t * Math.PI);
      const scale = radius / Math.sqrt(1 + d * d);
      return {
        x: x + scale * (a * origin.x + b * to.x + d * dx),
        y: y + scale * (a * origin.y + b * to.y + d * dy),
        z: a * origin.z + b * to.z + d * dz,
      };
    };

    const from = point(0);
    if (from.z <= 0) continue;
    let tip = from;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    // Fixed samples keep the arc still even as the jet passes the horizon.
    for (let i = 1; i <= 48; i++) {
      const t = Math.min(head, i / 48);
      tip = point(t);
      if (tip.z <= 0) break;
      ctx.lineTo(tip.x, tip.y);
      if (t === head) break;
    }
    const ink = ctx.createLinearGradient(from.x, from.y, tip.x, tip.y);
    ink.addColorStop(0, "#ffd077d9");
    ink.addColorStop(.55, "#ffda78");
    ink.addColorStop(1, "#ffffdf");
    ctx.globalAlpha = opacity * smooth(0, .08, elapsed);
    ctx.strokeStyle = "#ffcd6838";
    ctx.lineWidth = 5.3 * size;
    ctx.stroke();
    ctx.strokeStyle = "#0e272ba8";
    ctx.lineWidth = 2.9 * size;
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.64 * size;
    ctx.stroke();

    const alpha = ctx.globalAlpha * smooth(.08, .4, tip.z) * (1 - smooth(.76, 1, head));
    if (alpha <= 0) continue;
    const prev = point(head - .002);
    jets.push({ tip, alpha, heading: Math.atan2(tip.y - prev.y, tip.x - prev.x),
      bank: Math.sign(bow) * Math.sin(head * Math.PI) });
  }
  if (origin.z > 0) {
    ctx.globalAlpha = opacity * smooth(0, .06, progress);
    ctx.fillStyle = "#ffda78";
    ctx.strokeStyle = "#10292b";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x + radius * origin.x, y + radius * origin.y, 3.1 * size, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  // Paint the aircraft last so the origin and trails never cover their wings.
  for (const { tip, alpha, heading, bank } of jets) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(tip.x, tip.y);
    ctx.rotate(heading);
    ctx.scale(size, size);
    ctx.shadowColor = "rgba(6,23,25,.74)";
    ctx.shadowBlur = 3 * transform.a;
    ctx.shadowOffsetY = 2.4 * transform.d;
    aircraft(ctx, bank);
    ctx.restore();
  }
  ctx.restore();
}
