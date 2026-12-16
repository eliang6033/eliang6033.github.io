type Word = { from: HTMLElement; to: HTMLElement; start: DOMRect; end: DOMRect };

function smooth(start: number, end: number, value: number) {
  const k = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return k * k * (3 - 2 * k);
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const cx = (r: DOMRect) => r.x + r.width / 2;
const cy = (r: DOMRect) => r.y + r.height / 2;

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
  const bridgeTitle = find(".chapter--experience .chapter-line");
  const writing = find('[data-scene="publications"]');
  const paperWord = writing.querySelector<HTMLElement>(".paper-word");
  const research = find('[data-scene="experience"]');
  const firstRule = find(".writing .sectionhead");
  const lastRule = find(".writing .pub:last-of-type");
  const nextRule = find(".experience .sectionhead");
  let h = 0, header = 0, width = 0, originX = 0, originY = 0, liftX = 0, liftY = 0, zoom = 1;
  let first = 0, last = 0, next = 0, middle = 0;
  let stacked = false, echoOnly = false;
  let words: Word[] = [];
  let landing: { from: HTMLElement; start: DOMRect; end: DOMRect; typeScale: number } | undefined;

  function reset() {
    root.removeAttribute("data-match-cut");
    root.removeAttribute("data-bridge");
    home.style.removeProperty("--part");
    writing.style.removeProperty("--typeset");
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
    const world = words.find(word => word.to.dataset.match === "world");
    landing = undefined;
    if (world && paperWord) {
      // The paper can rewrap when a font loads or the column width changes.
      // Capture its final typeset position independently of document scroll.
      const end = paperWord.getBoundingClientRect();
      end.y += header - writing.getBoundingClientRect().top;
      const typeScale = parseFloat(getComputedStyle(paperWord).fontSize) / parseFloat(getComputedStyle(world.to).fontSize);
      landing = { from: world.to, start: world.end, end, typeScale };
    }
    first = firstRule.getBoundingClientRect().bottom - writing.getBoundingClientRect().top;
    last = lastRule.getBoundingClientRect().bottom - writing.getBoundingClientRect().bottom + h;
    next = nextRule.getBoundingClientRect().bottom - research.getBoundingClientRect().top;
    middle = h * .55 + bridgeTitle.offsetHeight / 2;
    // Match coordinates are relative to the echo, not the browser chrome.
    for (const word of words) word.start.y -= header;
  }

  // Once the flying word reaches the paper, both move the last few pixels
  // together. Use the same translation for the real line and the title.
  const paperLift = (p: number) => Math.min(42, .055 * h) * (1 - smooth(.78, 1, p));

  function match(p: number) {
    const active = p > 0 && p < (landing ? .97 : .86);
    root.toggleAttribute("data-match-cut", active);
    if (!active) return;

    const lift = echoOnly ? 1 : stacked ? smooth(0, .2, p) : smooth(.025, .236, p);
    const x = mix(originX, liftX, lift);
    const y = echoOnly ? liftY + h * .045 * (1 - smooth(.1, .27, p)) : mix(originY, liftY, lift);
    const scale = mix(1, zoom, lift);
    echo.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`;
    echo.style.opacity = String(echoOnly ? smooth(.12, .23, p) : 1);
    // Keep the bio below the moving lines until the rest of the hero fades.
    const part = stacked ? y - originY + h * .1 * lift : smooth(.015, .2, p) * .1 * h;
    home.style.setProperty("--part", (echoOnly ? 0 : part) + "px");
    // Hold the enlarged quote for another 7.5% of the phone shot (~280 ms).
    // Ease both copies back toward the original timing before the title lifts.
    const beat = stacked ? p - .055 : p;
    const swap = root.hasAttribute("data-mobile-reel")
      ? beat - .075 * (1 - smooth(.30, .66, beat))
      : beat;
    echo.style.setProperty("--rest", String(1 - smooth(.227, .298, swap)));
    const travel = smooth(.272, .443, swap);
    const rise = smooth(stacked ? .278 : .334, .447, swap);
    const handoff = smooth(.34, .38, swap);
    const fade = landing ? smooth(stacked ? .65 : .575, stacked ? .747 : .689, p) : 0;
    for (const { from, to, start, end } of words) {
      // The two lines exchange reading order on narrow screens. Make room
      // horizontally before crossing their baselines, then settle into type.
      const arc = stacked ? Math.sin(Math.PI * travel) * width * .17 : 0;
      const dx = cx(end) - liftX - cx(start) * zoom;
      const dy = cy(end) - header - liftY - cy(start) * zoom;
      const bend = cy(end) < header + h / 2 ? -arc : arc;
      const size = smooth(stacked ? .36 : .325, .463, swap);
      const sx = end.width / (start.width * zoom);
      const sy = end.height / (start.height * zoom);
      from.style.transform = `translate3d(${(dx * travel + bend) / zoom}px,${dy * rise / zoom}px,0) scale(${mix(1,sx,size)},${mix(1,sy,size)})`;
      to.style.transform = `translate3d(${dx * (travel - 1) + bend}px,${dy * (rise - 1)}px,0) scale(${mix(1/sx,1,size)},${mix(1/sy,1,size)})`;
      from.style.opacity = String(1 - handoff);
      to.style.opacity = String(handoff * (1 - fade));
    }
    if (landing) {
      const { from, start, end, typeScale } = landing;
      title.style.setProperty("--rest", String(smooth(.433, .506, swap) * (1 - fade)));
      const flight = smooth(stacked ? .697 : .63, stacked ? .86 : .827, p);
      if (flight) {
        const dx = cx(end) - cx(start);
        const dy = cy(end) + paperLift(p) - cy(start);
        const bow = Math.min(35, Math.abs(dx) * .12) * 4 * flight * (1 - flight);
        const sx = mix(1, end.width / start.width, flight);
        const sy = mix(1, typeScale, flight);
        from.style.transform = `translate3d(${dx * flight}px,${dy * flight - bow}px,0) scale(${sx},${sy})`;
      }
      // Move a feathered join across the two typefaces once they register.
      // A simple dissolve would leave double letters if we paused halfway.
      const join = (122 * smooth(.907, .965, p) - 11) + "%";
      from.style.opacity = String(handoff);
      from.style.setProperty("--typeset", join);
      writing.style.setProperty("--typeset", join);
      return;
    }
    const release = smooth(stacked ? .66 : .565, .81, p);
    title.style.setProperty("--rest", String(smooth(.433, .506, swap)));
    title.style.setProperty("--rise", `${-release * .29 * h}px`);
    title.style.setProperty("--size", String(1 - release * .24));
    title.style.opacity = String(1 - (stacked ? smooth(.68, .815, p) : smooth(.61, .766, p)));
  }

  // The bottom hairline of the last paper stays in focus under the intertitle
  // and becomes the heading rule of Research & Internships.
  function rule(p: number) {
    return mix(last, middle, smooth(.02, .425, p)) + (next - middle) * smooth(.56, 1, p);
  }
  const ruleShift = (p: number) => rule(p) - next;
  function bridge(p: number) {
    root.toggleAttribute("data-bridge", p > 0 && p < 1);
    if (p <= 0 || p >= 1) return;
    const arrive = smooth(.247, .405, p);
    const leave = smooth(.56, .707, p);
    // The quiet beat at the center is a short, inked rule. Its ends
    // unfold to the width of the real section, independently of row count.
    const tuck = smooth(.037, .413, p) * (1 - smooth(.559, .913, p));
    const full = Math.min(1176, width * .9);
    const short = Math.min(112, Math.max(52, width * .091));
    experience.style.setProperty("--line-y", rule(p) + "px");
    experience.style.setProperty("--line-width", String(mix(1, short / full, tuck)));
    experience.style.setProperty("--weight", String(smooth(.09, .376, p)));
    experience.style.setProperty("--gather", String(tuck));
    experience.style.setProperty("--words", String(arrive * (1 - leave)));
    experience.style.setProperty("--size", String(.945 + .055 * arrive));
    experience.style.setProperty("--drift", `${(1 - arrive) * .055 * h - leave * .075 * h}px`);
  }

  function position(name: string, plane: HTMLElement, enter: number, exit: number, offset: number, viewport: number) {
    let opacity: number, y: number;
    let scale = 1;
    if (name === "home" && exit > 0) {
      opacity = 1 - smooth(.035, stacked ? .175 : .27, exit);
      y = exit * h * .72;
      scale = 1 - .065 * (1 - opacity);
    } else if (name === "publications" && enter < 1) {
      opacity = landing ? smooth(stacked ? .85 : .815, .973, enter)
        : stacked ? smooth(.68, .85, enter) : smooth(.612, .803, enter);
      const dy = landing ? paperLift(enter) : (h * .7 - first) * (1 - smooth(stacked ? .65 : .57, 1, enter));
      y = dy - (1 - enter) * h;
    } else if (name === "publications" && exit > 0) {
      opacity = 1 - smooth(.045, .247, exit);
      y = h * exit + rule(exit) - last;
      plane.style.setProperty("--recede", `${-Math.min(115, h * .148) * smooth(0, .27, exit)}px`);
      plane.style.setProperty("--tail", String(1 - smooth(.018, .165, exit)));
    } else if (name === "experience" && enter < 1) {
      opacity = smooth(.675, .929, enter);
      plane.style.setProperty("--heading", String(smooth(.718, .843, enter)));
      plane.style.setProperty("--unfold", String(1 - smooth(.69, .97, enter)));
      y = ruleShift(enter) - h * (1 - enter);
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
    plane.toggleAttribute("data-passing", opacity < .65);
    return true;
  }

  return { measure, match, bridge, ruleShift, reset, position, get height() { return h; } };
}
