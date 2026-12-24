type Word = { from: HTMLElement; to: HTMLElement; start: DOMRect; end: DOMRect };

function smooth(start: number, end: number, value: number) {
  const k = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return k * k * (3 - 2 * k);
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const cx = (r: DOMRect) => r.x + r.width / 2;
const cy = (r: DOMRect) => r.y + r.height / 2;
// Travel past both ends of the 10% feather so only one face prints at rest.
const inkEdge = (amount: number) => (122 * amount - 11) + "%";

// Measure both ends of the match cut at rest. On the way in, the paper
// page is already at its reading position; only its two words travel.
export function academicReel(root: HTMLElement) {
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const home = find('[data-scene="home"] .reel-plane');
  const statement = find(".intro .statement");
  const publications = find(".chapter--publications");
  const echo = find(".signature-echo");
  const title = find(".writing .academic-title");
  const writing = find(".reel-plane.writing");
  const paperHeading = find(".writing .sectionhead");
  const research = find(".reel-plane.experience");
  const lastRule = find(".writing .pub:last-of-type");
  const nextRule = find(".experience .sectionhead");
  let h = 0, header = 0, width = 0, originX = 0, originY = 0, liftX = 0, liftY = 0, zoom = 1;
  let last = 0, next = 0;
  let stacked = false, echoOnly = false;
  let words: Word[] = [];

  function reset() {
    root.removeAttribute("data-match-cut");
    root.removeAttribute("data-bridge");
    home.style.removeProperty("--part");
    home.style.removeProperty("--name-shift");
    for (const el of [echo, title, ...words.flatMap(w => [w.from, w.to])]) {
      el.removeAttribute("style");
    }
  }

  function measure(top: number) {
    reset();
    header = top;
    h = Math.max(1, publications.offsetHeight);
    stacked = matchMedia("(max-width: 720px)").matches;
    const pages = [home, writing, research];
    for (const page of pages) page.style.transform = "";
    // A tall page (including expanded authors) must scroll normally up to
    // its last line. Pin only when the bottom meets the viewport.
    const heights = pages.map(page => page.getBoundingClientRect().height);
    // A full screen of text is one stop even if the decorative space
    // below it extends past the fold. Keep the original scroll range as
    // soon as a line no longer fits, including after opening the bylines.
    for (const i of [1, 2]) {
      const page = pages[i];
      const viewport = i === 1 ? h : innerHeight - top;
      if (heights[i] <= viewport) continue;
      const tail = page.querySelector<HTMLElement>(".current, .roles li:last-child");
      if (!tail) continue;
      const bottom = tail.getBoundingClientRect().bottom - page.getBoundingClientRect().top
        - parseFloat(getComputedStyle(tail).paddingBottom);
      if (bottom <= viewport) heights[i] = viewport;
    }
    // When opening the bylines would pin half a heading behind the mast,
    // spend a little of the existing reading margin scrolling it fully past.
    if (writing.querySelector("details[open]")) {
      const pinnedTop = h - heights[1] + paperHeading.offsetTop;
      if (pinnedTop < 0) heights[1] += Math.max(0, pinnedTop + paperHeading.offsetHeight + 1);
    }
    // On a nearly full desktop the last few pixels can be just padding.
    // Don't nudge the name up and back on every change of direction.
    if (!stacked && heights[0] - h < 24) heights[0] = h;
    pages.forEach((page, i) => page.style.setProperty("--page-height", heights[i] + "px"));
    const source = statement.getBoundingClientRect();
    originX = source.left;
    originY = source.top - home.getBoundingClientRect().top + h - heights[0];
    // The phone layout keeps the signature below the portrait. Always lift
    // it from that exact position, even if a short viewport clips a line.
    echoOnly = !stacked && originY < 0;
    echo.style.width = source.width + "px";
    echo.style.fontSize = getComputedStyle(statement).fontSize;
    const range = document.createRange();
    range.selectNodeContents(echo);
    const ink = range.getBoundingClientRect();
    width = root.clientWidth;
    zoom = Math.min(width * (stacked ? .91 : .61) / ink.width, h * .21 / source.height, 2.4);
    liftX = (width - ink.width * zoom) / 2;
    liftY = (h - source.height * zoom) / 2;
    const paperTop = writing.getBoundingClientRect().top;
    words = Array.from(echo.querySelectorAll<HTMLElement>("[data-match]")).flatMap(from => {
      const to = title.querySelector<HTMLElement>(`[data-match="${from.dataset.match}"]`);
      if (!to) return [];
      const start = from.getBoundingClientRect();
      const end = to.getBoundingClientRect();
      start.y -= header;
      end.y -= paperTop;
      return [{ from, to, start, end }];
    });
    last = lastRule.getBoundingClientRect().bottom - paperTop + h - heights[1];
    next = nextRule.getBoundingClientRect().bottom - research.getBoundingClientRect().top;
  }

  const leadIn = .025;
  function match(p: number) {
    const start = leadIn;
    // A tall phone hero scrolls normally before the chapter starts.
    home.style.setProperty("--hint-ink", String(1 - smooth(0, start * .8, p)));
    const active = p > start && p < 1;
    root.toggleAttribute("data-match-cut", active);
    if (!active) {
      // An anchor can finish the shot before its last animation frame.
      for (const { to } of words) to.style.removeProperty("transform");
      return;
    }

    const lifted = .24;
    const lift = echoOnly ? 1 : smooth(start, lifted, p);
    const x = mix(originX, liftX, lift);
    // Keep the gap below Liang even when scrubbing backwards through the fade.
    const rise = !stacked && liftY < originY ? lift ** 3 : lift;
    const y = echoOnly ? liftY + h * .045 * (1 - smooth(start, lifted, p)) : mix(originY, liftY, rise);
    const nameShift = stacked || echoOnly ? 0 : Math.min(0, y - originY);
    home.style.setProperty("--name-shift", nameShift + "px");
    const scale = mix(1, zoom, lift);
    echo.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`;
    echo.style.opacity = String(echoOnly ? smooth(start + .05, lifted, p) : 1);
    // Keep the bio below the moving lines until the rest of the hero fades.
    const part = (stacked ? y - originY : 0) + h * .1 * lift;
    home.style.setProperty("--part", (echoOnly ? 0 : part) + "px");
    // Give the two words most of the shot. Their sentence stays on the
    // page, so there is no timed title hold or second handoff.
    const swap = (p - .3) / .55;
    echo.style.setProperty("--rest", String(1 - smooth(0, .235, swap)));
    // Reveal the new face across each word, not on top of the old one.
    // A user can pause mid-italic without seeing two sets of letters.
    const edge = inkEdge(1 - smooth(.4, .655, swap));
    echo.style.setProperty("--typeset", edge);
    title.style.setProperty("--typeset", edge);
    for (const { from, to, start, end } of words) {
      // Separate the two paths as the lines trade places on a phone.
      const world = to.dataset.match === "world";
      const travel = smooth(.055, .905, swap);
      const rise = stacked
        ? smooth(world ? .34 : .28, world ? .975 : .89, swap)
        : smooth(world ? .19 : .29, .945, swap);
      const size = smooth(.28, .92, swap);
      const bend = stacked ? (world ? .218 : -.14) * width * 4 * travel * (1 - travel) : 0;
      const dx = cx(end) - liftX - cx(start) * zoom;
      const dy = cy(end) - liftY - cy(start) * zoom;
      const sx = end.width / (start.width * zoom);
      const sy = end.height / (start.height * zoom);
      from.style.transform = `translate3d(${(dx * travel + bend) / zoom}px,${dy * rise / zoom}px,0) scale(${mix(1,sx,size)},${mix(1,sy,size)})`;
      to.style.transform = `translate3d(${dx * (travel - 1) + bend}px,${dy * (rise - 1)}px,0) scale(${mix(1/sx,1,size)},${mix(1/sy,1,size)})`;
    }
    title.style.setProperty("--rest", String(smooth(.805, 1.04, swap)));
    writing.style.setProperty("--label-ink", String(smooth(.71, .88, p)));
    writing.style.setProperty("--rule-extent", String(smooth(.73, .97, p)));
  }

  function bridge(p: number) {
    root.toggleAttribute("data-bridge", p > 0 && p < 1);
    if (p <= 0 || p >= 1) return;
    const join = smooth(.05, .78, p);
    research.style.setProperty("--rule-travel", (last - next) * (1 - join) + "px");
    research.style.setProperty("--rule-extent", String(1 - .72 * Math.sin(join * Math.PI)));
    research.style.setProperty("--rule-color",
      `color-mix(in srgb, var(--ink) ${100 * join}%, var(--rule))`);
    research.style.setProperty("--label-ink", String(smooth(.29, .59, p)));
    research.style.setProperty("--title-ink", String(smooth(.34, .7, p)));
    research.style.setProperty("--title-lift", 22 * (1 - smooth(.32, .73, p)) + "px");
    writing.style.setProperty("--tail", String(1 - smooth(0, .18, p)));
  }

  function position(name: string, plane: HTMLElement, enter: number, exit: number, offset: number) {
    let opacity: number, y: number;
    let content: number | undefined;
    if (name === "home" && exit > 0) {
      opacity = 1 - smooth(.05, .24, exit);
      y = 0;
    } else if (name === "publications" && exit > 0) {
      opacity = 1 - smooth(.02, .34, exit);
      y = -Math.min(85, h * .11) * smooth(0, .4, exit);
    } else if ((name === "publications" || name === "experience") && enter < 1) {
      const papers = name === "publications";
      opacity = enter > (papers ? leadIn : 0) ? 1 : 0;
      content = smooth(papers ? .78 : .62, .99, enter);
      plane.style.setProperty("--body-ink", String(content));
      plane.style.setProperty("--body-lift", 18 * (1 - content) + "px");
      y = -(1 - enter) * h;
    } else if (name === "experience" && root.dataset.handoff === "explore") {
      // Keep the heading still while its initial separates from the line.
      opacity = 1 - smooth(.042, .239, exit);
      const release = 1 - smooth(.023, .132, exit);
      plane.style.setProperty("--release", String(release));
      plane.style.setProperty("--cv-events", release < .18 ? "none" : "auto");
      y = 0;
    } else return false;

    const shift = y + offset;
    plane.style.transform = opacity && shift ? `translate3d(0,${shift}px,0)` : "";
    plane.style.opacity = String(opacity);
    plane.style.filter = "";
    // Only disable links once their ink has nearly gone. A heading alone
    // is not enough to activate an incoming list or its links.
    plane.toggleAttribute("data-passing", (content ?? opacity) < .18);
    return true;
  }

  return { measure, match, bridge, reset, position, get height() { return h; } };
}
