type Ease = (from: number, to: number, progress: number) => number;

// The letters are windows in the paper. The image behind them is the
// travel dock's existing shore, in its final full-bleed frame at the handoff.
export function coastReel(title: HTMLElement, plane: HTMLElement, ease: Ease) {
  const word = title.querySelector<HTMLElement>(".coast-word")!;
  const baseline = word.querySelector("span")!;
  const aperture = title.querySelector("text")!;
  let x = 0, y = 0, width = 0, cap = 0;

  function reset() {
    title.removeAttribute("data-coast");
    plane.removeAttribute("data-coast");
    plane.style.removeProperty("--coast-width");
    plane.style.removeProperty("--shore-arrival");
    title.removeAttribute("style");
  }

  function measure() {
    reset();
    const rect = word.getBoundingClientRect();
    x = rect.left;
    y = baseline.getBoundingClientRect().top;
    width = rect.width;
    const font = getComputedStyle(word);
    aperture.style.fontSize = font.fontSize;
    aperture.style.letterSpacing = font.letterSpacing;
    cap = parseFloat(font.fontSize) * .7;
  }

  function draw(p: number) {
    const enter = ease(.227, .4, p);
    const open = p >= .435 && p < .995 && width > 0;
    title.toggleAttribute("data-coast", open);
    plane.toggleAttribute("data-coast", open);
    // Let the coast fill the frame before exposing its location caption.
    plane.style.setProperty("--shore-arrival", String(ease(.955, .995, p)));
    title.style.opacity = String(enter * (1 - ease(.955, .995, p)));
    title.style.setProperty("--rise", `${(1 - enter) * 8}svh`);
    title.style.setProperty("--size", String(.91 + .09 * enter));
    title.style.setProperty("--focus", `${(1 - enter) * 5}px`);
    if (!open) return;

    const w = title.clientWidth, h = innerHeight;
    const part = ease(.45, .565, p);
    const move = ease(.46, .686, p);
    const push = ease(.73, .976, p);
    const maxWidth = Math.min(w * .835, h * 1.62);
    const scale = 1 + (maxWidth / width - 1) * ease(.505, .7, p)
      + maxWidth / width * push * .95;
    const left = x + (w / 2 - x - width / 2) * move - width * (scale - 1) / 2;
    const base = y + (h / 2 - y + cap / 2) * move + cap * (scale - 1) / 2;
    aperture.setAttribute("transform", `translate(${left} ${base}) scale(${scale})`);
    aperture.setAttribute("stroke-width", String(cap * (.045 * move + .115 * push)));
    title.style.setProperty("--parting", String(part));
    // Glimpse the coast in the lettering while the chapter is still legible.
    title.style.setProperty("--dye", String(1 - ease(.445, .565, p)));
    title.style.setProperty("--paper-veil", String(1 - ease(.811, .963, p)));

    // First fit the diagonal band of waves and palms into the type. Finish
    // exactly at object-fit: cover, scale(1.25) of the 3:2 Hainan photograph.
    const full = Math.max(w, h * 1.5) * 1.25;
    const crop = maxWidth * 1.08;
    plane.style.setProperty("--coast-width", `${crop + (full - crop) * ease(.692, .855, p)}px`);
  }

  return { draw, measure, reset };
}
