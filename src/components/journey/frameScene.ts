import type { GlobeMethods } from "react-globe.gl";
import type { shutterLens } from "./precisionLens";
import { globeRadiusRatio } from "../travelDots";

export interface FrameScene {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  cx: number;
  cy: number;
  radius: number;
  earth: HTMLCanvasElement;
  wall: HTMLCanvasElement;
  paper: DOMRect;
}

function layer(width: number, height: number, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / width, canvas.height / height);
  return ctx;
}

// Flatten the exact CSS crops once, including partially visible rows.
// The final frame can now dissolve into the real grid at 1:1 registration.
function printWall(sheet: HTMLElement, paper: DOMRect, c: CanvasRenderingContext2D, rolls: Map<number, HTMLImageElement>) {
  c.fillStyle = "#08110e";
  c.fillRect(0, 0, paper.width, paper.height);
  let visible = false;
  for (const tile of sheet.querySelectorAll<HTMLElement>(".print-cell")) {
    const r = tile.getBoundingClientRect();
    const x = Math.max(paper.left, r.left), y = Math.max(paper.top, r.top);
    const w = Math.min(paper.right, r.right) - x, h = Math.min(paper.bottom, r.bottom) - y;
    if (w <= 0 || h <= 0) continue;
    const source = rolls.get(Number(tile.dataset.roll));
    if (!source?.naturalWidth) return false;
    const slot = Number(tile.dataset.slot);
    const sw = source.naturalWidth / 7;
    const sh = source.naturalHeight / Number(tile.dataset.rows);
    visible = true;
    const art = tile.querySelector(".print-art")!.getBoundingClientRect();
    c.drawImage(source, (slot % 7 + (x - art.x) / art.width) * sw,
      (Math.floor(slot / 7) + (y - art.y) / art.height) * sh,
      w / art.width * sw, h / art.height * sh, x - paper.x, y - paper.y, w, h);
  }
  return visible;
}

export function shoot(sheet: HTMLElement, globe: GlobeMethods, lens: typeof shutterLens, rolls: Map<number, HTMLImageElement>) {
  const dialog = sheet.closest("dialog")!;
  const width = dialog.clientWidth, height = dialog.clientHeight;
  const density = Math.min(devicePixelRatio, 2, Math.sqrt(2300000 / (width * height)));
  const renderer = globe.renderer();
  const view = renderer.domElement;
  const box = view.getBoundingClientRect();
  if (!box.width || !box.height || renderer.getContext().isContextLost()) return;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const scale = parseFloat(getComputedStyle(view).getPropertyValue("--globe-scale")) || 1;
  const radius = globeRadiusRatio * Math.min(box.width, box.height) * scale;
  const d = radius * 2, crop = d * view.width / box.width;
  const copy = layer(d, d, Math.min(view.width / box.width, 1440 / d));
  // WebGL clears its back buffer after presentation. Capture one fresh
  // frame, not a persistent drawing buffer or a second globe renderer.
  renderer.render(globe.scene(), globe.camera());
  copy.drawImage(view, (view.width - crop) / 2, (view.height - crop) / 2, crop, crop, 0, 0, d, d);
  const ctx = layer(width, height, density);
  const canvas = ctx.canvas;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "print-surface";
  // The wall isn't exposed until the shutter opens. Frame the lens now,
  // then fill this same canvas once the visible negatives are decoded.
  const paper = sheet.getBoundingClientRect();
  const prints = layer(paper.width, paper.height, density);
  const wall = prints.canvas;
  const develop = () => printWall(sheet, paper, prints, rolls);
  const draw = lens({ ctx, width, height, cx, cy, radius, earth: copy.canvas, paper, wall });
  function paint(t: number) {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    draw(t);
    ctx.restore();
  }
  function dispose() {
    canvas.remove();
    canvas.width = wall.width = copy.canvas.width = 1;
  }
  paint(0);
  dialog.querySelector(".print-shade")!.after(canvas);
  return { canvas, paint, develop, dispose };
}
