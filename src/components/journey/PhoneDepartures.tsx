import { useEffect, useRef, type MutableRefObject } from "react";
import type { GlobeMethods } from "react-globe.gl";
import { globeRadiusRatio } from "../travelDots";
import { flightOrigin, paintAirTrails } from "./airTrails";
import { landingView } from "./HainanPassage";
import { smooth } from "./regionalProjection";

interface Props {
  globeRef: MutableRefObject<GlobeMethods | undefined>;
  ready: boolean;
  engaged: boolean;
}

// Project the same flights onto the *live* atlas. No second globe, scroll
// lock or additional landing screen; a first touch still reaches the map.
export default function PhoneDepartures({ globeRef, ready, engaged }: Props) {
  const layer = useRef<HTMLCanvasElement>(null);
  const seen = useRef(false);

  useEffect(() => {
    if (engaged) seen.current = true;
    const canvas = layer.current;
    const globe = globeRef.current;
    if (!ready || seen.current || !globe || !canvas || !window.IntersectionObserver) return;
    const context = canvas.getContext("2d");
    if (!context || typeof Path2D === "undefined" || !Path2D.prototype.addPath) return;

    let frame = 0;
    let visible = false;
    const stop = () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      canvas.width = canvas.height = 0;
    };
    const sync = () => {
      if (!visible || document.hidden) {
        if (frame) stop();
        return;
      }
      if (seen.current) return;
      seen.current = true;
      const { lat, lng } = globe.pointOfView();
      if (Math.abs(lat - landingView.lat) + Math.abs(lng - landingView.lng) > .1) return stop();
      const width = canvas.clientWidth, height = canvas.clientHeight;
      const ratio = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const ctx = context;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const sphere = { lat, lng, x: width / 2, y: height / 2, radius: Math.min(width, height) * globeRadiusRatio };
      const origin = globe.getScreenCoords(flightOrigin.lat, flightOrigin.lng);
      const glint = ctx.createRadialGradient(origin.x, origin.y, 1, origin.x, origin.y, 21);
      glint.addColorStop(0, "#fffdef");
      glint.addColorStop(.18, "#ffe1a6bf");
      glint.addColorStop(1, "#ffc46500");
      const start = performance.now();
      const draw = (now: number) => {
        const t = (now - start) / 1000;
        const view = globe.pointOfView();
        // A vertical swipe should not interrupt the shot. A real turn of
        // the globe hands it over immediately, even midway through a flight.
        if (t > 4.65 || Math.abs(view.lat - lat) + Math.abs(view.lng - lng) > .03
          || canvas.clientWidth !== width || canvas.clientHeight !== height) return stop();
        ctx.clearRect(0, 0, width, height);
        if (t < 1.4) {
          ctx.globalAlpha = smooth(0, .38, t) * (1 - smooth(.52, 1.4, t));
          ctx.fillStyle = glint;
          ctx.fillRect(origin.x - 21, origin.y - 21, 42, 42);
        }
        ctx.globalAlpha = 1 - smooth(3.54, 4.65, t);
        paintAirTrails(ctx, sphere, (t - .37) / 3.95);
        frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= (frame ? .01 : .62);
      sync();
    }, { threshold: [.01, .62] });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    return stop;
  }, [ready, engaged, globeRef]);

  return <canvas className="phone-departures" aria-hidden="true" ref={layer} />;
}
