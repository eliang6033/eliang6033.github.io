// Trace the rendered text instead of duplicating copy or guessing line breaks.
// Only the temporary dots are drawn here. Native type takes over at the end.
import { grain, smooth } from "./pixelGrid";

type Cell = {
  x: number; y: number; color: string; coverage: number;
  delay: number; dx: number; dy: number;
};

function typeset(group: HTMLElement, box: DOMRect, pitch: number, title: boolean) {
  const mask = document.createElement("canvas");
  const scale = title ? 1 : 2; // Oversample thin strokes in navigation and body text.
  mask.width = scale * Math.ceil(box.width / pitch) * pitch;
  mask.height = scale * Math.ceil(box.height / pitch) * pitch;
  const pen = mask.getContext("2d");
  if (!pen) return;

  pen.scale(scale, scale);
  const text = document.createTreeWalker(group, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let seed: { x: number; y: number } | undefined;
  for (let node = text.nextNode(); node; node = text.nextNode()) {
    if (!node.textContent?.trim() || !node.parentElement) continue;
    const style = getComputedStyle(node.parentElement);
    pen.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(" ");
    pen.fillStyle = style.color;
    const metrics = pen.measureText(node.textContent);
    // Measure each character in situ so kerning, negative tracking, italics
    // and the responsive line break are preserved even on a narrow screen.
    for (let i = 0; i < node.textContent.length; i++) {
      const char = node.textContent[i];
      if (!char.trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const x = rect.left - box.left;
      const y = rect.top - box.top + (rect.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
      pen.fillText(style.textTransform === "uppercase" ? char.toUpperCase() : char, x, y);
      if (title && !seed && char === "i") {
        const dot = pen.measureText(char);
        seed = { x: x + dot.width / 2, y: y - dot.actualBoundingBoxAscent + pitch / 2 };
      }
    }
  }

  return { mask, scale, origin: seed ?? { x: 0, y: 0 } };
}

function sampleDots({ mask, scale, origin }: NonNullable<ReturnType<typeof typeset>>, pitch: number) {
  const grid = document.createElement("canvas");
  grid.width = mask.width / (pitch * scale);
  grid.height = mask.height / (pitch * scale);
  const ctx = grid.getContext("2d");
  if (!ctx) return [];
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(mask, 0, 0, grid.width, grid.height);
  const data = ctx.getImageData(0, 0, grid.width, grid.height).data;
  const cells: Cell[] = [];
  let nearest: Cell | undefined;
  let closest = Infinity;
  for (let i = 0; i < data.length; i += 4) {
    const coverage = data[i + 3] / 255;
    if (coverage < .06) continue;
    const x = ((i / 4) % grid.width + .5) * pitch;
    const y = (Math.floor(i / 4 / grid.width) + .5) * pitch;
    const distance = Math.hypot(x - origin.x, y - origin.y);
    const color = `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`;
    // Birth times are independent of the reading direction. Short captions,
    // navigation and both lines of the name assemble across their whole width.
    const id = i / 4;
    const cell = {
      x, y, color, coverage,
      delay: .035 + .345 * grain(id, 37),
      dx: (grain(id, 17) - .5) * 4.6 * pitch,
      dy: (grain(id, 53) - .5) * 4.6 * pitch,
    };
    cells.push(cell);
    if (distance < closest) { closest = distance; nearest = cell; }
  }
  if (nearest) nearest.delay = 0;
  return cells;
}

function letterGroup(group: HTMLElement, title: boolean) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.setAttribute("aria-hidden", "true");
  group.dataset.ink = "";
  group.append(canvas);
  let lastProgress = -1;
  let pitch = 0;
  let dots: Cell[] = [], fine: Cell[] = [];

  const measure = () => {
    const box = canvas.getBoundingClientRect();
    lastProgress = -1;
    if (!box.width || !box.height || box.y >= innerHeight) {
      dots = fine = [];
      return;
    }
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.ceil(box.width * ratio);
    canvas.height = Math.ceil(box.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const em = parseFloat(getComputedStyle(group).fontSize);
    pitch = title ? 2 * Math.max(2, Math.round(em / 30)) : em >= 18 ? 3 : 2;
    const mask = typeset(group, box, pitch, title);
    dots = mask ? sampleDots(mask, pitch) : [];
    fine = mask ? sampleDots(mask, pitch / 2) : [];
    // Complementary coverage between coarse and fine cells keeps strokes
    // equally dark as a single pixel resolves into four smaller ones.
    ctx.globalCompositeOperation = "lighter";
  };

  // All phase changes are functions of the scrubber, not wall-clock timers.
  const paint = (progress: number) => {
    if (progress === lastProgress) return;
    lastProgress = progress;
    const ink = smooth((progress - .81) / .19);
    const native = dots.length ? 1 - (1 - ink) ** 2 : smooth(progress);
    group.style.setProperty("--ink-progress", native * 100 + "%");
    group.style.setProperty("--ink-layer", String(smooth(progress / .14)));
    const visible = dots.length > 0 && progress > 0 && ink < 1;
    canvas.style.visibility = visible ? "visible" : "hidden";
    if (!visible) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Hold the complete matrix, subdivide once, then return to native text.
    // Refinement is synchronised across the line, never a left-to-right wipe.
    const solid = smooth((progress - .61) / .15);
    const divide = smooth((progress - .717) / .13);
    for (const layer of [dots, fine]) {
      const coarse = layer === dots;
      const opacity = (coarse ? 1 - divide : divide) * (1 - ink * ink);
      if (!opacity) continue;
      for (const cell of layer) {
        const bloom = coarse ? smooth((progress - cell.delay) / .16) : 1;
        if (!bloom) continue;
        const side = coarse ? pitch * bloom * (.68 + .32 * solid) : pitch / 2;
        const travel = (1 - bloom) ** 2;
        const x = cell.x + cell.dx * travel - side / 2;
        const y = cell.y + cell.dy * travel - side / 2;
        ctx.fillStyle = cell.color;
        ctx.globalAlpha = opacity * bloom * Math.pow(cell.coverage, coarse ? .46 + .54 * solid : 1);
        if (title && solid < 1 && typeof ctx.roundRect === "function") {
          ctx.beginPath();
          ctx.roundRect(x, y, side, side, side / 2 * (1 - solid));
          ctx.fill();
        } else {
          ctx.fillRect(x, y, side, side);
        }
      }
    }
  };
  function dispose() {
    canvas.remove();
    delete group.dataset.ink;
    group.style.removeProperty("--ink-progress");
    group.style.removeProperty("--ink-layer");
  }
  return { measure, paint, dispose };
}

// Offset and duration in milliseconds from the first point of the name.
// The last two groups are visible only in particularly tall viewports.
const sequence = [
  ["#name", 0, 1780],
  [".intro .kicker", 535, 1480],
  [".intro .statement", 690, 1490],
  [".intro .school", 860, 1470],
  [".intro .degree", 975, 1450],
  [".intro .research-focus", 1070, 1440],
  [".intro .social", 1300, 1340],
  [".mast", 1360, 1360],
  ["#research > .sectionhead", 1390, 1330],
  ["#research > .pub, #research > .current, #experience > .sectionhead, .roles li", 1450, 1290],
] as const;

export const typeDurationMs = Math.max(...sequence.map(([, start, duration]) => start + duration));

export function createTextReveal(site: HTMLElement, phone = false) {
  if (!CSS.supports("-webkit-text-fill-color", "color-mix(in srgb, currentColor 50%, transparent)")) return;
  // On small screens reserve the fine dot matrix for the name. Let the
  // smaller lines resolve as native type on the very same pause/seek clock.
  const lines = phone ? [".kicker", ".statement", ".bio"].map((selector, i) => ({
    element: site.querySelector<HTMLElement>(".intro " + selector),
    start: 425 + i * 215,
    last: -1,
  })) : [];
  const groups = (phone ? sequence.slice(0, 1) : sequence).flatMap(([selector, start, duration]) =>
    Array.from(site.querySelectorAll<HTMLElement>(selector), element => ({
      start, duration, letters: letterGroup(element, selector === "#name"),
    }))
  );
  return {
    measure() {
      for (const { letters } of groups) letters?.measure();
    },
    paint(ms: number) {
      for (const line of lines) {
        const progress = smooth((ms - line.start) / 850);
        if (progress === line.last) continue;
        line.element?.style.setProperty("--print", String(progress));
        line.last = progress;
      }
      for (const { start, duration, letters } of groups) {
        letters?.paint(Math.min(1, Math.max(0, (ms - start) / duration)));
      }
    },
    dispose() {
      for (const { element } of lines) element?.style.removeProperty("--print");
      for (const { letters } of groups) letters?.dispose();
    },
  };
}
