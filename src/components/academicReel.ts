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
  const home = find('[data-scene="home"]');
  const statement = find(".intro .statement");
  const publications = find(".chapter--publications");
  const echo = find(".signature-echo");
  const title = find(".chapter--publications .chapter-line");
  const experience = find(".chapter--experience");
  const marker = find(".chapter--experience .chapter-marker");
  const writing = find('[data-scene="publications"]');
  const research = find('[data-scene="experience"]');
  const firstRule = find(".writing .sectionhead");
  const lastRule = find(".writing .pub:last-of-type");
  const nextRule = find(".experience .sectionhead");
  let h = 0, header = 0, width = 0, originX = 0, originY = 0, liftX = 0, liftY = 0, zoom = 1;
  let first = 0, last = 0, next = 0, shelf = 0;
  let dividerWidth = 0, halfGap = 0, lift = 0, underline = 0;
  let stacked = false, echoOnly = false;
  let words: Word[] = [];

  function reset() {
    root.removeAttribute("data-match-cut");
    root.removeAttribute("data-bridge");
    home.style.removeProperty("--part");
    for (const el of [echo, title, experience, publications, ...words.flatMap(w => [w.from, w.to])]) {
      el.removeAttribute("style");
    }
  }

  function measure(top: number) {
    reset();
    header = top;
    h = Math.max(1, publications.offsetHeight);
    for (const page of [home, writing, research]) {
      page.querySelector<HTMLElement>(".reel-plane")!.style.transform = "";
    }
    const source = statement.getBoundingClientRect();
    originX = source.left;
    originY = source.top - home.getBoundingClientRect().bottom + h;
    stacked = matchMedia("(max-width: 720px)").matches;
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
    first = firstRule.getBoundingClientRect().bottom - writing.getBoundingClientRect().top;
    const divider = lastRule.getBoundingClientRect();
    last = divider.bottom - writing.getBoundingClientRect().bottom + h;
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
    // Preview the Publications heading above the bottom margin.
    shelf = h - Math.min(96, h * .105);
    // Match coordinates are relative to the echo, not the browser chrome.
    for (const word of words) word.start.y -= header;
  }

  const titleReady = () => stacked ? .54 : .49;
  // Preserve the full reading beat. Both the title and the paper list then
  // follow one reversible movement, independent of the first paper's text.
  const handoff = (p: number) => {
    const depart = titleReady() + .2;
    return (p - depart) / (1 - depart);
  };

  function match(p: number) {
    const active = p > 0 && p < 1;
    root.toggleAttribute("data-match-cut", active);
    if (!active) return;

    const lift = echoOnly ? 1 : smooth(stacked ? 0 : .015, .2, p);
    const x = mix(originX, liftX, lift);
    const y = echoOnly ? liftY + h * .045 * (1 - smooth(.1, .27, p)) : mix(originY, liftY, lift);
    const scale = mix(1, zoom, lift);
    echo.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`;
    echo.style.opacity = String(echoOnly ? smooth(.12, .23, p) : 1);
    // Keep the bio below the moving lines until the rest of the hero fades.
    const part = stacked ? y - originY + h * .1 * lift : smooth(.015, .2, p) * .1 * h;
    home.style.setProperty("--part", (echoOnly ? 0 : part) + "px");
    // Budget a fifth of the scroll for the complete, stationary title.
    // Only the exchange runs on local progress; no scroll snapping or timer.
    const begin = stacked ? .34 : .265;
    const ready = titleReady();
    const swap = (p - begin) / (ready - begin);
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
    const release = smooth(0, .48, exit);
    title.style.setProperty("--rise", `${-smooth(0, .6, exit) * Math.min(h * .14, 110)}px`);
    title.style.setProperty("--focus", `${release * (stacked ? 2.5 : 4)}px`);
    title.style.opacity = String(1 - release);
  }

  // Expand beneath the intertitle, then carry the same rule to the real
  // section border. Both the rule and the heading use this scroll position.
  const rule = (p: number) => mix(underline, next, smooth(.61, 1, p));
  const titleGone = .66;
  const dividerLift = (p: number) => lift * smooth(.018, .315, p);
  function bridge(p: number) {
    root.toggleAttribute("data-bridge", p > 0 && p < 1);
    if (p <= 0 || p >= 1) return;
    // Start with the two inner edges touching. Pull the outer edges in
    // first, then open a gap the width of the actual Chapter II label.
    const gather = smooth(.01, .25, p);
    const split = smooth(.205, .34, p);
    const arrive = smooth(.265, .36, p);
    const leave = smooth(.56, titleGone, p);
    experience.style.setProperty("--join-y", last - dividerLift(p) + "px");
    experience.style.setProperty("--reach", mix(dividerWidth / 2, halfGap, gather) + "px");
    experience.style.setProperty("--gather", String(gather));
    experience.style.setProperty("--gap", halfGap * split + "px");
    experience.style.setProperty("--rule-tone", String(smooth(.04, .325, p)));
    experience.style.setProperty("--rule-alpha", String((1 - .64 * split) * (1 - leave)));
    experience.style.setProperty("--label", String(smooth(.295, .356, p) * (1 - leave)));
    experience.style.setProperty("--words", String(arrive * (1 - leave)));

    experience.style.setProperty("--line-y", rule(p) + "px");
    experience.style.setProperty("--line-width", String(smooth(.49, .77, p)));
    experience.style.setProperty("--line-alpha", String(smooth(.49, .59, p)));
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

  function position(name: string, plane: HTMLElement, enter: number, exit: number, offset: number, viewport: number) {
    let opacity: number, y: number;
    let scale = 1;
    let content: number | undefined;
    if (name === "home" && exit > 0) {
      opacity = 1 - smooth(.035, stacked ? .175 : .27, exit);
      y = exit * h * .72;
      scale = 1 - .065 * (1 - opacity);
    } else if (name === "publications" && enter < 1) {
      const ready = titleReady();
      const peek = smooth(ready + .01, ready + .145, enter);
      const arrival = handoff(enter);
      const settle = smooth(0, 1, arrival);
      content = smooth(.21, .88, arrival);
      opacity = reveal(plane, peek, content, settle);
      plane.style.setProperty("--rule-extent", String(mix(.22, 1, smooth(0, .76, arrival))));
      const dy = (shelf - first + (1 - peek) * .055 * h) * (1 - settle);
      y = dy - (1 - enter) * h;
    } else if (name === "publications" && exit > 0) {
      opacity = 1 - smooth(.045, .247, exit);
      y = h * exit - dividerLift(exit);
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
      plane.style.setProperty("--release", String(1 - smooth(.023, .132, exit)));
      y = exit * viewport;
    } else return false;

    plane.style.transform = opacity ? `translate3d(0,${y + offset}px,0) scale(${scale})` : "";
    plane.style.opacity = String(opacity);
    plane.style.filter = name === "home" && opacity > 0 && opacity < 1 && !root.hasAttribute("data-mobile-reel")
      ? `blur(${(1 - opacity) * 6}px)` : "";
    plane.toggleAttribute("data-passing", (content ?? opacity) < .65);
    return true;
  }

  return { measure, match, bridge, reset, position, get height() { return h; } };
}
