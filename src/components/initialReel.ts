type Point = { x: number; y: number; size: number };
type Ink = Point & { layer: HTMLElement; dx: number; dy: number };
type Ease = (from: number, to: number, p: number) => number;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function center(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

// Track the actual inline boxes, including the typeface's own baseline and
// side bearings. A second inline span gives us the same metrics off the page.
export function initialReel(root: HTMLElement, ease: Ease) {
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const stage = find(".initial-reel");
  const travel = find(".chapter--travel .chapter-line");
  const experience = find('[data-scene="experience"] .reel-plane');
  let ink: { job: Ink; explore: Ink } | undefined;
  let exitY = 0, height = 0, header = 0;

  function reset() {
    root.removeAttribute("data-handoff");
    travel.style.removeProperty("--follow-x");
    travel.style.removeProperty("--follow-y");
  }

  function measure(top: number) {
    stage.replaceChildren();
    ink = undefined;
    const sources = ["internships", "explore"].map(key => find(`[data-initial="${key}"]`));
    // If the copy changes, keep the ordinary title transitions.
    if (sources.some(el => !el)) return;
    const layers = sources.map(el => {
      const layer = document.createElement("span");
      const letter = document.createElement("span");
      const style = getComputedStyle(el);
      layer.style.fontFamily = style.fontFamily;
      layer.style.fontSize = style.fontSize;
      layer.style.fontStyle = style.fontStyle;
      layer.style.fontWeight = style.fontWeight;
      layer.style.lineHeight = style.lineHeight;
      layer.style.letterSpacing = style.letterSpacing;
      layer.style.color = style.color;
      letter.textContent = el.textContent;
      layer.append(letter);
      return layer;
    });
    stage.append(...layers);
    const [job, explore] = layers.map((layer, i) => {
      const { x: dx, y: dy } = center(layer.firstElementChild as HTMLElement);
      return { ...center(sources[i]), size: parseFloat(layer.style.fontSize), layer, dx, dy };
    });
    const page = experience.getBoundingClientRect();
    // On short phones the title can scroll above the nav before Travel.
    // Use the bottom of the real page, not the landing point from the cut in.
    const pinnedHeight = parseFloat(experience.style.getPropertyValue("--page-height")) || page.height;
    exitY = top + job.y - page.top - pinnedHeight;
    header = top;
    height = innerHeight - top;
    ink = { job, explore };
  }

  function paint(letter: Ink, point: Point, opacity: number, shear = 0) {
    const style = letter.layer.style;
    style.opacity = String(opacity);
    if (!opacity) return;
    const scale = point.size / letter.size;
    style.transform = `translate3d(${point.x}px,${point.y}px,0) skewX(${shear}deg) scale(${scale}) translate(${-letter.dx}px,${-letter.dy}px)`;
  }

  // Every frame is a function of scroll position, including a reversal in
  // the middle of a change of typeface. There is no second animation clock.
  function draw(q: number, viewport: number) {
    if (q <= 0 || q >= .4 || !ink) {
      if (root.hasAttribute("data-handoff")) reset();
      return;
    }
    if (root.dataset.handoff !== "explore") root.dataset.handoff = "explore";
    const { job, explore } = ink;
    // The upright stem turns into the italic pronoun. The actual travel
    // title takes over before the coast opens inside "world".
    const target = { ...explore, y: explore.y + (viewport - height) / 2 };
    const take = ease(.077, .388, q);
    const italic = ease(.139, .248, q);
    const point = {
      x: mix(job.x, target.x, ease(.092, .382, q)),
      y: mix(Math.max(header - job.size, viewport + exitY), target.y, take),
      size: mix(job.size, target.size, ease(.067, .31, q)),
    };
    paint(job, point, 1 - italic, -12 * italic);
    paint(explore, point, italic, 12 * (1 - italic));
    travel.style.setProperty("--follow-x", (point.x - target.x) + "px");
    travel.style.setProperty("--follow-y", (point.y - target.y) + "px");
  }

  return { measure, draw, reset };
}
