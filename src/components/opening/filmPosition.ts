import { filmFrames } from "../../config/introContent";

// Both renderers use the same film gate and close on frame five (Königssee).
export const projectorMs = 4300;
export const extraFilmMs = 2000;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function smooth(t: number) {
  const p = clamp(t);
  return p*p*(3-2*p);
}

// Integral of a smoothstep velocity ramp. The result is distance, with
// continuous velocity and acceleration where the film starts coasting.
function ramp(t: number, start: number, end: number) {
  const u = clamp((t-start)/(end-start));
  return (end-start)*u**3*(1-.5*u) + Math.max(t-end, 0);
}

// Use a single slow pass across the moving photographs. Ease back to
// normal time only as the valley comes to rest, before the eye pullback.
export function filmTimeMs(elapsed: number) {
  const start = 500, steady = 1500, settle = 4750, end = 6000;
  if (elapsed >= end) return elapsed - extraFilmMs;
  const distance = ramp(elapsed,start,steady) - ramp(elapsed,settle,end);
  const total = (settle+end)/2 - (start+steady)/2;
  return elapsed - extraFilmMs * distance / total;
}

export function frameCrop(index: number, aspect: number) {
  const frame = filmFrames[index];
  if (!frame) return { x: aspect <= .75 ? .39 : .5, y: 1, span: 1 };
  const tall = 1 - smooth((aspect-.6)/.77);
  return { x: frame.x, y: frame.y, span: frame.span + (frame.portraitSpan-frame.span)*tall };
}

export function filmPosition(t: number) {
  // Brake smoothly into the valley without a last kick of speed. The
  // midpoint of the braking ramp is where free-running film would hit it.
  const valley = filmFrames.length;
  const stop = 3.56;
  if (t >= stop) return valley;
  const feed = .087, drive = 1.7853, start = .194;
  const speed = feed + drive;
  const midpoint = (valley - start + .8*drive) / speed;
  const position = start + feed*t + drive*ramp(t,.2,1.4) - speed*ramp(t,2*midpoint-stop,stop);
  return position - .018 * Math.sin(2 * Math.PI * position) * smooth((t-.5)/1.15);
}

// Devices without WebGL: run a direct 2D print with the same exposure
// order. No extra canvas, timers or requests for fallback video.
export function paintFilm(c: CanvasRenderingContext2D, frames: HTMLImageElement[],
  valley: HTMLImageElement, w: number, h: number, t: number) {
  const tall = 1 - smooth((w/h-.6)/.77);
  const rise = smooth((t-.84)/1.1);
  const fill = smooth((t-3.02)/1.2);
  const strip = h * ((.35-.04*tall + .1*smooth(t/1.4) + (.445-.195*tall)*rise)*(1-fill) + fill/.778);
  const frameH = strip*.778;
  const frameW = frameH * (1.19 - .36*tall)*(1-fill) + w*fill;
  const pitch = frameW/.96;
  const pos = filmPosition(t);
  c.save();
  const dark = c.createRadialGradient(w*.78,h*.6,0,w*.78,h*.6,Math.max(w,h)*.75);
  dark.addColorStop(0,"#24382f");
  dark.addColorStop(1,"#030808");
  c.fillStyle = dark;
  c.fillRect(0,0,w,h);
  c.translate(w/2, h*(.5 + .256*(1-rise)));
  c.rotate(-.125*(1-fill)*(1-.65*tall));
  c.fillStyle = "#140f0c";
  c.fillRect(-w,-strip/2,w*2,strip);
  for (let i=0; i<=frames.length; i++) {
    const photo = frames[i] ?? valley;
    const left = (i-pos)*pitch-frameW/2;
    if (left > w || left+frameW < -w || !photo.naturalWidth) continue;
    const crop = frameCrop(i, w/h);
    const scale = Math.max(frameW/photo.naturalWidth, frameH/photo.naturalHeight) / crop.span;
    const sx = (photo.naturalWidth-frameW/scale)*crop.x;
    const sy = (photo.naturalHeight-frameH/scale)*crop.y;
    c.drawImage(photo,sx,sy,frameW/scale,frameH/scale,left,-frameH/2,frameW,frameH);
    for (let k=0; k<8; k++) {
      const x = left + k*pitch/8;
      c.fillStyle = Math.abs(x-w*.16)<w*.12 ? "#e7c18f" : "#6c6351";
      for (const edge of [-1,1]) c.fillRect(x,strip*(edge*.442-.024),pitch*.052,strip*.048);
    }
  }
  c.restore();
}
