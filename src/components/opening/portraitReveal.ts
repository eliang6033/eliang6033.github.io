import { cellsPerRadius, grain, portraitAxis, smooth } from "./pixelGrid";

type Site = { x: number; y: number; delay: number; offsetX: number; offsetY: number };

// Use the existing image as a colour table. Only the temporary dot mask
// changes per frame; the original <img> is untouched once the intro ends.
export function createPortraitReveal(figure: HTMLElement, photo: HTMLImageElement) {
  const sheet = document.createElement("canvas");
  const tiles = document.createElement("canvas");
  const mask = sheet.getContext("2d");
  const colors = tiles.getContext("2d");
  if (!mask || !colors) return;
  sheet.setAttribute("aria-hidden", "true");
  sheet.hidden = true;
  figure.append(sheet);
  let cells: Site[] = [];
  let w = 0, h = 0, pitch = 0, left = 0, top = 0;
  let ready = false;

  function measure(box: DOMRect, radius: number) {
    ready = false;
    w = box.width;
    h = box.height;
    if (!w || !h || !photo.naturalWidth) return;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    sheet.width = Math.ceil(w * scale);
    sheet.height = Math.ceil(h * scale);
    mask!.setTransform(sheet.width / w, 0, 0, sheet.height / h, 0, 0);
    mask!.imageSmoothingEnabled = false;
    pitch = radius / cellsPerRadius;
    const cx = Math.round(.5 * w / pitch), cy = Math.round(portraitAxis * h / pitch);
    left = .5 * w - (cx + .5) * pitch;
    top = portraitAxis * h - (cy + .5) * pitch;
    tiles.width = Math.ceil((w - left) / pitch);
    tiles.height = Math.ceil((h - top) / pitch);
    colors!.imageSmoothingQuality = "high";
    // Sample the same crop as the still portrait when the mobile reveal resolves.
    const style = getComputedStyle(photo);
    if (style.objectFit === "cover") {
      const [x, y] = style.objectPosition.split(" ").map(value => parseFloat(value) / 100);
      const fit = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
      const sw = w / fit, sh = h / fit;
      colors!.drawImage(photo, (photo.naturalWidth - sw) * x, (photo.naturalHeight - sh) * y,
        sw, sh, 0, 0, tiles.width, tiles.height);
    } else {
      colors!.drawImage(photo, 0, 0, tiles.width, tiles.height);
    }
    cells = [];
    for (let row = 0; row < tiles.height; row++) {
      for (let col = 0; col < tiles.width; col++) {
        const d = Math.hypot(col - cx, row - cy) / cellsPerRadius;
        const edge = smooth((d - .66) / .92);
        const spread = pitch * (.32 + 1.8 * edge);
        cells.push({
          x: left + (col + .5) * pitch,
          y: top + (row + .5) * pitch,
          delay: .587 + .168 * edge + .134 * grain(col, row),
          offsetX: spread * (grain(col + 13, row) - .5),
          offsetY: spread * (grain(col, row + 19) - .5),
        });
      }
    }
    ready = true;
  }

  function paint(t: number, transform: string) {
    const resolve = smooth((t - .91) / .16);
    sheet.hidden = !ready || t < .584 || resolve === 1;
    photo.style.opacity = String(ready ? smooth((t - .871) / .10) : smooth((t - .72) / .27));
    if (sheet.hidden) return;
    sheet.style.opacity = String(1 - resolve);
    sheet.style.transform = transform;
    const ctx = mask!;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#132c25";
    const join = smooth((t - .833) / .134);
    const side = pitch * (.73 + .31 * join);
    for (const dot of cells) {
      const born = smooth((t - dot.delay) / .085);
      if (!born) continue;
      const dx = dot.x + dot.offsetX * (1 - born);
      const dy = dot.y + dot.offsetY * (1 - born);
      const s = side * born;
      ctx.fillRect(dx - s/2, dy - s/2, s, s);
    }
    // Colour enters after the silhouette. Keep the contrast of the early
    // marks against the light paper without turning it into a white flash.
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = .51 + .49 * smooth((t - .68) / .23);
    ctx.drawImage(tiles, left, top, tiles.width * pitch, tiles.height * pitch);
    ctx.globalAlpha = 1;
  }

  return { measure, paint, dispose: () => sheet.remove() };
}
