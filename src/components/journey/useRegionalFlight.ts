import { useLayoutEffect, useRef } from "react";
import type { GlobeMethods } from "react-globe.gl";
import type { PerspectiveCamera } from "three";
import { travelLocationByIsoCode } from "../../data/travel";
import { globeRadiusRatio, loadTravelPoints, type TravelView } from "../travelDots";
import { createProjection, mix, smooth } from "./regionalProjection";
import "../../styles/regional-flight.css";

export type MapPhase = "globe" | "approach" | "map" | "return";
type Country = "CHN" | "USA";

// One reversible clock. The distance to the country determines the orbit,
// whereas the actual destination SVG determines the lens and landing point.
function fly(
  root: HTMLElement, globe: GlobeMethods, iso: Country, finish: (back: boolean) => void,
) {
  const stage = root.querySelector<HTMLElement>(".journey-globe-stage")!;
  const map = root.querySelector<HTMLElement>(".china-regional-stage")!;
  const canvas = root.querySelector<HTMLCanvasElement>(".atlas-transfer")!;
  const index = root.querySelector<HTMLElement>(".journey-directory")!;
  const camera = globe.camera() as PerspectiveCamera;
  const controls = globe.controls();
  const start = globe.pointOfView();
  const focus = travelLocationByIsoCode.get(iso)!.coordinates;
  const longitude = (focus.lng - start.lng + 540) % 360 - 180;
  const arc = Math.hypot(focus.lat - start.lat, longitude * .8);
  const turn = Math.min(1050, 240 + arc * 5.7);
  const overlap = turn * .74;
  const unfold = 1080;
  const total = overlap + unfold;
  // The globe and the transfer canvas are siblings in the same atlas scene.
  const stageRect = () => new DOMRect(stage.offsetLeft, stage.offsetTop, stage.clientWidth, stage.clientHeight);
  let rect = stageRect();
  let samples: TravelView[] | undefined;
  let projection: ReturnType<typeof createProjection> = null;
  let previous = performance.now();
  let time = 0, frame = 0, waiting = 0;
  let returning = false, aligned = false;
  let departureTime = 0;
  let disposed = false;
  const focalLength = () => rect.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  const fit = () => Math.min(rect.width, rect.height) * globeRadiusRatio;
  const zoom = focalLength() / (1 + start.altitude) / fit();
  controls.enabled = false;
  void loadTravelPoints().then(points => { if (!disposed) samples = points.samples[iso]; });
  const resize = new ResizeObserver(() => {
    rect = stageRect();
    projection = null;
  });
  resize.observe(stage);
  resize.observe(map);

  function render() {
    const u = Math.max(0, (time - overlap) / unfold);
    const rotation = aligned ? 1 : smooth(0, turn, time);
    const rise = Math.sin(rotation * Math.PI) * Math.min(8, arc * .07);
    const lat = mix(start.lat, focus.lat, rotation) + rise;
    const lng = start.lng + rotation * longitude;
    const home = fit();
    const fromRadius = home * mix(zoom, 1, rotation);
    const radius = mix(fromRadius, projection?.finalRadius ?? home * 2, smooth(.015, .87, u));
    // Stop moving the actual camera once the chart has fully taken over.
    if (u < .65) {
      globe.pointOfView({ lat, lng, altitude: focalLength() / radius - 1 }, 0);
    }
    const isolate = smooth(.13, .53, u);
    const directory = returning && aligned
      ? smooth(turn * .3, overlap + 310, departureTime) * smooth(overlap, Math.min(overlap + 440, departureTime), time)
      : smooth(turn * .3, overlap + 310, time);
    index.style.opacity = String(1 - directory);
    index.style.visibility = directory > .96 ? "hidden" : "";
    index.style.translate = `0 ${-10 * directory}px`;
    stage.style.opacity = String(1 - smooth(.25, .62, u));
    // Feather the horizon before the growing sphere reaches the stage edges.
    const edge = home * mix(1.18, .78, isolate);
    stage.style.maskImage = u > .04
      ? `radial-gradient(circle, black ${edge * (1 - isolate * .46)}px, transparent ${edge}px)`
      : "";
    projection?.draw(rect.x + rect.width / 2, rect.y + rect.height / 2, radius, u);
    map.style.setProperty("--plate", String(smooth(.52, .91, u)));
    map.style.setProperty("--relief", String(smooth(.64, .9, u)));
    map.style.setProperty("--type", String(smooth(.76, 1, u)));
    map.style.setProperty("--legend", String(smooth(.65, 1, u)));
    map.style.visibility = u > .52 ? "visible" : "hidden";
  }

  function advance(now: number) {
    const dt = Math.min(45, Math.max(0, now - previous));
    previous = now;
    if (!projection && samples) {
      const svg = map.querySelector<SVGSVGElement>(".china-region-map");
      if (svg) projection = createProjection(canvas, svg, iso, focus, samples);
    }
    // On a slow connection hold the centred country, not an empty frame.
    // Leave the normal loading / retry controls reachable on failure.
    const hold = !projection && waiting < 1600 && !map.querySelector(".china-regional-loading button");
    if (returning) time = Math.max(0, time - dt * 1.24);
    else if (hold && time >= turn) waiting += dt;
    else time = Math.min(total, time + dt);
    render();
    if (returning && time <= (aligned ? overlap : 0)) finish(true);
    else if (!returning && time >= total) finish(false);
    else frame = requestAnimationFrame(advance);
  }
  frame = requestAnimationFrame(advance);
  return {
    reverse() {
      if (returning) return;
      returning = true;
      aligned = time >= turn;
      departureTime = time;
      previous = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(advance);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.enabled = true;
      map.style.removeProperty("visibility");
      for (const name of ["--plate", "--relief", "--type", "--legend"]) map.style.removeProperty(name);
      stage.style.removeProperty("opacity");
      stage.style.removeProperty("mask-image");
      index.style.removeProperty("opacity");
      index.style.removeProperty("visibility");
      index.style.removeProperty("translate");
    },
  };
}

export function useRegionalFlight(country: Country | undefined, phase: MapPhase,
  instant: boolean, finish: (back: boolean) => void) {
  const root = useRef<HTMLDivElement>(null);
  const globeRef = useRef<GlobeMethods>();
  const controller = useRef<ReturnType<typeof fly>>();
  useLayoutEffect(() => {
    if (!country || !root.current || !globeRef.current || instant) return;
    const trip = fly(root.current, globeRef.current, country, finish);
    controller.current = trip;
    return () => {
      trip.dispose();
      controller.current = undefined;
    };
  }, [country, instant, finish]);
  useLayoutEffect(() => {
    const panel = root.current?.querySelector<HTMLElement>(".china-regional-stage");
    if (panel) panel.inert = phase !== "map";
    if (phase === "return") {
      if (controller.current) controller.current.reverse();
      else finish(true);
    } else if (phase === "approach" && !controller.current) finish(false);
  }, [phase, instant, finish]);
  return { root, globeRef };
}
