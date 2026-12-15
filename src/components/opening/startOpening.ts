import { introContent } from "../../config/introContent";
import { loadEarthSurface } from "../../data/earthSurface";
import type { buildObserver } from "./observer";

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
  const backdrop = stage.querySelector<HTMLElement>(".opening-backdrop")!;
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
  let live = true, playing = true, completing = false;
  let width = 1, height = 1, position = 0, desired = 0, previous = 0;
  let frame = 0, resume = 0, touchY: number | null = null;
  let eyes: Lens[] | null = null, lastRigT = -1;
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
    const ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2700000 / (width * height)));
    glass.width = Math.round(width * ratio); glass.height = Math.round(height * ratio);
    ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
    rig?.resize(width, height);
    eyes = null;
  }
  function fallbackEyes(zoom: number) {
    // The backup photograph is 1536 × 1024. Track the glass as the image zooms.
    const scale = 1 + 1.4 * zoom;
    const k = Math.min(width / 1536, height / 1024) * scale;
    const dx = 58 * k * zoom, dy = 162 * k * zoom;
    stillImage.style.transform = `translate(${dx}px,${dy}px) scale(${scale})`;
    return [[710,350],[1047,289]].map(([x, y]) => ({
      x: width / 2 + dx + (x - 768) * k, y: height / 2 + dy + (y - 512) * k,
      rx: 88 * k,
    }));
  }
  function reflectStill(c: CanvasRenderingContext2D, eye: Lens, image: HTMLImageElement, focus: number, longitude: number) {
    // A small, clipped reflection if WebGL isn't available. No second renderer.
    const r = eye.rx * (.38 + .41 * focus);
    c.save();
    c.translate(eye.x,eye.y); c.scale(.93,1);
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
  function draw(t: number) {
    const zoom = smooth(.30,.593,t);
    const focus = ease(t,.228,.425);
    const longitude = -.28 + 1.82 * ease(t,.237,.715);
    if (t <= .72 || !eyes || lastRigT < .72) {
      try {
        eyes = rig?.frame(smooth(.015,.292,t), smooth(.023,.25,t)*(1-smooth(.295,.55,t)),
          zoom, ease(t,.028,.213), focus, longitude) ?? fallbackEyes(zoom);
      } catch { showStill(); eyes = fallbackEyes(zoom); }
      lastRigT = t;
    }
    const [a, b] = eyes;
    model.style.opacity = still.style.opacity = String(ease(t,-.06,.108));
    const aperture = smooth(.608,.951,t);
    const radius = aperture * (Math.hypot(Math.max(a.x,width-a.x), Math.max(a.y,height-a.y)) + 80);
    const fade = clamp(radius * .23, 0, 82);
    const cut = aperture > 0 ? `radial-gradient(circle at ${a.x}px ${a.y}px, transparent ${Math.max(0,radius-fade)}px, #000 ${radius+fade}px)` : "none";
    backdrop.style.maskImage = model.style.maskImage = still.style.maskImage = cut;
    site?.style.setProperty("--intro-reveal", String(smooth(.61,.823,t)));
    site?.style.setProperty("--intro-header", String(ease(t,.797,.977)));
    site?.style.setProperty("--intro-ink", String(ease(t,.685,.934)));
    site?.style.setProperty("--intro-lift", (1 - smooth(.665,.969,t)) * 17 + "px");
    ctx!.clearRect(0,0,width,height);
    glass.style.maskImage = rig ? "none" : cut;
    if (!rig && surface && focus && radius-fade < a.rx) reflectStill(ctx!,a,surface,focus,longitude);
    if (t > .154 && t < .476) {
      const length = smooth(.154,.296,t), c = ctx!;
      c.save(); c.globalAlpha = .95 * (1-ease(t,.385,.476)); c.strokeStyle = "#ffe7ae";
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
    const dt = previous ? Math.max(0, now - previous) : 0;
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
  try { measure(); draw(0); schedule(); } catch { finish(); }
  // Share Journey's decoded map, but don't wait on it to start or reveal the page.
  void loadEarthSurface().then(image => {
    if (!live || completing) return;
    surface = image;
    rig?.setSurface(image);
    schedule();
  }).catch(() => { /* The original lens works without a map. */ });
  void import("./observer").then(({ buildObserver }) => {
    // Late arrivals would switch representations halfway through the reveal.
    if (!live || completing || position >= .45) return;
    rig = buildObserver(model);
    if (rig) {
      if (surface) rig.setSurface(surface);
      rig.resize(width, height); eyes = null; draw(position);
      model.hidden = !rig; still.hidden = !!rig;
    }
  }).catch(() => { if (live) showStill(); });
  return () => {
    live = false; locks.abort(); clearTimeout(resume); cancelAnimationFrame(frame);
    rig?.dispose(); rig = null;
    document.documentElement.classList.remove("intro-playing");
    if (site) { site.inert = wasInert; for (const prop of ["reveal","header","ink","lift"]) site.style.removeProperty("--intro-"+prop); }
    if (returnFocus instanceof HTMLElement && returnFocus.isConnected && returnFocus !== document.body) {
      returnFocus.focus({ preventScroll: true });
    }
  };
}
