import dotsUrl from "../assets/journey/travel-dots.bin?url";
import { getTravelMapTier, travelLocationByIsoCode } from "../data/travel";
import type { IsoAlpha3Code } from "../types/travel";

export interface TravelView {
  lat: number;
  lng: number;
}

export const defaultTravelView: TravelView = { lat: 25, lng: 54 };
const rad = Math.PI / 180;
const greens = ["#627e73", "#708d7e", "#88a79b", "#9cbcaf", "#b6cfc2", "#dce5d6"];
const golds  = ["#887650", "#ad9563", "#c6ab73", "#ddb972", "#f9cf8b", "#ffe6ab"];
const blues  = ["#4f7991", "#5c8dad", "#79abc9", "#8fbfdb", "#a7d1ee", "#c1e4ff"];
export const palettes = [greens, golds, blues] as const;
export const seaColors = ["#385849", "#1c3831", "#10271f", "#2e5147"] as const;
export const globeRadiusRatio = .43;

// ISO table (count, then three ASCII bytes per country), followed by 5-byte
// samples: longitude and latitude (int16 × 0.01°) and a 1-based country slot.
async function fetchPoints() {
  const response = await fetch(dotsUrl);
  if (!response.ok) throw new Error("Travel preview data unavailable");
  const data = new DataView(await response.arrayBuffer());
  const slotCount = data.getUint8(0);
  const start = 1 + slotCount * 3;
  const slotInks = new Uint8Array(slotCount + 1);
  const samples: Record<"CHN" | "USA", TravelView[]> = { CHN: [], USA: [] };
  const bySlot: TravelView[][] = [];
  for (let slot = 1; slot <= slotCount; slot++) {
    const b = 1 + (slot - 1) * 3;
    const code = String.fromCharCode(data.getUint8(b), data.getUint8(b + 1), data.getUint8(b + 2));
    const location = travelLocationByIsoCode.get(code as IsoAlpha3Code);
    if (code === "CHN" || code === "USA") bySlot[slot] = samples[code];
    if (location) slotInks[slot] = getTravelMapTier(location) === "chapter" ? 1 : 2;
  }
  const count = (data.byteLength - start) / 5;
  if (!Number.isInteger(count)) throw new Error("Invalid travel preview data");
  const coords = new Float32Array(count * 3);
  const inks = new Uint8Array(count);
  for (let i = 0; i < count; ++i) {
    const offset = start + i * 5;
    const lon = data.getInt16(offset, true) * rad / 100;
    const lat = data.getInt16(offset + 2, true) * rad / 100;
    coords[i * 3] = Math.cos(lat) * Math.sin(lon);
    coords[i * 3 + 1] = Math.sin(lat);
    coords[i * 3 + 2] = Math.cos(lat) * Math.cos(lon);
    const slot = data.getUint8(offset + 4);
    inks[i] = slotInks[slot];
    bySlot[slot]?.push({ lng: lon / rad, lat: lat / rad });
  }
  return { coords, inks, samples };
}

let cached: ReturnType<typeof fetchPoints> | undefined;
export function loadTravelPoints() {
  return cached ??= fetchPoints().catch((error: unknown) => { cached = undefined; throw error; });
}

/** No renderer loop; only size changes and user drags request a frame. */
export function mountTravelDots(canvas: HTMLCanvasElement, getView: () => TravelView) {
  const ctx = canvas.getContext("2d");
  let points: Awaited<ReturnType<typeof fetchPoints>> | undefined;
  let frame = 0;
  let disposed = false;

  function paint() {
    frame = 0;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!ctx || disposed || !width || !height) return;
    const density = Math.max(2, Math.min(3, Math.max(window.devicePixelRatio || 1, 640 / width)));
    const w = Math.round(width * density), h = Math.round(height * density);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) * globeRadiusRatio;
    const { lat, lng } = getView();
    const ca = Math.cos(lng * rad), sa = Math.sin(lng * rad);
    const cb = Math.cos(lat * rad), sb = Math.sin(lat * rad);
    ctx.clearRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(cx, cy, r * .82, cx, cy, r * 1.17);
    glow.addColorStop(0, "#23382f00");
    glow.addColorStop(.53, "#464a321b");
    glow.addColorStop(1, "#23382f00");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.17, 0, 2 * Math.PI); ctx.fill();
    const surface = ctx.createRadialGradient(cx - r * .37, cy - r * .47, r * .03, cx + r * .08, cy + r * .08, r * 1.1);
    surface.addColorStop(0, seaColors[0]);
    surface.addColorStop(.6, seaColors[1]);
    surface.addColorStop(.88, seaColors[2]);
    surface.addColorStop(1, seaColors[3]);
    ctx.fillStyle = surface;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = "#cdd2b6ab"; ctx.lineWidth = .7 * density; ctx.stroke();

    ctx.beginPath(); ctx.strokeStyle = "#d5e5cb44"; ctx.lineWidth = .48 * density;
    let penDown = false;
    function trace(latitude: number, longitude: number) {
      const latRad = latitude * rad, delta = (longitude - lng) * rad;
      const horizontal = Math.cos(latRad), north = Math.sin(latRad), front = horizontal * Math.cos(delta);
      if (north * sb + front * cb < 0) { penDown = false; return; }
      const x = cx + r * horizontal * Math.sin(delta), y = cy - r * (north * cb - front * sb);
      if (penDown) ctx!.lineTo(x, y); else ctx!.moveTo(x, y);
      penDown = true;
    }
    for (let y = -75; y <= 75; y += 15) {
      penDown = false;
      for (let x = -180; x <= 180; x += 2) trace(y, x);
    }
    for (let x = -180; x < 180; x += 15) {
      penDown = false;
      for (let y = -90; y <= 90; y += 2) trace(y, x);
    }
    ctx.stroke();
    if (!points) return;
    const { coords, inks } = points;
    for (let i = 0, k = 0; i < inks.length; ++i, k += 3) {
      const x = coords[k], y = coords[k + 1], z = coords[k + 2];
      const front = z * ca + x * sa, depth = y * sb + front * cb;
      if (depth <= .025) continue;
      const xx = x * ca - z * sa, yy = y * cb - front * sb;
      const shade = Math.max(0, Math.min(5, Math.floor(1 + 4.2 * depth - xx * .9 + yy * 1.7)));
      const side = r * .0098 * (.4 + .64 * Math.sqrt(depth)) * (inks[i] ? 1.13 : 1);
      ctx.fillStyle = palettes[inks[i]][shade];
      ctx.fillRect(cx + r * xx - side / 2, cy - r * yy - side / 2, side, side);
    }
  }

  function redraw() {
    if (!disposed && !frame) frame = requestAnimationFrame(paint);
  }
  if (ctx) {
    redraw();
    loadTravelPoints().then(data => { if (!disposed) { points = data; redraw(); } })
      .catch(() => { /* The sphere and native Journey button work without the dot asset. */ });
  }
  const resize = new ResizeObserver(redraw);
  resize.observe(canvas);
  return {
    redraw,
    dispose: () => { disposed = true; resize.disconnect(); cancelAnimationFrame(frame); },
  };
}
