import { Mesh, OrthographicCamera, Scene, SphereGeometry, WebGLRenderer } from "three";
import { globeRadiusRatio, type TravelView } from "../travelDots";
import { flightOrigin, paintAirTrails } from "./airTrails";
import { islandCenter } from "./coastalDots";
import { createLand, createSea, type DotLayer } from "./dotAtlas";
import { mix, smooth } from "./regionalProjection";
import { createShorePixels } from "./shorePixels";

export { loadDotLayers } from "./coastalDots";

const departAt = 2.8;
const alignAt = 6.4;
const finishAt = departAt + 4.6;
const rad = Math.PI / 180;

// One outward camera move: north coast, whole island, then the directory.
// The last stops retain the timing and scale of the original 13 departures.
function altitude(t: number, fit: number) {
  const stops = [
    [0, 128, 0], [1.39, 91, -.94], [1.85, 38, -2.56], [2.35, 16.7, -.34], [departAt, 13.7, -.76],
    [3.72, 5.80, -1.28], [4.84, 1.50, -1.09], [5.79, .60, -.84], [alignAt, fit, 0],
  ];
  for (let i = 1; i < stops.length; ++i) {
    const [end, r1, m1] = stops[i];
    if (t > end) continue;
    const [start, r0, m0] = stops[i - 1];
    const dt = end - start, u = (t - start) / dt;
    const curve = u * (1 - u) * dt * (m0 * (1 - u) - m1 * u);
    return Math.exp(mix(Math.log(r0), Math.log(r1), u * u * (3 - 2 * u)) + curve);
  }
  return fit;
}

export function createAscent(canvas: HTMLCanvasElement, routes: HTMLCanvasElement,
    layers: DotLayer[], destination: TravelView, photo?: HTMLImageElement) {
  const renderer = new WebGLRenderer({canvas, alpha: true, powerPreference: "low-power"});
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 6);
  const sea = new Mesh(new SphereGeometry(1, 144, 96), createSea());
  const land = layers.map((layer, i) => createLand(layer, 1, i));
  scene.add(sea, ...land);
  const shore = photo && createShorePixels(photo);
  if (shore) scene.add(shore.mesh);
  const ink = routes.getContext("2d");
  let w = 0, h = 0;
  function resize(width: number, height: number) {
    w = width; h = height;
    const density = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2300000 / (w * h)));
    renderer.setPixelRatio(density);
    renderer.setSize(w, h, false);
    routes.width = canvas.width; routes.height = canvas.height;
    ink?.setTransform(density, 0, 0, density, 0, 0);
  }
  function paint(t: number, box: DOMRect, scale: number) {
    const short = Math.min(w, h);
    const finalRadius = Math.min(box.width, box.height) * globeRadiusRatio;
    const radius = altitude(t, finalRadius / short) * short;
    const arrive = smooth(4.68, alignAt, t);
    const island = smooth(1.42, 2.34, t) * (1 - smooth(2.20, 3.02, t));
    const x = mix(w / 2 + Math.max(0, w - h) * .105 * island, box.left + box.width / 2, arrive);
    const y = mix(h / 2 - short * .065 * island, box.top + box.height / 2, arrive);
    const world = smooth(3.15, alignAt, t);
    const pull = smooth(1.42, 2.38, t);
    const lat = mix(mix(flightOrigin.lat, islandCenter.lat, pull), destination.lat, world);
    const lng = mix(mix(flightOrigin.lng, islandCenter.lng, pull), destination.lng, world);
    const a = lat * rad, b = lng * rad;
    camera.position.set(3 * Math.cos(a) * Math.sin(b), 3 * Math.sin(a), 3 * Math.cos(a) * Math.cos(b));
    camera.lookAt(0, 0, 0);
    camera.left = -x / radius; camera.right = (w - x) / radius;
    camera.top = y / radius; camera.bottom = (y - h) / radius;
    camera.updateProjectionMatrix();

    // Follow the projected point on the coast, not the centre of the screen.
    const delta = (flightOrigin.lng - lng) * rad;
    const north = Math.sin(flightOrigin.lat * rad), r = Math.cos(flightOrigin.lat * rad);
    const originX = x + radius * r * Math.sin(delta);
    const originY = y + radius * (r * Math.cos(delta) * Math.sin(a) - north * Math.cos(a));
    shore?.paint(t, w, h, originX, originY, scale);

    // The nearest samples spread out at beach scale.
    // Only two successive densities can be visible in any frame.
    const zoom = Math.min(land.length - 1, Math.max(0, Math.log2(1.8 * radius / short)));
    sea.material.uniforms.zoom.value = zoom;
    // Dim the brightest land inks only while the gold trails pass over them.
    const reveal = shore ? smooth(1.39, 1.96, t) : 1;
    const contrast = 1 - .38 * smooth(2.74, 3.67, t) * (1 - smooth(5.92, 6.46, t));
    land.forEach((dots, i) => {
      const weight = reveal * (1 - smooth(.1, .9, Math.abs(zoom - i)));
      dots.visible = weight > 0;
      dots.material.uniforms.visibility.value = contrast * weight * (1.28 - .28 * weight);
    });
    renderer.render(scene, camera);
    if (!ink) return;
    ink.clearRect(0, 0, w, h);
    const flight = (t - departAt) / (finishAt - departAt);
    if (flight > 0) paintAirTrails(ink, { x, y, radius, lat, lng }, flight);

    // Pick out the same point on the north coast that the jets leave from.
    const mark = smooth(1.93, 2.32, t) * (1 - smooth(2.8, 3.1, t));
    if (!mark) return;
    ink.save();
    ink.translate(originX, originY);
    ink.globalAlpha = mark;
    ink.fillStyle = "#ffda78";
    ink.strokeStyle = "#10292b";
    ink.lineWidth = 2;
    ink.beginPath(); ink.arc(0, 0, 5, 0, Math.PI * 2); ink.fill(); ink.stroke();
    ink.globalAlpha = mark * .85;
    ink.strokeStyle = "#fff2c8";
    ink.lineWidth = 1.25;
    ink.beginPath(); ink.arc(0, 0, 9 + 9 * smooth(1.8, 3.1, t), 0, Math.PI * 2); ink.stroke();
    ink.restore();
  }
  function dispose() {
    for (const mesh of [sea, ...land]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    shore?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { paint, resize, dispose, alignAt, finishAt,
    prepare: () => renderer.compileAsync(scene, camera),
  };
}
