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
  const build = find(".chapter--experience .chapter-line");
  const travel = find(".chapter--travel .chapter-line");
  const writing = find('[data-scene="publications"]');
  const experience = find('[data-scene="experience"]');
  let ink: { start: Ink; learn: Ink; job: Ink; explore: Ink } | undefined;
  let exitY = 0, height = 0, header = 0;

  function reset() {
    root.removeAttribute("data-handoff");
    for (const title of [build, travel]) {
      title.style.removeProperty("--follow-x");
      title.style.removeProperty("--follow-y");
    }
  }

  function measure(top: number, frame: number) {
    stage.replaceChildren();
    ink = undefined;
    const sources = ["progress", "learn", "internships", "explore"].map(key => find(`[data-initial="${key}"]`));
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
    const [start, learn, job, explore] = layers.map((layer, i) => {
      const { x: dx, y: dy } = center(layer.firstElementChild as HTMLElement);
      return { ...center(sources[i]), size: parseFloat(layer.style.fontSize), layer, dx, dy };
    });
    const page = experience.getBoundingClientRect();
    start.y += top + frame - writing.getBoundingClientRect().bottom;
    // On short phones the title can scroll above the nav before Travel.
    // Use the bottom of the real page, not the landing point from the cut in.
    exitY = top + job.y - page.bottom;
    job.y += top - page.top;
    header = top;
    height = innerHeight - top;
    ink = { start, learn, job, explore };
  }

  function paint(letter: Ink, point: Point, opacity: number, shear = 0) {
    const style = letter.layer.style;
    style.opacity = String(opacity);
    if (!opacity) return;
    const scale = point.size / letter.size;
    style.transform = `translate3d(${point.x}px,${point.y}px,0) skewX(${shear}deg) scale(${scale}) translate(${-letter.dx}px,${-letter.dy}px)`;
  }

  function follow(title: HTMLElement, point: Point, anchor: Point) {
    title.style.setProperty("--follow-x", (point.x - anchor.x) + "px");
    title.style.setProperty("--follow-y", (point.y - anchor.y) + "px");
  }

  // Every frame is a function of scroll position, including a reversal in
  // the middle of a change of typeface. There is no second animation clock.
  function draw(p: number, q: number, viewport: number, ruleShift: (t: number) => number) {
    const cut = p > 0 && p < .94 ? "build" : q > 0 && q < .4 ? "explore" : "";
    if (!cut || !ink) {
      if (root.hasAttribute("data-handoff")) reset();
      return;
    }
    if (root.dataset.handoff !== cut) root.dataset.handoff = cut;
    const { start, learn, job, explore } = ink;
    if (cut === "build") {
      // Clear the small label vertically, then turn inward above the rule.
      // On the second leg the heading and the letter ride the same rule.
      const lift = ease(.019, .36, p);
      const land = ease(.63, .77, p);
      const rise = ruleShift(Math.max(.56, p)) - ruleShift(.56);
      const point = {
        x: mix(mix(start.x, learn.x, ease(.098, .31, p)), job.x, land),
        y: mix(mix(start.y, learn.y, lift) + rise, job.y + ruleShift(p), ease(.625, .77, p)),
        size: mix(mix(start.size, learn.size, ease(.031, .273, p)), job.size, ease(.635, .774, p)),
      };
      const serif = ease(.052, .137, p);
      const dock = ease(.77, .813, p);
      paint(start, point, 1 - serif);
      paint(learn, point, serif * (1 - dock));
      paint(job, point, dock);
      paint(explore, point, 0);
      // Only the I leaves for Internships. The rest of the sentence fades
      // above the rule without being dragged sideways by the departing I.
      follow(build, p > .56 ? { ...learn, y: learn.y + rise } : point, learn);
    } else {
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
      paint(start, point, 0);
      paint(learn, point, 0);
      paint(job, point, 1 - italic, -12 * italic);
      paint(explore, point, italic, 12 * (1 - italic));
      follow(travel, point, target);
    }
  }

  return { measure, draw, reset };
}
