import { introContent } from "../../config/introContent";
import { loadEarthSurface } from "../../data/earthSurface";
import type { buildObserver, LensTarget } from "./observer";

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const ease = (t: number, lo: number, hi: number) => {
  const x = clamp((t - lo) / (hi - lo));
  return x * x * (3 - 2 * x);
};
const smooth = (lo: number, hi: number, t: number) => {
  const x = clamp((t - lo) / (hi - lo));
  return x ** 3 * (10 + x * (-15 + 6 * x));
};
type Lens = { x: number; y: number; rx: number };

// Timeline state lives outside React's render cycle. The Three module is optional:
// still-image projection, keyboard controls and Skip work before it arrives.
export function startOpening(stage: HTMLElement, onClose: () => void) {
  const site = document.getElementById("site");
  const scene = stage.querySelector<HTMLElement>(".opening-scene")!;
  const portrait = site?.querySelector<HTMLElement>(".portrait");
  const photo = portrait?.querySelector("img");
  const still = stage.querySelector<HTMLElement>(".opening-still")!;
  const stillImage = still.querySelector("img")!;
  const model = stage.querySelector<HTMLCanvasElement>(".opening-model")!;
  const glass = stage.querySelector<HTMLCanvasElement>(".opening-glass")!;
  const bar = stage.querySelector<HTMLElement>(".opening-controls")!;
  const pause = stage.querySelector<HTMLButtonElement>(".opening-pause")!;
  const skip = stage.querySelector<HTMLButtonElement>(".opening-skip")!;
  const seek = stage.querySelector<HTMLInputElement>(".opening-seek")!;
  const ctx = glass.getContext("2d");
  if (!ctx) { onClose(); return; }
  const locks = new AbortController();
  const { signal } = locks;
  let rig: ReturnType<typeof buildObserver> = null;
  let surface: HTMLImageElement | undefined;
  let target: LensTarget = { x: 0, y: 0, radius: 1 };
  let portraitBox: DOMRect | undefined;
  let live = true, playing = true, completing = false, started = false;
  let reflectionStart = 0;
  let width = 1, height = 1, position = 0, desired = 0, previous = 0;
  let frame = 0, resume = 0, touchY: number | null = null;
  let eyes: Lens[] | null = null, lastRigT = -1;
  let glassPainted = false;
  const priorFocus = document.activeElement;
  const returnFocus = priorFocus?.id === "replay" ? site?.querySelector<HTMLElement>(".identity") : priorFocus;
  const wasInert = site?.inert ?? false;
  if (site) site.inert = true;
  document.documentElement.classList.add("intro-playing");
  stage.focus({ preventScroll: true });

  function finish() {
    if (!live || completing) return;
    completing = true;
    window.clearTimeout(resume);
    onClose();
  }
  function measure() {
    width = Math.max(1, stage.clientWidth); height = Math.max(1, stage.clientHeight);
    // Only the child image moves. The figure gives a stable landing position,
    // even when the layout switches columns in the middle of a scrub.
    portraitBox = portrait?.getBoundingClientRect();
    target = portraitBox?.width ? {
      x: portraitBox.left + portraitBox.width * .5,
      y: portraitBox.top + portraitBox.height * .405,
      radius: portraitBox.width * .44,
    } : { x: width / 2, y: height / 2, radius: Math.min(width,height)*.23 };
    const ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2700000 / (width * height)));
    glass.width = Math.round(width * ratio); glass.height = Math.round(height * ratio);
    ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
    rig?.resize(width, height);
    eyes = null;
  }
  function fallbackEyes(zoom: number) {
    // The backup photograph is 1536 × 1024. Track the glass as the image zooms.
    const base = Math.min(width / 1536, height / 1024);
    const k = base + (target.radius / (88 * .79) - base) * zoom;
    const scale = k / base;
    const dx = 58 * (k-base) + (target.x - width/2 + 58*base) * zoom;
    const dy = 162 * (k-base) + (target.y - height/2 + 162*base) * zoom;
    stillImage.style.transform = `translate(${dx}px,${dy}px) scale(${scale})`;
    return [[710,350],[1047,289]].map(([x, y]) => ({
      x: width / 2 + dx + (x - 768) * k, y: height / 2 + dy + (y - 512) * k,
      rx: 88 * k,
    }));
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
    rig = null; eyes = null; model.hidden = true; still.hidden = false;
    previousRig?.dispose();
  }
  function revealPortrait(t: number, eye: Lens) {
    // Trade the entire reflection for the portrait, not a pinhole in the page.
    // Then let the metal housing dissolve and the opening relax to a rectangle.
    const dissolve = smooth(.535,.728,t);
    const periphery = ease(t,.55,.753);
    const release = ease(t,.614,.819);
    const radius = eye.rx * .80;
    scene.style.opacity = String(1-release);
    scene.style.maskImage = dissolve > 0 && release < 1
      ? `radial-gradient(circle at ${eye.x}px ${eye.y}px, rgba(0,0,0,${1-dissolve}) ${radius*.88}px, #000 ${radius*1.02}px, rgba(0,0,0,${1-periphery}) ${radius*2.15}px)`
      : "none";
    if (photo && portraitBox?.width && t > .535) {
      const open = smooth(.72,.961,t);
      const {width:w, height:h} = portraitBox;
      const side = (w/2-target.radius)*(1-open);
      const top = (h*.405-target.radius)*(1-open);
      const bottom = (h*.595-target.radius)*(1-open);
      const size = radius/target.radius + (1-radius/target.radius)*open;
      photo.style.transformOrigin = "50% 40.5%";
      photo.style.transform = `translate(${eye.x-target.x}px,${eye.y-target.y}px) scale(${size})`;
      photo.style.clipPath = `inset(${top}px ${side}px ${bottom}px round ${target.radius*(1-open)}px)`;
      photo.style.filter = t > .535 && t < .72 ? `blur(${(1-ease(t,.561,.72))*12}px)` : "none";
    }
    site?.style.setProperty("--intro-header", String(ease(t,.79,.982)));
    site?.style.setProperty("--intro-ink", String(ease(t,.69,.945)));
    site?.style.setProperty("--intro-lift", (1 - smooth(.64,.96,t)) * 14 + "px");
  }
  function draw(t: number) {
    const zoom = smooth(.157,.836,t);
    const focus = ease(t,reflectionStart,Math.max(.39,reflectionStart+.14));
    const softness = .64 * (1-ease(t,.035,.359)) + ease(t,.524,.642);
    const longitude = -.59 + 2.13 * ease(t,.033,.741);
    if (t < .819 || !eyes || lastRigT < .819) {
      try {
        eyes = rig?.frame(smooth(0,.323,t), smooth(.01,.225,t)*(1-smooth(.207,.52,t)),
          zoom, ease(t,.018,.254), focus, longitude, softness, target) ?? fallbackEyes(zoom);
      } catch { showStill(); eyes = fallbackEyes(zoom); }
      lastRigT = t;
    }
    const [a, b] = eyes;
    model.style.opacity = still.style.opacity = String(ease(t,0,.115));
    revealPortrait(t,a);
    if (glassPainted) ctx!.clearRect(0,0,width,height);
    const beam = t > .095 && t < .378;
    const reflection = !rig && t < .819 && focus > 0 ? surface : null;
    glassPainted = beam || !!reflection;
    if (reflection) reflectStill(ctx!,a,reflection,focus * (1-.86*softness),longitude);
    if (beam) {
      const length = smooth(.095,.241,t), c = ctx!;
      c.save(); c.globalAlpha = .78 * (1-ease(t,.244,.378)); c.strokeStyle = "#ffe7ae";
      c.lineWidth = 1.2; c.shadowColor = "#ffd080"; c.shadowBlur = 8; c.fillStyle = "#fffadf";
      c.beginPath();
      [(1-length)/2, (1+length)/2].forEach((fraction,i) => {
        const x = a.x + (b.x-a.x)*fraction, y = a.y + (b.y-a.y)*fraction;
        if (i === 0) c.moveTo(x,y); else c.lineTo(x,y);
        c.fillRect(x-1.4,y-1.4,2.8,2.8);
      });
      c.stroke(); c.restore();
    }
    if (playing) bar.style.opacity = String(.68 * ease(t,.086,.156) * (1-ease(t,.798,.88)));
    seek.value = String(Math.round(t * 1000)); seek.style.setProperty("--fill", t * 100 + "%");
  }
  function tick(now: number) {
    frame = 0;
    if (!live || completing || document.hidden) return;
    const dt = previous ? clamp(now - previous,0,100) : 0;
    previous = now;
    if (playing) position = desired = clamp(position + dt / 3350);
    else {
      position += (desired-position) * (1-Math.exp(-dt/65));
      if (Math.abs(desired-position) < .00045) position = desired;
    }
    if (position >= 1) { finish(); return; }
    try { draw(position); } catch { finish(); return; }
    if (playing || position !== desired) schedule();
  }
  function schedule() { if (!frame && live && !completing) frame = requestAnimationFrame(tick); }
  function play(next: boolean) {
    clearTimeout(resume); playing = next; previous = 0;
    stage.toggleAttribute("data-paused", !next);
    pause.textContent = next ? "Ⅱ" : "▷";
    pause.setAttribute("aria-label", next ? introContent.pause : introContent.resume);
  }
  function toggle() { desired = position; play(!playing); schedule(); }
  function drive(delta: number) {
    if (playing) { play(false); desired = position; }
    clearTimeout(resume);
    resume = window.setTimeout(() => { play(true); schedule(); }, 700);
    desired = clamp(desired + delta / clamp(height * .88, 480, 800)); schedule();
  }
  skip.addEventListener("click", finish, { signal });
  pause.addEventListener("click", toggle, { signal });
  seek.addEventListener("pointerdown", () => { play(false); desired = position; }, { signal });
  seek.addEventListener("input", () => { play(false); desired = position = Number(seek.value)/1000; draw(position); }, { signal });
  seek.addEventListener("change", () => { if (position === 1) finish(); }, { signal });
  stage.addEventListener("wheel", e => {
    if (e.ctrlKey || !e.deltaY) return;
    e.preventDefault(); drive(e.deltaY * (e.deltaMode === 1 ? 22 : e.deltaMode === 2 ? height : 1));
  }, { signal, passive: false });
  stage.addEventListener("touchstart", e => {
    touchY = e.touches.length === 1 && !bar.contains(e.target as Node) ? e.touches[0].clientY : null;
  }, { signal, passive: true });
  stage.addEventListener("touchmove", e => {
    if (touchY === null || e.touches.length !== 1) return;
    const y = e.touches[0].clientY; drive((touchY-y)*1.85); touchY = y;
  }, { signal, passive: true });
  for (const event of ["touchend","touchcancel"]) stage.addEventListener(event, () => { touchY = null; }, { signal });
  document.addEventListener("keydown", e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape") { e.preventDefault(); finish(); return; }
    if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); toggle(); return; }
    if (e.target === seek) return;
    if (["ArrowDown","ArrowRight","ArrowUp","ArrowLeft","PageDown","PageUp"].includes(e.key)) {
      e.preventDefault(); drive((e.key.endsWith("Up") || e.key === "ArrowLeft" ? -1 : 1) * (e.key.startsWith("Page") ? 355 : 60));
    }
  }, { signal });
  window.addEventListener("resize", () => { if (!completing) { measure(); draw(position); } }, { signal });
  document.addEventListener("visibilitychange", () => { previous = 0; if (!document.hidden) schedule(); }, { signal });
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", e => { if (e.matches) finish(); }, { signal });
  model.addEventListener("webglcontextlost", () => { if (live) showStill(); }, { signal });
  // Decide between the photograph and the 3D rig before the first visible frame.
  // A slow import must never replace a moving robot with a different pose.
  function begin() {
    if (started || !live || completing) return;
    started = true;
    clearTimeout(startup);
    previous = 0;
    schedule();
  }
  const startup = window.setTimeout(begin, 400);
  try { measure(); } catch { finish(); }
  // Share Journey's decoded map. A late texture fades in, or waits for replay.
  void loadEarthSurface().then(image => {
    if (!live || completing || position > .37) return;
    reflectionStart = position;
    surface = image;
    rig?.setSurface(image);
    if (started) schedule();
  }).catch(() => { /* The original lens works without a map. */ });
  void import("./observer").then(({ buildObserver }) => {
    if (!live || completing || position > 0) return;
    rig = buildObserver(model);
    if (rig) {
      if (surface) rig.setSurface(surface);
      rig.resize(width, height); eyes = null; draw(position);
      model.hidden = !rig; still.hidden = !!rig;
    }
  }).catch(() => { if (live) showStill(); }).finally(begin);
  return () => {
    live = false; locks.abort(); clearTimeout(startup); clearTimeout(resume); cancelAnimationFrame(frame);
    rig?.dispose(); rig = null;
    document.documentElement.classList.remove("intro-playing");
    if (photo) {
      for (const prop of ["transform-origin","transform","clip-path","filter"]) photo.style.removeProperty(prop);
    }
    if (site) { site.inert = wasInert; for (const prop of ["header","ink","lift"]) site.style.removeProperty("--intro-"+prop); }
    if (returnFocus instanceof HTMLElement && returnFocus.isConnected && returnFocus !== document.body) {
      returnFocus.focus({ preventScroll: true });
    }
  };
}
