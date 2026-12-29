import widePoster from "../../assets/folio/valley-fallback-wide.webp";
import tallPoster from "../../assets/folio/valley-fallback-tall.webp";
import { loadEarthSurface } from "../../data/earthSurface";
import type { buildObserver, LensTarget } from "./observer";
import { createPortraitReveal } from "./portraitReveal";
import { cellsPerRadius, pixelSpread, portraitAxis, smooth as smoothUnit } from "./pixelGrid";
import { earthPixelProgress, sunriseAxis } from "./firstLight";
import { createTextReveal, typeDurationMs } from "./textReveal";
import { cameraStartMs, filmTrimMs, filmTimeMs, paintFilm, printSheet, preparePrint, projectorMs, rollingSheet } from "./filmPosition";

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const ease = (t: number, lo: number, hi: number) => {
  const x = clamp((t - lo) / (hi - lo));
  return x * x * (3 - 2 * x);
};
const smooth = (lo: number, hi: number, t: number) => {
  const x = clamp((t - lo) / (hi - lo));
  return x ** 3 * (10 + x * (-15 + 6 * x));
};
// Keep exposure on wall time and retime the film and camera together.
const blackLeadMs = 200;
const stockBudgetMs = 3000;
const sourceDurationMs = 10000;
const pullTrimMs = 200;
const albumMs=2250, horizonMs=1250;
const reelTrimMs = 2000;
const pullbackHoldMs = 800;
const durationMs = sourceDurationMs - filmTrimMs - pullTrimMs + albumMs + horizonMs - reelTrimMs + pullbackHoldMs;

// Advance the negatives and the camera together. Return to 1x before
// crossing to the other eye so the sunrise keeps its original timing.
function reelTime(elapsedMs: number) {
  // Let the lens travel more slowly without holding a still or stretching the sunrise.
  const cameraMs = elapsedMs - pullbackHoldMs * ease(elapsedMs, 4240, 6500);
  return cameraMs + reelTrimMs * ease(cameraMs, 1000, 5500);
}

function sourceTime(elapsedMs: number) {
  // Take time only where the film advances and the horizon opens. Integral
  // of a ramped speed change: no pause or speed step in the camera move.
  const stretch=(start:number,width:number,ramp:number,extra:number)=>{
    const x=clamp(elapsedMs-start,0,width);
    const head=Math.min(x,width-x);
    const acc=head<ramp ? head*head/(2*ramp) : head-ramp/2;
    return extra*(x<=width/2?acc/(width-ramp):1-acc/(width-ramp));
  };
  const source = filmTimeMs(elapsedMs-stretch(2320,3550,480,albumMs)
    -stretch(6370+albumMs,2420,355,horizonMs));
  // Recover time only in the initial pullback. Resume the original clock
  // before the push into the second eye and its Earth reflection.
  return source + pullTrimMs * smooth(projectorMs, projectorMs + 1700, source);
}

const leadInMs = 3500, orbitMs = 4650;
// The controls and camera follow the handoff to the face, not the first Earth dots.
const skipEndMs = leadInMs + .525 * orbitMs;
const nameStartMs = leadInMs + 2780;
const cameraEndMs = leadInMs + 4700;
function cameraTime(sourceMs: number) {
  const u = (sourceMs - cameraStartMs) / (sourceDurationMs - cameraStartMs);
  return u * (cameraEndMs + 1000 * (1 - clamp(u)));
}
const shotTime = (ms: number) => (ms - leadInMs) / orbitMs + .077 * ease(ms, skipEndMs, cameraEndMs);
type Lens = { x: number; y: number; rx: number };

