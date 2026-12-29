import { smooth } from "./opening/pixelGrid";

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const transform = (x: number, y: number, sx: number, sy = sx) =>
  `translate3d(${x}px,${y}px,0) scale(${sx},${sy})`;

// All ink belongs to the native sentence and the real heading. Nothing
// is cloned over a link, and neither the bio nor the paper list gets pinned.
export function phoneSignature(site: HTMLElement) {
  const find = (selector: string) => site.querySelector<HTMLElement>(selector)!;
  const intro = find(".intro");
  const page = find(".writing");
  const spacer = find(".chapter--publications");
  const rows = Array.from(intro.querySelectorAll<HTMLElement>(".statement > span"));
  const pairs = rows.flatMap((line, i) => {
    const source = line.querySelector<HTMLElement>("[data-match]");
    if (!source) return [];
    const target = page.querySelector<HTMLElement>(`[data-match="${source.dataset.match}"]`);
    return target ? [{ source, target, i }] : [];
  });
  let metrics: ReturnType<typeof measure> | undefined;
  let active = false;

  function clear() {
    if (!active) return;
    active = false;
    for (const node of [...rows, ...pairs.flatMap(p => [p.source, p.target])]) {
      node.style.removeProperty("transform");
    }
    intro.removeAttribute("data-lift");
    page.removeAttribute("data-set");
    for (const node of [intro, page]) {
      node.removeAttribute("data-unlit");
      node.style.removeProperty("--seam");
    }
    for (const prop of ["--hero-ink", "--phrase-ink"]) intro.style.removeProperty(prop);
    for (const prop of ["--title-ink", "--chapter-ink", "--page-ink", "--rule-in"]) page.style.removeProperty(prop);
  }

  // Store ink boxes relative to the top of Publications so that each
  // subsequent frame needs only the chapter position already read for nav.
  function measure(top: number, width: number, span: number) {
    clear();
    const box = (node: HTMLElement) => {
      const r = node.getBoundingClientRect();
      return { x: r.left, y: r.top - top, w: r.width, h: r.height };
    };
    const lines = rows.map(box);
    const words = pairs.map(p => ({ ...p, from: box(p.source), to: box(p.target) }));
    const zoom = Math.min(2.12, .855 * width / Math.max(...lines.map(line => line.w)));
    // A wider system font can already put the last phrase on its own line.
    const drop = Math.max(0, lines[1].y + lines[1].h - lines[2].y);
    return { lines, words, zoom, drop, width, span };
  }

  const resize = new ResizeObserver(() => { metrics = undefined; });
  resize.observe(intro);
  resize.observe(page.querySelector(".sectionhead")!);
  for (const line of rows) resize.observe(line);
  for (const { source, target } of pairs) {
    resize.observe(source);
    resize.observe(target);
  }

  function paint(papers: number, mast: number) {
    const span = spacer.offsetHeight;
    const focus = document.activeElement;
    if (!span || rows.length !== 3 || pairs.length !== 2 || papers < mast || papers > span * 4 ||
        (focus?.matches(":focus-visible") && (intro.contains(focus) || page.contains(focus)))) {
      clear();
      return;
    }
    // The CSS spacer is 34svh; use its stable size even while the mobile
    // browser chrome expands on the first few pixels of a reverse swipe.
    const screen = span / .34;
    const start = span + screen * .93;
    const end = mast + screen * .135;
    const p = (start - papers) / (start - end);
    if (p <= 0 || p >= 1) return clear();
    const width = Math.min(site.clientWidth, document.documentElement.clientWidth);
    if (!metrics || metrics.width !== width || metrics.span !== span) metrics = measure(papers, width, span);
    const { lines, words, zoom, drop } = metrics;
    const ease = (a: number, b: number) => smooth((p - a) / (b - a));
    const leave = ease(.01, .168);
    const align = ease(.037, .168);
    const lift = ease(.075, .325);
    const size = mix(1, zoom, ease(.168, .315));
    const gap = lines[0].h * zoom * .94;
    const center = mast + (screen - mast) * (.54 - .058 * p);
    active = true;
    intro.toggleAttribute("data-lift", true);
    page.toggleAttribute("data-set", true);
    intro.toggleAttribute("data-unlit", leave > .8);
    page.toggleAttribute("data-unlit", p < .815);
    intro.style.setProperty("--hero-ink", String(1 - leave));
    intro.style.setProperty("--phrase-ink", String(1 - ease(.43, .54)));
    page.style.setProperty("--title-ink", String(ease(.852, .948)));
    page.style.setProperty("--chapter-ink", String(ease(.77, .9)));
    page.style.setProperty("--rule-in", String(ease(.79, .98)));
    page.style.setProperty("--page-ink", String(ease(.76, .95)));

    // Clear "machines" first, then move all three centres together. Scaling
    // about the moving centre keeps the tail from swinging out to the right.
    const inset = width * .05;
    const positions = lines.map((line, i) => {
      const y = mix(line.y + papers + (i === 2 ? drop * ease(0, .06) : 0),
        center + (i - 1) * gap - lines[0].h * zoom / 2, lift);
      const mid = mix(line.x + line.w / 2, width / 2, align);
      const w = line.w * size;
      const x = Math.max(inset, Math.min(mid - w / 2, width - inset - w));
      rows[i].style.transform = transform(x - line.x, y - line.y - papers, size);
      return { x, y };
    });

    // Trade lines in two separate lanes and typeset each word through
    // a moving seam. Both faces share exactly the same box at the cut.
    const seam = (110 - 120 * ease(.608, .734)) + "%";
    intro.style.setProperty("--seam", seam);
    page.style.setProperty("--seam", seam);
    const open = ease(.485, .65);
    const close = ease(.711, .892);
    const cross = ease(.536, .833);
    // Aim at the landing position, not at a line still below the fold.
    // Match the speed of the scrolling page over the last 12% of the cut.
    const remaining = Math.max(0, .90 - p);
    const lead = (start - end) * (remaining > .12 ? remaining - .06 : remaining ** 2 / .24);
    for (const { source, target, from, to, i } of words) {
      const left = positions[i].x + (from.x - lines[i].x) * size;
      const top = positions[i].y + (from.y - lines[i].y) * size;
      const w = mix(from.w * size, to.w, cross);
      const h = mix(from.h * size, to.h, cross);
      // Balance the outer edges, not the centres of two unequal words.
      const lane = i === 0 ? width * .9 - w : width * .1;
      const x = mix(mix(left, lane, open), to.x, close);
      const y = mix(top, to.y + papers - lead, cross);
      source.style.transform = transform((x - left) / size, (y - top) / size, w / (size * from.w), h / (size * from.h));
      target.style.transform = transform(x - to.x, y - to.y - papers, w / to.w, h / to.h);
    }
  }

  return { paint, clear, dispose() { resize.disconnect(); clear(); } };
}
