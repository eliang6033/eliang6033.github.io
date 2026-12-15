// Trace the rendered text instead of duplicating copy or guessing line breaks.
// Only the temporary dots are drawn here. Native type takes over at the end.
type Cell = { x: number; y: number; color: string; coverage: number; delay: number };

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
  let reach = 1;
  let nearest: Cell | undefined;
  for (let i = 0; i < data.length; i += 4) {
    const coverage = data[i + 3] / 255;
    if (coverage < .06) continue;
    const x = ((i / 4) % grid.width + .5) * pitch;
    const y = (Math.floor(i / 4 / grid.width) + .5) * pitch;
    const distance = Math.hypot(x - origin.x, y - origin.y);
    const color = `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`;
    const cell = { x, y, color, coverage, delay: distance };
    cells.push(cell);
    reach = Math.max(reach, distance);
    if (!nearest || distance < nearest.delay) nearest = cell;
  }
  // A little fixed variation breaks up the circular wave without flicker
  // or changing the lettering when the playhead is scrubbed backwards.
  for (const cell of cells) {
    const offset = (cell.x * .618 + cell.y * .414) % 1;
    cell.delay = cell === nearest ? 0 : .07 + .29 * cell.delay / reach + .04 * offset;
  }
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
    pitch = title ? 2 * Math.max(2, Math.round(parseFloat(getComputedStyle(group).fontSize) / 30)) : 1.5;
    const mask = typeset(group, box, pitch, title);
    dots = mask ? sampleDots(mask, pitch) : [];
    fine = title && mask ? sampleDots(mask, pitch / 2) : [];
    // Complementary coverage between coarse and fine cells keeps strokes
    // equally dark as a single pixel resolves into four smaller ones.
    ctx.globalCompositeOperation = "lighter";
  };

  // All phase changes are functions of the scrubber, not wall-clock timers.
  const paint = (progress: number) => {
    if (progress === lastProgress) return;
    lastProgress = progress;
    const ink = title ? smooth((progress - .815) / .185) : smooth((progress - .57) / .42);
    const native = dots.length ? 1 - (1 - ink) ** 2 : smooth(progress);
    group.style.setProperty("--ink-progress", native * 100 + "%");
    group.style.setProperty("--ink-layer", title ? "1" : String(smooth(progress / .3)));
    const visible = dots.length > 0 && progress > 0 && ink < 1;
    canvas.style.visibility = visible ? "visible" : "hidden";
    if (!visible) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const layer of [dots, fine]) {
      const coarse = layer === dots;
      for (const cell of layer) {
        // All dots have landed by 49%. Hold the complete matrix for ~270ms,
        // then close the gaps and resolve the fine strokes from left to right.
        const bloom = coarse ? smooth((progress - cell.delay) / .09) : 1;
        const refine = progress - .14 * cell.delay;
        const solid = coarse ? smooth((refine - .65) / .12) : 1;
        const divide = title ? smooth((refine - .74) / .125) : 0;
        const opacity = (coarse ? bloom * (1 - divide) : divide) * (1 - ink * ink);
        if (!opacity) continue;
        const side = coarse ? pitch * bloom * (.64 + .36 * solid) : pitch / 2;
        ctx.fillStyle = cell.color;
        ctx.globalAlpha = opacity * Math.pow(cell.coverage, coarse ? .48 + .52 * solid : 1);
        if (title && solid < 1 && typeof ctx.roundRect === "function") {
          ctx.beginPath();
          ctx.roundRect(cell.x - side / 2, cell.y - side / 2, side, side, side / 2 * (1 - solid));
          ctx.fill();
        } else {
          ctx.fillRect(cell.x - side / 2, cell.y - side / 2, side, side);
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

function smooth(value: number) {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
}

// Offset and duration in milliseconds from the first point of the name.
// The last two groups are visible only in particularly tall viewports.
const sequence = [
  ["#name", 0, 1700],
  [".intro .kicker", 1010, 860],
  [".intro .degree", 1250, 790],
  [".intro .school", 1340, 770],
  [".intro .research-focus", 1410, 750],
  [".intro .actions", 1490, 730],
  [".intro .social", 1560, 720],
  [".mast", 1570, 780],
  ["#research > .sectionhead", 1610, 730],
  ["#research > .pub", 1660, 690],
] as const;

export const typeDurationMs = Math.max(...sequence.map(([, start, duration]) => start + duration));

export function createTextReveal(site: HTMLElement) {
  if (!CSS.supports("-webkit-text-fill-color", "color-mix(in srgb, currentColor 50%, transparent)")) return;
  const groups = sequence.flatMap(([selector, start, duration]) =>
    Array.from(site.querySelectorAll<HTMLElement>(selector), element => ({
      start, duration, letters: letterGroup(element, selector === "#name"),
    }))
  );
  return {
    measure() {
      for (const { letters } of groups) letters?.measure();
    },
    paint(ms: number) {
      for (const { start, duration, letters } of groups) {
        letters?.paint(Math.min(1, Math.max(0, (ms - start) / duration)));
      }
    },
    dispose() {
      for (const { letters } of groups) letters?.dispose();
    },
  };
}