// Controls work while the film loads. Devices without WebGL use still projection.
export function startOpening(stage: HTMLElement, onClose: () => void, onPortraitNeeded: () => void, phone = false) {
  // Leave the title at real speed, then trim the album and dawn holds.
  // Both the glass and its reflection still share the same source clock.
  const playMs = phone ? 9300 : durationMs;
  const site = document.getElementById("site");
  const scene = stage.querySelector<HTMLElement>(".opening-scene")!;
  const filmTitle = scene.querySelector<HTMLElement>(".opening-film-title")!;
  const past=scene.querySelector<HTMLElement>(".opening-past")!;
  const future=scene.querySelector<HTMLElement>(".opening-future")!;
  const exposure = scene.querySelector<HTMLElement>(".opening-exposure")!;
  const portrait = site?.querySelector<HTMLElement>(".portrait");
  const photo = portrait?.querySelector("img");
  const still = stage.querySelector<HTMLElement>(".opening-still")!;
  const stillImage = still.querySelector("img")!;
  const room = stage.querySelector<HTMLImageElement>(".opening-stock")!;
  let contact: { sheet:HTMLCanvasElement; labels:HTMLCanvasElement; second:HTMLCanvasElement; roll:HTMLCanvasElement; newInk:HTMLCanvasElement } | undefined;
  function resizePrint() {
    if (contact) {
      printSheet(contact.sheet,room,width,height,4096,contact.labels,false,false,phone);
      rollingSheet(contact.roll,width,height,4096,phone);
      printSheet(contact.second,room,width,height,4096,contact.newInk,false,true,phone);
    }
  }
  let reflected: { x:number; y:number; r:number } | undefined;
  const model = stage.querySelector<HTMLCanvasElement>(".opening-model")!;
  const glass = stage.querySelector<HTMLCanvasElement>(".opening-glass")!;
  const controls = stage.querySelector<HTMLElement>(".opening-controls")!;
  const toggle = stage.querySelector<HTMLButtonElement>(".opening-toggle")!;
  const skip = stage.querySelector<HTMLButtonElement>(".opening-skip")!;
  const ctx = glass.getContext("2d");
  if (!ctx) { onClose(); return; }
  const locks = new AbortController();
  const { signal } = locks;
  let rig: ReturnType<typeof buildObserver> = null;
  let surface: HTMLImageElement | undefined;
  let target: LensTarget = { x: 0, y: 0, radius: 1 };
  let portraitBox: DOMRect | undefined;
  let live = true, completing = false, started = false;
  let stockReady = false, stockWaitMs = 0, decodedPlates = 0;
  let revealAt: number | undefined;
  let printOnCanvas = false;
  let width = 1, height = 1, position = 0;
  // Include initial shader/texture setup in the visible running time.
  let previous = performance.now(), visibleMs = 0;
  let frame = 0, paused = false;
  let eye: Lens | null = null, lastRigT = -1;
  let glassPainted = false;
  const priorFocus = document.activeElement;
  const returnFocus = priorFocus?.id === "replay" ? site?.querySelector<HTMLElement>(".identity") : priorFocus;
  const wasInert = site?.inert ?? false;
  if (site) site.inert = true;
  document.documentElement.classList.add("intro-playing");
  stage.focus({ preventScroll: true });
  const mosaic = portrait && photo ? createPortraitReveal(portrait, photo) : undefined;
  const lettering = site ? createTextReveal(site, phone) : undefined;

  function finish() {
    if (!live || completing) return;
    completing = true;
    onClose();
  }
  function measure() {
    width = Math.max(1, stage.clientWidth); height = Math.max(1, stage.clientHeight);
    // Only the child image moves. The figure gives a stable landing position,
    // even when the layout switches columns during the opening.
    portraitBox = portrait?.getBoundingClientRect();
    target = portraitBox?.width ? {
      x: portraitBox.left + portraitBox.width * .5,
      y: portraitBox.top + portraitBox.height * portraitAxis,
      radius: portraitBox.width * .44,
    } : { x: width / 2, y: height / 2, radius: Math.min(width,height)*.23 };
    const ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2700000 / (width * height)));
    glass.width = Math.round(width * ratio); glass.height = Math.round(height * ratio);
    ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
    rig?.resize(width, height);
    resizePrint();
    if (portraitBox) mosaic?.measure(portraitBox, target.radius);
    lettering?.measure();
    eye = null;
  }
  function fallbackLens(zoom: number, ms: number) {
    // Project both optical centres. Leave the print through the right
    // objective, then cross to the left one, just like the live model.
    // Only request a still if the live renderer is actually unavailable.
    const [url, w, h, x, y, r, rx, ry] = width < height
      ? [tallPoster, 900, 1600, 314, 667, 102, 645, 620] as const
      : [widePoster, 1600, 1000, 665, 417, 108, 1020, 369] as const;
    if (stillImage.getAttribute("src") !== url) stillImage.src = url;
    const cover = Math.max(width/w, height/h);
    const end = Math.max(target.radius/(r*.79), target.x/x, target.y/y,
      (width-target.x)/(w-x), (height-target.y)/(h-y));
    const wide = smooth(160,leadInMs,ms);
    const pan = smooth(1260,leadInMs+220,ms);
    const start = Math.hypot(width,height)*.54/r;
    const scale = cover*(start/cover)**(1-wide)+(end-cover)*zoom;
    const cx = target.x*zoom+(width/2+(x-rx+(rx-w/2)*pan)*scale)*(1-zoom);
    const cy = target.y*zoom+(height/2+(y-ry+(ry-h/2)*pan)*scale)*(1-zoom);
    stillImage.style.transform = `translate(${cx-x*scale}px,${cy-y*scale}px) scale(${scale})`;
    reflected = { x:cx+(rx-x)*scale, y:cy+(ry-y)*scale, r:r*scale*.92 };
    return { x:cx, y:cy, rx:r*scale };
  }
  let sensor: Path2D | undefined;
  function reflectStill(c: CanvasRenderingContext2D, eye: Lens, image: HTMLImageElement, focus: number, longitude: number, pixels: number) {
    // A small, clipped reflection if WebGL isn't available. No second renderer.
    const r = eye.rx * .79;
    c.save();
    c.translate(eye.x,eye.y);
    c.globalAlpha = focus * .94;
    c.beginPath(); c.arc(0,0,r,0,Math.PI*2); c.clip();
    const span = image.width * .36;
    c.drawImage(image, image.width * (.5 + longitude / (2*Math.PI)) - span/2,
      image.height * .04, span, span, -r,-r,2*r,2*r);
    const light = c.createRadialGradient(-.32*r,-.36*r,0,0,0,r);
    light.addColorStop(0,"#92dcc87a"); light.addColorStop(.59,"#20654659");
    light.addColorStop(.94,"#071e1c99"); light.addColorStop(1,"#95ddc2c4");
    c.fillStyle = light; c.fillRect(-r,-r,r*2,r*2);
    // Cache the perforations in grid space so the fallback can expose them
    // with one soft gradient, centred on the same highlight (canvas y is down).
    if (pixels > 0 && !sensor) {
      const n = cellsPerRadius;
      sensor = new Path2D();
      sensor.rect(-n-1,-n-1,2*n+2,2*n+2);
      for (let y=-n; y<=n; y++) for (let x=-n; x<=n; x++) {
        if (Math.hypot(x,y) > n+.5) continue;
        sensor.moveTo(x+.375,y);
        sensor.arc(x,y,.375,0,Math.PI*2);
      }
    }
    if (sensor && pixels > 0) {
      const pitch = r / cellsPerRadius;
      c.scale(pitch,pitch);
      const x = cellsPerRadius*sunriseAxis.x, y = -cellsPerRadius*sunriseAxis.y;
      const exposure = c.createRadialGradient(x,y,0,x,y,2*cellsPerRadius);
      for (let i=0; i<=8; i++) {
        const delay = pixelSpread*i/8;
        const alpha = smoothUnit((pixels-delay)/(1-pixelSpread));
        exposure.addColorStop(i/8, `rgba(31,60,50,${alpha})`);
      }
      c.fillStyle = exposure;
      c.fill(sensor,"evenodd");
    }
    c.restore();
  }
  // A low-cost version of the same grazing light for the two-dimensional
  // fallback. Sample the same timeline so pausing cannot advance the light.
  function fallbackLight(c:CanvasRenderingContext2D, lens:Lens, seconds:number) {
    if (!reflected || seconds<2 || seconds>8.25) return;
    const k=ease(seconds,5.43,7.08);
    const capture=ease(seconds,4.1,5.1)*(1-ease(reflected.r/width,.43,.78));
    const px=.23*width, py=.29*height;
    const ax=px+(reflected.x-.63*reflected.r-px)*capture;
    const ay=py+(reflected.y-.53*reflected.r-py)*capture;
    const x=ax+(lens.x-lens.rx*.605-ax)*k;
    const y=ay+(lens.y-lens.rx*.508-ay)*k;
    const r=(1-k)*Math.min(reflected.r,width*.30)+k*lens.rx*.79;
    const alpha=ease(seconds,2.5,5.12)*(1-ease(seconds,7.73,8.25));
    c.save();
    c.translate(x,y);
    c.globalCompositeOperation="screen";
    c.globalAlpha=alpha*(.83-.67*Math.sin(k*Math.PI));
    const glow=c.createRadialGradient(0,0,0,0,0,r*.64);
    glow.addColorStop(0,"#fff2c9");
    glow.addColorStop(.11,"#ffbd688c");
    glow.addColorStop(.41,"#ff962e42");
    glow.addColorStop(1,"#ff992000");
    c.fillStyle=glow;c.fillRect(-r,-r,r*2,r*2);
    c.restore();
  }
  function showStill() {
    const previousRig = rig;
    rig = null; eye = null; model.hidden = true; still.hidden = false;
    if (previousRig) printOnCanvas = !!room.naturalWidth;
    previousRig?.dispose();
  }
  function revealPortrait(t: number, eye: Lens) {
    scene.style.opacity = String(1 - ease(t, rig ? .626 : .546, .827));
    const scale = eye.rx * .8 / target.radius;
    if (mosaic) {
      mosaic.paint(t, `translate(${eye.x-target.x}px,${eye.y-target.y}px) scale(${scale})`);
    } else if (photo) {
      photo.style.opacity = String(smooth(.72, .93, t));
    }
  }
  function revealType(ms: number) {
    lettering?.paint(ms);
    site?.style.setProperty("--intro-header", String(ease(ms,1270,1550)));
  }
  function draw(progress: number) {
    const wallMs = progress * playMs;
    const elapsedMs = phone ? wallMs + 1100 * ease(wallMs, 700, 3300)
      + 1200 * ease(wallMs, 5250, 8800) : wallMs;
    const reelMs = reelTime(elapsedMs);
    const sourceMs = sourceTime(reelMs);
    // Once the lens starts pulling away, run the prints independently of
    // the dolly. This stays pause-safe because both use visible elapsed time.
    const pullStart = 4265;
    const album = elapsedMs <= pullStart ? reelMs / 1000
      : (reelTime(pullStart) + elapsedMs - pullStart) / 1000;
    const ms = cameraTime(sourceMs);
    // Choose the source while it is still hidden. A late decode must not
    // switch from the fallback to a fully exposed lamp halfway through.
    if (started && stockReady && elapsedMs >= 120 && revealAt === undefined) {
      printOnCanvas = !rig && elapsedMs >= 480;
      if (rig || printOnCanvas) revealAt = elapsedMs;
    }
    const exposureMs = revealAt === undefined ? 0 : elapsedMs - revealAt;
    exposure.style.opacity = String(1 - smooth(0, 790, exposureMs));
    filmTitle.style.opacity = String(1 - ease(exposureMs, 550, 1060));

    // Keep a full two-second reading hold independent of the faster photo cuts.
    past.style.opacity = String(ease(elapsedMs, 1570, 2070) * (1 - ease(elapsedMs, 4080, 4520)));
    future.style.opacity = String(ease(reelMs, 8760, 9340) * (1 - ease(reelMs, 10530, 10910)));
    // Both controls stay available through the start of the Earth dissolve.
    if (!controls.hidden && ms >= skipEndMs - 350) {
      controls.style.setProperty("--control-opacity", String(1 - ease(ms, skipEndMs - 350, skipEndMs)));
      if (ms >= skipEndMs) {
        if (controls.contains(document.activeElement)) stage.focus({ preventScroll: true });
        controls.hidden = true;
      }
    }

    const t = shotTime(ms);
    const zoom = smooth(.196,.552,t);
    const focus = ease(t,.068,.419);
    // Preserve the coastlines inside the matrix until the face takes over.
    const softness = .81 * (1-ease(t,.198,.417)) + (rig ? .18 : 1) * ease(t,.59,.75);
    const longitude = -.49 + 2.32 * ease(t,.073,.766);
    if (t < .828 || !eye || lastRigT < .828) {
      const fallbackZoom = smooth(.171,.813,t);
      try {
        eye = rig?.frame(ms/1000,t,zoom,focus,longitude,softness,target,sourceMs/1000,album) ?? fallbackLens(fallbackZoom,ms);
      } catch { showStill(); eye = fallbackLens(fallbackZoom,ms); }
      lastRigT = t;
      if (!rig) still.style.opacity = String(smooth(320,1460,ms));
    }
    revealPortrait(t, eye);
    const typeMs = (ms - nameStartMs) * typeDurationMs / (cameraEndMs - nameStartMs);
    revealType(typeMs);
    // Once the navigation has landed, only the final type pixels remain.
    // They can finish at leisure, but no invisible dialog should eat a click.
    if (!stage.hidden && typeMs >= 1550 && t >= .827) {
      stage.hidden = true;
      if (site) site.inert = wasInert;
      document.addEventListener("pointerdown", finish, { signal, capture: true });
      window.addEventListener("scroll", finish, { signal, passive: true });
    }
    if (glassPainted) ctx!.clearRect(0,0,width,height);
    const reflection = !rig && t < .828 && focus > 0 ? surface : null;
    const printing = printOnCanvas && ms < leadInMs + 1250;
    glassPainted = !!reflection || printing;
    if (printing) {
      if (!contact) {
        const canvas = () => document.createElement("canvas");
        contact = { sheet:canvas(), labels:canvas(), second:canvas(), roll:canvas(), newInk:canvas() };
        resizePrint();
      }
      paintFilm(ctx!,contact.sheet,contact.labels,width,height,sourceMs/1000,album,contact.second,contact.newInk,contact.roll,reflected,phone);
    }
    if (reflection) reflectStill(ctx!,eye,reflection,focus * (1-softness),longitude,earthPixelProgress(sourceMs/1000));
    if (!rig && glassPainted) fallbackLight(ctx!,eye,sourceMs/1000);
  }
  function tick(now: number) {
    frame = 0;
    if (!live || completing || document.hidden || paused) return;
    const dt = previous ? Math.max(now - previous,0) : 0;
    previous = now;
    visibleMs += dt;
    // Hold the title (with Skip active) rather than expose an empty negative.
    // If the atlas stalls, release the homepage instead of blocking access.
    if (!stockReady) {
      // No speculative fallback render while the actual model is downloading.
      const hold = blackLeadMs + 120;
      stockWaitMs += Math.max(0, visibleMs - hold);
      visibleMs = Math.min(visibleMs, hold);
      // Allow a final second only if the print is already making progress.
      const graceMs = decodedPlates >= 2 ? 1000 : 0;
      if (stockWaitMs >= stockBudgetMs + graceMs) { finish(); return; }
      schedule();
      return;
    }
    if (visibleMs < blackLeadMs) {
      schedule();
      return;
    }
    started = true;
    position = (visibleMs - blackLeadMs) / playMs;
    if (position >= 1) { finish(); return; }
    try { draw(position); } catch { finish(); return; }
    schedule();
  }
  function schedule() {
    if (!paused && !document.hidden && !frame && live && !completing) frame = requestAnimationFrame(tick);
  }
  function togglePlayback() {
    paused = !paused;
    stage.classList.toggle("is-paused", paused);
    if (paused) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      previous = performance.now();
      schedule();
    }
  }
  toggle.addEventListener("click", togglePlayback, { signal });
  skip.addEventListener("click", finish, { signal });
  document.addEventListener("keydown", e => {
    if (e.key === "Tab" && !stage.hidden && !controls.hidden) {
      e.preventDefault();
      const active = document.activeElement;
      const next = active === toggle || (active !== skip && e.shiftKey) ? skip : toggle;
      next.focus({ preventScroll: true });
    }
    // Let focused buttons handle Space natively, including Skip.
    if (e.code === "Space" && !controls.hidden && e.target === stage && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      if (!e.repeat) togglePlayback();
    }
    if (e.key === "Escape" && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      finish();
    }
  }, { signal });
  photo?.addEventListener("load", () => {
    if (portraitBox) mosaic?.measure(portraitBox, target.radius);
    if (started) schedule();
  }, { signal });
  window.addEventListener("resize", () => {
    if (completing) return;
    measure();
    // A mobile resize during image decoding shouldn't fetch the fallback robot.
    if (started || rig) draw(position);
  }, { signal });
  document.addEventListener("visibilitychange", () => {
    previous = performance.now();
    schedule();
  }, { signal });
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", e => { if (e.matches) finish(); }, { signal });
  model.addEventListener("webglcontextlost", () => { if (live) showStill(); }, { signal });
  schedule();
  try { measure(); } catch { finish(); }
  // Give the film first use of the connection, then overlap the portrait
  // with the last two decodes and GPU setup. Keep the grace period for
  // film only; Skip releases the portrait immediately in either case.
  let portraitDeferred = true;
  const stock = preparePrint(room, signal, () => {
    decodedPlates++;
    if (decodedPlates === 3 && stockWaitMs < stockBudgetMs && live && !completing) {
      portraitDeferred = false;
      onPortraitNeeded();
    }
  });
  void Promise.all([import("./observer"), loadEarthSurface(), stock]).then(([{ buildObserver }, image]) => {
    if (!live || completing) return;
    stockReady = true;
    if (portraitDeferred) onPortraitNeeded();
    surface = image;
    try {
      rig = buildObserver(model,room,phone);
    } catch { showStill(); }
    if (rig) {
      rig.setSurface(surface);
      rig.resize(width, height); eye = null; still.hidden = true; draw(position);
      model.hidden = !rig;
    }
  }).catch(finish);
  return () => {
    live = false; locks.abort(); cancelAnimationFrame(frame);
    rig?.dispose(); rig = null;
    lettering?.dispose();
    document.documentElement.classList.remove("intro-playing");
    mosaic?.dispose();
    photo?.style.removeProperty("opacity");
    if (site) { site.inert = wasInert; site.style.removeProperty("--intro-header"); }
    if (returnFocus instanceof HTMLElement && returnFocus.isConnected && returnFocus !== document.body &&
        !site?.contains(document.activeElement)) {
      returnFocus.focus({ preventScroll: true });
    }
  };
}
