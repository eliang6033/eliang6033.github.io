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
    return { lines, words, zoom, width, span };
  }

  const resize = new ResizeObserver(() => { metrics = undefined; });
  resize.observe(intro);
  resize.observe(page.querySelector(".sectionhead")!);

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
    const width = site.clientWidth;
    if (!metrics || metrics.width !== width || metrics.span !== span) metrics = measure(papers, width, span);
    const { lines, words, zoom } = metrics;
    const ease = (a: number, b: number) => smooth((p - a) / (b - a));
    const leave = ease(.01, .168);
    const lift = ease(.075, .325);
    const size = mix(1, zoom, lift);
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

    // Drop the tail onto its own baseline before the larger lines open up.
    // This lets "to understand it." pass below, never through, "machines".
    const positions = lines.map((line, i) => {
      const tail = i === 2;
      const y = mix(line.y + papers + (tail ? lines[1].h * ease(.04, .137) : 0),
        center + (i - 1) * gap - lines[0].h * zoom / 2, lift);
      const x = mix(line.x, (width - line.w * zoom) / 2, tail ? ease(.105, .314) : lift);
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
      const lane = width * (i === 0 ? .76 : .29);
      const x = mix(mix(left + from.w * size / 2, lane, open), to.x + to.w / 2, close) - w / 2;
      const y = mix(top, to.y + papers - lead, cross);
      source.style.transform = transform((x - left) / size, (y - top) / size, w / (size * from.w), h / (size * from.h));
      target.style.transform = transform(x - to.x, y - to.y - papers, w / to.w, h / to.h);
    }
  }

  return { paint, clear, dispose() { resize.disconnect(); clear(); } };
}
