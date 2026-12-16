import { useLayoutEffect, useRef } from "react";
import { travelLocationByIsoCode } from "../../data/travel";
import { travelPreviewContent } from "../../data/travelPreviewContent";
import { prepareAscent, shoreUrl } from "../../utils/preloadJourney";
import { GlobeLoadingState } from "./GlobeLoadingState";

export const landingView = { lat: 26, lng: 113 };

function ease(a: number, b: number, t: number) {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

export function HainanPassage({ ready, finish }: { ready: boolean; finish: () => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const canLand = useRef(ready);
  useLayoutEffect(() => { canLand.current = ready; }, [ready]);

  useLayoutEffect(() => {
    const root = layer.current!;
    const mode = root.parentElement!;
    const target = root.querySelector<HTMLElement>(".journey-passage")!;
    const photo = root.querySelector<HTMLImageElement>(".ascent-shore")!;
    const film = root.querySelector<HTMLCanvasElement>(".ascent-film")!;
    const ink = root.querySelector<HTMLCanvasElement>(".ascent-routes")!;
    let shot: ReturnType<Awaited<ReturnType<typeof prepareAscent>>["create"]> | undefined;
    let live = true, compiled = false, decoded = false;
    let frame = 0, previous = 0, clock = 0;
    let box = target.getBoundingClientRect();
    function measure() {
      box = target.getBoundingClientRect();
      shot?.resize(root.clientWidth, root.clientHeight);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(target);
    film.addEventListener("webglcontextlost", finish);
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    preference.addEventListener("change", finish);

    // Start the photograph independently of the renderer. Even an uncached
    // visit gets the entire shot; loading time is not part of the film clock.
    const image = photo.decode().then(() => {
      decoded = true;
      return photo;
    }, () => undefined);
    void Promise.all([prepareAscent(), image]).then(async ([{ create, layers }, source]) => {
      if (!live) return;
      shot = create(film, ink, layers, landingView, source);
      measure();
      await shot.prepare();
      compiled = true;
    }).catch(() => { if (live) finish(); });

    function tick(now: number) {
      if (!live) return;
      const dt = previous ? Math.min(.067, (now - previous) / 1000) : 0;
      previous = now;
      if (!document.hidden && (decoded || compiled)) {
        // A little more time to take in the palms before the camera accelerates.
        clock += dt * (decoded ? .6 + .4 * ease(.6, 1, clock) : 1);
        if (root.hasAttribute("data-waiting")) root.removeAttribute("data-waiting");
        if (!compiled) clock = Math.min(clock, .96);
        if (shot && !canLand.current) clock = Math.min(clock, shot.alignAt);
      }
      const t = clock;
      const scale = Math.max(.12, 1.25 - .15 * t - .82 * ease(1.43, 2.29, t));
      if (t < 1.6) {
        photo.style.transform = `scale(${scale})`;
        photo.style.opacity = decoded ? String(ease(0, .29, t) * (1 - ease(1, 1.43, t))) : "0";
        film.style.opacity = String(ease(decoded ? .82 : 0, decoded ? 1 : .35, t));
      }
      if (t < 3.2) {
        root.style.setProperty("--caption", String(ease(.22, .72, t) * (1 - ease(2.69, 3.06, t))));
      }
      if (shot && compiled && (t >= .8 || !decoded)) {
        try { shot.paint(t, box, scale); } catch { finish(); return; }
        if (t >= shot.alignAt && canLand.current) {
          mode.style.setProperty("--landing", "1");
          film.style.opacity = String(1 - ease(shot.alignAt, shot.alignAt + .65, t));
        }
        if (t >= shot.finishAt) { finish(); return; }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      preference.removeEventListener("change", finish);
      film.removeEventListener("webglcontextlost", finish);
      observer.disconnect();
      shot?.dispose();
      mode.style.removeProperty("--landing");
    };
  }, [finish]);

  return (
    <div className="ascent" aria-hidden="true" ref={layer} data-waiting="">
      <GlobeLoadingState />
      <div className="journey-passage" />
      <canvas className="ascent-film" />
      <img className="ascent-shore" src={shoreUrl} alt="" decoding="async" draggable={false} />
      <canvas className="ascent-routes" />
      <div className="ascent-location">
        <p>{travelPreviewContent.origin}</p>
        <span>{travelLocationByIsoCode.get("CHN")?.highlight}</span>
      </div>
    </div>
  );
}
