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

// The two chapter cards borrow ink from the pages on either side. Read
// untransformed layout only on resize, never while scrubbing between frames.
export function academicReel(root: HTMLElement) {
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const home = find('[data-scene="home"] .reel-plane');
  const statement = find(".intro .statement");
  const publications = find(".chapter--publications");
  const echo = find(".signature-echo");
  const title = find(".chapter--publications .chapter-line");
  const experience = find(".chapter--experience");
  const marker = find(".chapter--experience .chapter-marker");
  const writing = find(".reel-plane.writing");
  const paperHeading = find(".writing .sectionhead");
  const research = find(".reel-plane.experience");
  const lastRule = find(".writing .pub:last-of-type");
  const nextRule = find(".experience .sectionhead");
  let h = 0, header = 0, width = 0, originX = 0, originY = 0, liftX = 0, liftY = 0, zoom = 1;
  let last = 0, next = 0;
  let dividerWidth = 0, halfGap = 0, lift = 0, underline = 0;
  let stacked = false, echoOnly = false;
  let words: Word[] = [];

  function reset() {
    root.removeAttribute("data-match-cut");
    root.removeAttribute("data-bridge");
    home.style.removeProperty("--part");
    home.style.removeProperty("--name-shift");
    for (const el of [echo, title, experience, publications, ...words.flatMap(w => [w.from, w.to])]) {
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
    words = Array.from(echo.querySelectorAll<HTMLElement>("[data-match]")).flatMap(from => {
      const to = title.querySelector<HTMLElement>(`[data-match="${from.dataset.match}"]`);
      return to ? [{ from, to, start: from.getBoundingClientRect(), end: to.getBoundingClientRect() }] : [];
    });
    const divider = lastRule.getBoundingClientRect();
    last = divider.bottom - writing.getBoundingClientRect().top + h - heights[1];
    // Read the resting line boxes once. Their position accounts for wrapping,
    // letter spacing, loaded fonts and the phone's stable viewport height.
    const stage = experience.getBoundingClientRect();
    const label = marker.getBoundingClientRect();
    dividerWidth = divider.width;
    halfGap = label.width / 2;
    const markerY = cy(label) - stage.top;
    lift = last - .5 - markerY;
    // Mirror the chapter marker below the title, including on two lines.
    underline = stage.height - markerY + .5;
    next = nextRule.getBoundingClientRect().bottom - research.getBoundingClientRect().top;
    // Match coordinates are relative to the echo, not the browser chrome.
    for (const word of words) word.start.y -= header;
  }

  // Leave a range of scroll positions on each finished sentence. These
  // holds work identically in reverse, with no timer or forced scroll.
  // Borrow from the two still frames, not from either moving word or
  // the Publications entrance. The full reel keeps its original length.
  const hold = () => stacked ? .06 : .10;
  const depart = .74;
  const handoff = (p: number) => (p - depart) / (1 - depart);

  function match(p: number) {
    const start = hold();
    // A tall phone hero scrolls normally before the chapter starts.
    home.style.setProperty("--hint-ink", String(1 - smooth(0, start * .8, p)));
    const active = p > start && p < 1;
    root.toggleAttribute("data-match-cut", active);
    if (!active) return;

    const lifted = start + .18;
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
    // A native desktop page-turn lands near halfway. Make that a reading
    // frame without intercepting the keyboard or pulling the scroll position.
    // The two-line phone composition needs the longer, staggered crossing.
    const exchange = (stacked ? .36 : .32) + start / 2;
    const titleReady = (stacked ? .55 : .485) + start / 2;
    const swap = (p - exchange) / (titleReady - exchange);
    echo.style.setProperty("--rest", String(1 - smooth(0, .235, swap)));
    // Reveal the new face across each word, not on top of the old one.
    // A user can pause mid-italic without seeing two sets of letters.
    const edge = inkEdge(1 - smooth(.4, .655, swap));
    echo.style.setProperty("--typeset", edge);
    title.style.setProperty("--typeset", edge);
    for (const { from, to, start, end } of words) {
      // On two lines, world clears the crossing before machines follows.
      // Both move straight to their columns without swinging out and back.
      const world = to.dataset.match === "world";
      const travel = stacked
        ? (world ? smooth(.11, .475, swap) : smooth(.54, .99, swap))
        : (world ? smooth(.09, .91, swap) : smooth(.31, .87, swap));
      const rise = stacked ? smooth(.35, .77, swap) : smooth(world ? .23 : .42, .9, swap);
      const size = stacked ? smooth(world ? .54 : .625, .98, swap) : smooth(world ? .34 : .45, .92, swap);
      const dx = cx(end) - liftX - cx(start) * zoom;
      const dy = cy(end) - header - liftY - cy(start) * zoom;
      const sx = end.width / (start.width * zoom);
      const sy = end.height / (start.height * zoom);
      from.style.transform = `translate3d(${dx * travel / zoom}px,${dy * rise / zoom}px,0) scale(${mix(1,sx,size)},${mix(1,sy,size)})`;
      to.style.transform = `translate3d(${dx * (travel - 1)}px,${dy * (rise - 1)}px,0) scale(${mix(1/sx,1,size)},${mix(1/sy,1,size)})`;
    }
    title.style.setProperty("--rest", String(smooth(.73, 1, swap)));
    const exit = handoff(p);
    const release = smooth(.12, .445, exit);
    title.style.setProperty("--rise", `${-smooth(0, .6, exit) * Math.min(h * .14, 110)}px`);
    title.style.setProperty("--focus", `${release * 1.5}px`);
    title.style.opacity = String(1 - release);
  }

  // Expand beneath the intertitle, then carry the same rule to the real
  // section border. Both the rule and the heading use this scroll position.
  const rule = (p: number) => mix(underline, next, smooth(.61, 1, p));
  const titleGone = .66;
  const dividerLift = (p: number) => lift * smooth(.018, .245, p);
  function bridge(p: number) {
    root.toggleAttribute("data-bridge", p > 0 && p < 1);
    if (p <= 0 || p >= 1) return;
    // Start with the two inner edges touching. Pull the outer edges in
    // first, then open a gap the width of the actual Chapter II label.
    const gather = smooth(.01, .185, p);
    const split = smooth(.12, .205, p);
    const arrive = smooth(.185, .29, p);
    const leave = smooth(.56, titleGone, p);
    experience.style.setProperty("--join-y", last - dividerLift(p) + "px");
    // The label rides the opening seam instead of appearing on an empty frame.
    experience.style.setProperty("--label-offset", lift - dividerLift(p) + "px");
    experience.style.setProperty("--reach", mix(dividerWidth / 2, halfGap, gather) + "px");
    experience.style.setProperty("--gather", String(gather));
    experience.style.setProperty("--gap", halfGap * split + "px");
    experience.style.setProperty("--rule-tone", String(smooth(.04, .325, p)));
    experience.style.setProperty("--rule-alpha", String((1 - .64 * split) * (1 - leave)));
    experience.style.setProperty("--label", String(smooth(.142, .207, p) * (1 - leave)));
    experience.style.setProperty("--words", String(arrive * (1 - leave)));

    experience.style.setProperty("--line-y", rule(p) + "px");
    experience.style.setProperty("--line-width", String(smooth(.56, .77, p)));
    experience.style.setProperty("--line-alpha", String(smooth(.56, .62, p)));
    experience.style.setProperty("--weight", String(smooth(.56, .88, p)));
  }

  // Lift the actual heading, not a second copy of it. Keep the still-hidden
  // rows and links out of the hit area until their original reading cue.
  function reveal(plane: HTMLElement, preview: number, body: number, settle: number) {
    const opacity = mix(.6 * preview, 1, body);
    plane.style.setProperty("--body-ink", String(opacity ? body / opacity : 0));
    plane.style.setProperty("--heading-scale", String(mix(.75, 1, settle)));
    return opacity;
  }

  function position(name: string, plane: HTMLElement, enter: number, exit: number, offset: number) {
    let opacity: number, y: number;
    let content: number | undefined;
    if (name === "home" && exit > 0) {
      opacity = 1 - smooth(.04, .18, exit - hold());
      y = 0;
    } else if (name === "publications" && enter < 1) {
      // The section heading belongs to the list, not the title card.
      const arrival = handoff(enter);
      const settle = smooth(.25, 1, arrival);
      content = smooth(.37, .91, arrival);
      opacity = reveal(plane, smooth(.22, .49, arrival), content, settle);
      plane.style.setProperty("--rule-extent", String(mix(.22, 1, settle)));
      y = Math.min(h * .54, 420) * (1 - settle) - (1 - enter) * h;
    } else if (name === "publications" && exit > 0) {
      opacity = 1 - smooth(.045, .23, exit);
      y = -dividerLift(exit);
      plane.style.setProperty("--recede", `${-Math.min(115, h * .148) * smooth(0, .27, exit)}px`);
      plane.style.setProperty("--tail", String(1 - smooth(.018, .165, exit)));
    } else if (name === "experience" && enter < 1) {
      content = smooth(.735, .94, enter);
      opacity = reveal(plane, smooth(titleGone, .775, enter), content, smooth(.61, .8, enter));
      plane.style.setProperty("--unfold", String(1 - smooth(.735, .97, enter)));
      y = rule(enter) - next - h * (1 - enter);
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
