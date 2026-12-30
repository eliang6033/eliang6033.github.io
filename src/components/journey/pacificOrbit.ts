import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { GlobeMethods } from "react-globe.gl";
import { globeRadiusRatio, type TravelView } from "../travelDots";
import { flightOrigin } from "./airTrails";
import { mix, smooth } from "./regionalProjection";

// A little north of the Pacific midpoint brings Alaska into the top of the shot.
const view = { lat: 47, lng: 177 };
const rad = Math.PI / 180;

// The atlas uses a long, near-orthographic lens. Project onto its centred square,
// so the stars and the SVG stay registered even if the window changes size.
function onScreen({ lat, lng }: TravelView) {
  const delta = (lng - view.lng) * rad;
  const flat = Math.cos(lat * rad);
  return {
    x: globeRadiusRatio * flat * Math.sin(delta),
    y: globeRadiusRatio * (flat * Math.cos(delta) * Math.sin(view.lat * rad)
      - Math.sin(lat * rad) * Math.cos(view.lat * rad)),
  };
}
export const hainan = onScreen(flightOrigin);
export const california = onScreen({ lat: 32.72, lng: -117.16 }); // San Diego

export function usePacificOrbit(
  globeRef: RefObject<GlobeMethods | undefined>, root: RefObject<HTMLDivElement>,
  active: boolean, reduced: boolean,
) {
  const origin = useRef<TravelView>();
  const [arrived, setArrived] = useState(false);

  useLayoutEffect(() => {
    const globe = globeRef.current;
    if (!globe || (!active && !origin.current)) return;
    const start = globe.pointOfView();
    if (active) origin.current ??= { lat: start.lat, lng: start.lng };
    const end = active ? view : origin.current!;
    const dx = (end.lng - start.lng + 540) % 360 - 180;
    const distance = Math.hypot(dx * .8, end.lat - start.lat);
    const duration = reduced ? 0 : Math.min(1, distance / 35) *
      (active ? 1250 + 11 * distance : 950 + 8 * distance);
    if (active) root.current?.style.setProperty("--turn", duration + "ms");
    setArrived(false);
    let frame = 0;
    let last = performance.now();
    let elapsed = active || reduced ? 0 : -175;
    const controls = globe.controls();
    // A deliberate drag during the return takes over from exactly this frame.
    function interrupt() {
      cancelAnimationFrame(frame);
      origin.current = undefined;
    }
    function advance(now: number) {
      elapsed += Math.max(0, Math.min(50, now - last));
      last = now;
      const t = duration ? smooth(0, duration, elapsed) : 1;
      const lift = Math.min(5, distance * .07) * Math.sin(Math.PI * t);
      // Leave altitude to the responsive globe. Do not enqueue a second tween.
      globe!.pointOfView({ lat: mix(start.lat, end.lat, t) + lift, lng: start.lng + dx * t }, 0);
      if (t < 1) frame = requestAnimationFrame(advance);
      else if (active) setArrived(true);
      else origin.current = undefined;
    }
    if (!active) controls.addEventListener("start", interrupt);
    if (duration) frame = requestAnimationFrame(advance);
    else advance(last);
    return () => {
      cancelAnimationFrame(frame);
      controls.removeEventListener("start", interrupt);
    };
  }, [active, reduced, globeRef, root]);
  return active && arrived;
}
