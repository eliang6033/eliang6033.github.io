import { useLayoutEffect, useRef } from "react";
import { ArrowDown } from "lucide-react";
import { travelPreviewContent } from "../../data/travelPreviewContent";
import { prepareAscent, shoreUrl } from "../../utils/preloadJourney";
import { GlobeLoadingState } from "./GlobeLoadingState";
import { HainanCaption } from "./HainanCaption";
import { photoHandoff, startZoom } from "./sunrise";

export const landingView = { lat: 26, lng: 113 };

function ease(a: number, b: number, t: number) {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

export type PassageStage = "shore" | "landing" | "globe";
const interactiveOpacity = .25;
const dotFadeStart = .82;

interface PassageProps {
  ready: boolean;
  onStage: (stage: PassageStage) => void;
  onSettled: (settled: boolean) => void;
  onFailure: () => void;
}

export function HainanPassage({ ready, onStage, onSettled, onFailure }: PassageProps) {
  const layer = useRef<HTMLDivElement>(null);
  const canLand = useRef(ready);
  const refresh = useRef<() => void>();

  useLayoutEffect(() => {
    canLand.current = ready;
    refresh.current?.();
  }, [ready]);

  useLayoutEffect(() => {
    const root = layer.current!;
    const mode = root.parentElement!;
    const homes = mode.querySelector<HTMLElement>(".home-route");
    const dock = root.closest<HTMLElement>(".travel-dock")!;
    const track = dock.parentElement!;
    const target = root.querySelector<HTMLElement>(".journey-passage")!;
    const photo = root.querySelector<HTMLImageElement>(".ascent-shore")!;
    const postcard = root.querySelector<HTMLButtonElement>(".facts-trigger")!;
    const film = root.querySelector<HTMLCanvasElement>(".ascent-film")!;
    const ink = root.querySelector<HTMLCanvasElement>(".ascent-routes")!;
    const box = new DOMRect();
    let shot: ReturnType<Awaited<ReturnType<typeof prepareAscent>>["create"]> | undefined;
    let live = true, compiled = false, decoded = false;
    let frame = 0, previous = -1;
    let engagedAt = 0;
    let flightDistance = 0;
    let stage: PassageStage | undefined;
    let settled = false;

    // Sticky offset is zero throughout the preceding title and stops growing
    // as soon as the globe starts scrolling away. No elapsed-time playback.
    function draw() {
      frame = 0;
      if (!live || !compiled || !shot) return;
      const rail = track.getBoundingClientRect();
      const viewport = dock.getBoundingClientRect();
      const span = flightDistance || rail.height - viewport.height;
      const offset = viewport.top - rail.top;
      // Sticky positioning can land on a fractional CSS pixel on phones.
      const progress = offset >= span - 1 ? 1 : offset <= 1 ? 0 : offset / span;
      if (progress === previous) return;
      previous = progress;

      // Compute the entire frame, even on a large jump backwards. A delayed
      // map can hold the last flight frame but never advance the shot.
      const t = progress * shot.finishAt;
      const scale = 1 + (startZoom - 1) * (1 - ease(0, photoHandoff, t))
        - .88 * ease(photoHandoff, 2.29, t);
      // Hand control to the map while the last trails are still fading,
      // rather than requiring a scroll to the very last pixel of the rail.
      const landing = canLand.current ? ease(shot.alignAt, shot.finishAt - .3, t) : 0;
      const next = landing >= interactiveOpacity ? "globe" : t >= shot.alignAt ? "landing" : "shore";
      if (stage !== next) {
        stage = next;
        onStage(next);
      }
      // A click or drag clears the overlay without changing scroll position.
      // Scrubbing back gently restores the trails, even after an early click.
      if (!landing) engagedAt = 0;
      const engaged = engagedAt ? ease(shot.alignAt, engagedAt, t) : 0;
      // The silver trails are in screen space. Keep the globe aligned with
      // them even if the visitor stops scrolling during the crossfade.
      const clear = progress === 1 || engaged === 1;
      if (settled !== clear) {
        settled = clear;
        onSettled(clear);
      }
      const blend = Math.max(landing, engaged);
      mode.style.setProperty("--landing", String(blend));
      // The coastal caption gives way to the first stop. Scrub with the
      // flights, even when the interactive globe is still loading.
      homes?.style.setProperty("--trace", String(Math.max(engaged, ease(3.65, shot.alignAt + 1.1, t))));
      root.style.setProperty("--caption", String(1 - ease(2.69, 3.06, t)));
      root.toggleAttribute("data-at-shore", t < 3.06);
      root.style.setProperty("--guide", String(1 - ease(.08, .58, t)));
      // Leave the place name on the map, but lose the print before the first dots.
      const printOpacity = 1 - ease(0, dotFadeStart, t);
      postcard.style.setProperty("--print-opacity", String(printOpacity));
      postcard.toggleAttribute("inert", printOpacity < .1);
      photo.style.transform = `scale(${scale})`;
      photo.style.opacity = decoded ? String(1 - ease(1, photoHandoff, t)) : "0";
      film.style.opacity = String((decoded ? ease(dotFadeStart, 1, t) : 1) * (1 - blend));
      ink.style.opacity = String(1 - engaged);
      ink.style.visibility = t < 1.93 || progress === 1 ? "hidden" : "visible";
      if (engaged < 1 && (progress < 1 || !canLand.current) && (t >= dotFadeStart || !decoded)) {
        try { shot.paint(t, box, scale); } catch { onFailure(); }
      }
      root.removeAttribute("data-waiting");
    }

    function schedule() {
      if (live && !frame) frame = requestAnimationFrame(draw);
    }
    function invalidate() {
      previous = -1;
      schedule();
    }
    function engage() {
      if (stage !== "globe" || !shot || previous <= 0 || previous === 1) return;
      const t = previous * shot.finishAt;
      if (engagedAt && t >= engagedAt) return;
      engagedAt = t;
      invalidate();
    }
    function drag(event: PointerEvent) {
      if (!event.buttons || !(event.target instanceof HTMLCanvasElement)) return;
      if (event.pointerType === "touch" && Math.abs(event.movementX) <= Math.abs(event.movementY)) return;
      engage();
    }
    function measure() {
      // The spacer's padding is a stationary reading beat, not part of the flight.
      flightDistance = parseFloat(getComputedStyle(track, "::after").height);
      box.x = target.offsetLeft;
      box.y = target.offsetTop;
      box.width = target.clientWidth;
      box.height = target.clientHeight;
      shot?.resize(root.clientWidth, root.clientHeight);
      invalidate();
    }
    refresh.current = invalidate;
    const observer = new ResizeObserver(measure);
    for (const el of [root, target, track]) observer.observe(el);
    window.addEventListener("scroll", schedule, { passive: true });
    mode.addEventListener("click", engage, true);
    mode.addEventListener("focusin", engage);
    mode.addEventListener("pointermove", drag, { capture: true, passive: true });
    film.addEventListener("webglcontextlost", onFailure);

    const image = photo.decode().then(() => photo, () => undefined);
    void Promise.all([prepareAscent(), image]).then(async ([{ create, layers }, source]) => {
      if (!live) return;
      decoded = Boolean(source);
      shot = create(film, ink, layers, landingView, source);
      measure();
      await shot.prepare();
      compiled = true;
      invalidate();
    }).catch(() => { if (live) onFailure(); });

    return () => {
      live = false;
      refresh.current = undefined;
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      mode.removeEventListener("click", engage, true);
      mode.removeEventListener("focusin", engage);
      mode.removeEventListener("pointermove", drag, true);
      film.removeEventListener("webglcontextlost", onFailure);
      observer.disconnect();
      shot?.dispose();
      mode.style.removeProperty("--landing");
      homes?.style.removeProperty("--trace");
    };
  }, [onStage, onSettled, onFailure]);

  return (
    <div className="ascent" ref={layer} data-waiting="">
      <GlobeLoadingState />
      <div className="journey-passage" />
      <canvas className="ascent-film" />
      <img className="ascent-shore" src={shoreUrl} alt="" decoding="async" draggable={false} />
      <canvas className="ascent-routes" />
      <div className="ascent-location">
        <HainanCaption />
        <small className="ascent-guide">{travelPreviewContent.scrollHint}<ArrowDown size={15} /></small>
      </div>
    </div>
  );
}
