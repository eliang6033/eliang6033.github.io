import { smooth } from "./opening/pixelGrid";

// The phone has only one photograph. The shot is a matte over the real
// print, not a second image whose crop has to be matched on the way out.
export function phoneCoast(site: HTMLElement) {
  const header = site.querySelector("header")!;
  const track = site.querySelector<HTMLElement>(".phone-coast")!;
  const stage = track.querySelector<HTMLElement>(".phone-coast-stage")!;
  const word = stage.querySelector<HTMLElement>(".coast-word")!;
  const line = word.closest<HTMLElement>(".chapter-line")!;
  const baseline = word.querySelector("span")!;
  const aperture = stage.querySelector<SVGTextElement>(".coast-window text")!;
  let last = -1, lastWidth = 0, lastHeight = 0;
  let dark: boolean | undefined;
  let registration: { left: number; base: number; width: number; cap: number } | undefined;

  function measure() {
    const rect = word.getBoundingClientRect();
    const plate = stage.getBoundingClientRect();
    // Exclude the arrival translation even if a fling skipped the title.
    const base = baseline.getBoundingClientRect().top - line.getBoundingClientRect().top + line.offsetTop;
    const font = getComputedStyle(word);
    aperture.style.fontSize = font.fontSize;
    aperture.style.letterSpacing = font.letterSpacing;
    return { left: rect.left - plate.left, base, width: rect.width, cap: parseFloat(font.fontSize) * .7 };
  }

  function paint(mast: number, screen: number) {
    const bounds = track.getBoundingClientRect();
    if ((bounds.top > screen && last === 0) || (bounds.bottom < 0 && last === 1)) return;
    const h = stage.offsetHeight, run = bounds.height - h;
    // On short or rotated screens both blocks stay in document order.
    if (run < 2) {
      header.style.removeProperty("--coast-dusk");
      dark = undefined;
      last = -1;
      registration = undefined;
      return;
    }
    const p = Math.max(0, Math.min(1, (mast - bounds.top) / run));
    const w = bounds.width;
    if (p === last && w === lastWidth && h === lastHeight) return;
    if (w !== lastWidth || h !== lastHeight) registration = undefined;
    last = p;
    lastWidth = w;
    lastHeight = h;
    const between = (a: number, b: number) => smooth((p - a) / (b - a));
    const dusk = between(.245, .475);
    dark = dusk > .55;
    // Let the mast follow the same exposure in both directions. Outside
    // this dissolve, section navigation owns the light/dark treatment.
    if (dusk > 0 && dusk < 1) header.style.setProperty("--coast-dusk", dusk.toFixed(4));
    else header.style.removeProperty("--coast-dusk");
    track.style.setProperty("--dusk", dusk.toFixed(4));
    const mask = p > .055 && p < .94;
    if (mask) {
      // Measure the actual word, including its baseline. All of the other
      // type can drift apart without ever moving this registration mark.
      const { left, base, width, cap } = registration ??= measure();
      const center = between(.105, .49);
      const fill = between(.18, .56);
      const push = between(.625, .96);
      const wide = w * .87 / Math.max(1, width);
      const scale = 1 + (wide - 1) * fill + wide * 1.72 * push;
      const x = left * (1 - center) + (w - width) / 2 * center - width / 2 * (scale - 1);
      const y = base * (1 - center) + (h * .475 + cap * .4) * center
        + cap * .4 * (scale - 1);
      aperture.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
      aperture.setAttribute("stroke-width", String(cap * (.04 * fill + .15 * push)));
    } else registration = undefined;
    stage.toggleAttribute("data-aperture", mask);
    stage.toggleAttribute("data-at-shore", p >= .94);
    const ink = (key: string, value: number) => stage.style.setProperty(key, value.toFixed(4));
    ink("--parting", between(.07, .265));
    ink("--dye", 1 - between(.095, .38));
    ink("--paper-veil", 1 - between(.72, .935));
    ink("--land", between(.845, 1));
    ink("--dolly", between(.35, .98));
  }

  return {
    paint,
    get dark() { return dark; },
    dispose() {
      header.style.removeProperty("--coast-dusk");
      track.style.removeProperty("--dusk");
      stage.removeAttribute("data-aperture");
      stage.removeAttribute("data-at-shore");
      for (const key of ["--parting", "--dye", "--paper-veil", "--land", "--dolly"]) {
        stage.style.removeProperty(key);
      }
      aperture.removeAttribute("transform");
      aperture.removeAttribute("stroke-width");
      aperture.style.removeProperty("font-size");
      aperture.style.removeProperty("letter-spacing");
    },
  };
}
