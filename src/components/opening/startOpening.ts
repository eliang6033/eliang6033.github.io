import widePoster from "../../assets/folio/valley-fallback-wide.webp";
import tallPoster from "../../assets/folio/valley-fallback-tall.webp";
import { loadEarthSurface } from "../../data/earthSurface";
import type { buildObserver, LensTarget } from "./observer";
import { createPortraitReveal } from "./portraitReveal";
import { lensPixelStart, portraitAxis } from "./pixelGrid";
import { createTextReveal, typeDurationMs } from "./textReveal";

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const ease = (t: number, lo: number, hi: number) => {
  const x = clamp((t - lo) / (hi - lo));
  return x * x * (3 - 2 * x);
};
const smooth = (lo: number, hi: number, t: number) => {
  const x = clamp((t - lo) / (hi - lo));
  return x ** 3 * (10 + x * (-15 + 6 * x));
};
// Only the hold changes; the fades and all subsequent shots keep their timing.
const titleFadeInMs = 510, titleHoldMs = 1290, titleFadeOutMs = 600;
const filmTitleMs = titleFadeInMs + titleHoldMs + titleFadeOutMs;
const pullbackMs = filmTitleMs + 3500;
const leadInMs = pullbackMs + 3500, orbitMs = 4650;
const skipEndMs = leadInMs + lensPixelStart * orbitMs;
const nameStartMs = leadInMs + 3200;
const durationMs = nameStartMs + Math.max(2900, typeDurationMs);
export const introLengthSeconds = Math.round(durationMs / 1000);
const shotTime = (progress: number) => Math.min(1, (progress * durationMs - leadInMs) / orbitMs);
type Lens = { x: number; y: number; rx: number };

// Timeline state lives outside React's render cycle. The Three module is optional:
// still-image projection, keyboard controls and Skip work before it arrives.
export function startOpening(stage: HTMLElement, onClose: () => void) {
  const site = document.getElementById("site");
  const scene = stage.querySelector<HTMLElement>(".opening-scene")!;
  const filmTitle = scene.querySelector<HTMLElement>(".opening-film-title")!;
  const exposure = scene.querySelector<HTMLElement>(".opening-exposure")!;
  const location = scene.querySelector<HTMLElement>(".opening-location")!;
  const [title, region, month] = stage.querySelectorAll<HTMLElement>(".opening-caption > *");
  const portrait = site?.querySelector<HTMLElement>(".portrait");
  const photo = portrait?.querySelector("img");
  const still = stage.querySelector<HTMLElement>(".opening-still")!;
  const stillImage = still.querySelector("img")!;
  const room = stage.querySelector<HTMLImageElement>(".opening-backdrop")!;
  const model = stage.querySelector<HTMLCanvasElement>(".opening-model")!;
  const glass = stage.querySelector<HTMLCanvasElement>(".opening-glass")!;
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
  let reflectionStart = 0;
  let width = 1, height = 1, position = 0, previous = 0;
  let frame = 0;
  let eye: Lens | null = null, lastRigT = -1;
  let glassPainted = false;
  let skipRequested = false;
  const priorFocus = document.activeElement;
  const returnFocus = priorFocus?.id === "replay" ? site?.querySelector<HTMLElement>(".identity") : priorFocus;
  const wasInert = site?.inert ?? false;
  if (site) site.inert = true;
  document.documentElement.classList.add("intro-playing");
  stage.focus({ preventScroll: true });
  const mosaic = portrait && photo ? createPortraitReveal(portrait, photo) : undefined;
  const lettering = site ? createTextReveal(site) : undefined;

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
    if (portraitBox) mosaic?.measure(portraitBox, target.radius);
    lettering?.measure();
    eye = null;
  }
  function fallbackLens(zoom: number) {
    // These are the optical centres from the 36.9% frame of each render.
    // Only request a still if the live renderer is actually unavailable.
    const [url, w, h, x, y, r] = width < height
      ? [tallPoster, 900, 1600, 314, 667, 102] as const
      : [widePoster, 1600, 1000, 665, 417, 108] as const;
    if (stillImage.getAttribute("src") !== url) stillImage.src = url;
    const cover = Math.max(width/w, height/h);
    const end = Math.max(target.radius/(r*.79), target.x/x, target.y/y,
      (width-target.x)/(w-x), (height-target.y)/(h-y));
    const scale = cover+(end-cover)*zoom;
    const cx = target.x*zoom+(width/2+(x-w/2)*cover)*(1-zoom);
    const cy = target.y*zoom+(height/2+(y-h/2)*cover)*(1-zoom);
    stillImage.style.transform = `translate(${cx-x*scale}px,${cy-y*scale}px) scale(${scale})`;
    return { x:cx, y:cy, rx:r*scale };
  }
  function reflectStill(c: CanvasRenderingContext2D, eye: Lens, image: HTMLImageElement, focus: number, longitude: number) {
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
    c.restore();
  }
  function showStill() {
    const previousRig = rig;
    rig = null; eye = null; model.hidden = true; still.hidden = false;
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
    const ms = progress * durationMs;
    const valleyMs = ms - filmTitleMs;
    filmTitle.style.opacity = String(ease(ms, 0, titleFadeInMs) * (1 - ease(ms, filmTitleMs - titleFadeOutMs, filmTitleMs)));
    exposure.style.opacity = String(1 - ease(valleyMs, 0, 1860));
    location.style.opacity = String(ease(valleyMs, 540, 1140) * (1 - smooth(2790, 3480, valleyMs)));
    title.style.opacity = String(ease(valleyMs, 740, 1480));
    region.style.opacity = String(ease(valleyMs, 930, 1630));
    month.style.opacity = String(ease(valleyMs, 1060, 1740));

    // Fade the control out by the first pixel of the globe.
    const skipOpacity = (skipRequested ? 1 : ease(valleyMs, 300, 720)) * (1 - ease(ms, skipEndMs - 350, skipEndMs));
    if (!skipOpacity && document.activeElement === skip) stage.focus({ preventScroll: true });
    skip.hidden = skipOpacity === 0;
    if (!skip.hidden) skip.style.opacity = String(skipOpacity);

    const t = shotTime(progress);
    const zoom = smooth(.196,.552,t);
    const focus = ease(t,Math.max(.068,reflectionStart),Math.max(.419,reflectionStart+.14));
    // Preserve the coastlines inside the matrix until the face takes over.
    const softness = .81 * (1-ease(t,.198,.417)) + (rig ? .18 : 1) * ease(t,.59,.75);
    const longitude = -.49 + 2.32 * ease(t,.073,.766);
    if (t < .828 || !eye || lastRigT < .828) {
      const fallbackZoom = smooth(.171,.813,t);
      try {
        eye = rig?.frame((ms-pullbackMs)/1000,t,zoom,focus,longitude,softness,target) ?? fallbackLens(fallbackZoom);
      } catch { showStill(); eye = fallbackLens(fallbackZoom); }
      lastRigT = t;
      if (!rig) still.style.opacity = String(smooth(pullbackMs, leadInMs, ms));
    }
    revealPortrait((ms - leadInMs) / orbitMs, eye);
    revealType(ms - nameStartMs);
    // Once the navigation has landed, only the final type pixels remain.
    // They can finish at leisure, but no invisible dialog should eat a click.
    if (!stage.hidden && ms >= nameStartMs + 1550) {
      stage.hidden = true;
      if (site) site.inert = wasInert;
      document.addEventListener("pointerdown", finish, { signal, capture: true });
      window.addEventListener("scroll", finish, { signal, passive: true });
    }
    if (glassPainted) ctx!.clearRect(0,0,width,height);
    const reflection = !rig && t < .828 && focus > 0 ? surface : null;
    glassPainted = !!reflection;
    if (reflection) reflectStill(ctx!,eye,reflection,focus * (1-softness),longitude);
  }
  function tick(now: number) {
    frame = 0;
    if (!live || completing || document.hidden) return;
    const dt = previous ? clamp(now - previous,0,100) : 0;
    previous = now;
    position += dt / durationMs;
    if (position >= 1) { finish(); return; }
    try { draw(position); } catch { finish(); return; }
    schedule();
  }
  function schedule() { if (!frame && live && !completing) frame = requestAnimationFrame(tick); }
  skip.addEventListener("click", finish, { signal });
  // Leave the quiet title intact for viewers. An attempt to browse offers
  // Skip immediately without using the gesture itself to dismiss the film.
  function offerSkip() {
    if (position * durationMs >= skipEndMs) return;
    skipRequested = true;
    skip.hidden = false;
    skip.style.opacity = "1";
  }
  stage.addEventListener("wheel", offerSkip, { signal, passive: true });
  stage.addEventListener("touchmove", offerSkip, { signal, passive: true });
  document.addEventListener("keydown", e => {
    if (e.key === "Tab" && !stage.hidden && position * durationMs < skipEndMs) {
      e.preventDefault();
      offerSkip();
      skip.focus({ preventScroll: true });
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
  document.addEventListener("visibilitychange", () => { previous = 0; if (!document.hidden) schedule(); }, { signal });
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", e => { if (e.matches) finish(); }, { signal });
  model.addEventListener("webglcontextlost", () => { if (live) showStill(); }, { signal });
  // Allow late WebGL initialization only while the valley is still black.
  function begin() {
    if (started || !live || completing) return;
    started = true;
    clearTimeout(startup);
    previous = 0;
    schedule();
  }
  const startup = window.setTimeout(begin, 950);
  try { measure(); } catch { finish(); }
  // Share Journey's decoded map. A late texture fades in, or waits for replay.
  void loadEarthSurface().then(image => {
    if (!live || completing || shotTime(position) > .37) return;
    reflectionStart = shotTime(position);
    surface = image;
    rig?.setSurface(image);
    if (started) schedule();
  }).catch(() => { /* The original lens works without a map. */ });
  void Promise.all([import("./observer"), room.decode().catch(() => {})]).then(([{ buildObserver }]) => {
    if (!live || completing || position * durationMs >= filmTitleMs || !room.naturalWidth) return;
    rig = buildObserver(model,room);
    if (rig) {
      if (surface) rig.setSurface(surface);
      rig.resize(width, height); eye = null; still.hidden = true; draw(position);
      model.hidden = !rig;
    }
  }).catch(() => { if (live) showStill(); }).finally(begin);
  return () => {
    live = false; locks.abort(); clearTimeout(startup); cancelAnimationFrame(frame);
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
