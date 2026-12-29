import { useLayoutEffect, type RefObject } from "react";
import { siteContent } from "../config/siteContent";
import { academicReel } from "./academicReel";
import { initialReel } from "./initialReel";
import { coastReel } from "./coastReel";
import { globeEnding } from "./globeEnding";
import { stepPlayback } from "./stepPlayback";
import { phoneReel } from "./phoneReel";
import { phoneCuts } from "./phoneCuts";
import "../styles/chapters.css";

const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

// The academic titles belong to their reading surfaces. Only the signature
// and the later film chapters need a fixed stage between pages.
export function useChapterReel(site: RefObject<HTMLElement>, phone: boolean) {
  useLayoutEffect(() => {
    const root = site.current!;
    const nav = root.querySelector("header")!;
    const links = nav.querySelectorAll<HTMLAnchorElement>(".identity, nav a");
    let currentLink: HTMLAnchorElement | undefined;
    const markSection = (index: number) => {
      if (currentLink === links[index]) return;
      currentLink?.removeAttribute("aria-current");
      currentLink = links[index];
      currentLink?.setAttribute("aria-current", "location");
    };
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const frames = Array.from(root.querySelectorAll<HTMLElement>(".reel-step"), step => ({
      step, plane: step.querySelector<HTMLElement>(".reel-plane")!,
      title: step.previousElementSibling?.matches(".chapter") ? step.previousElementSibling as HTMLElement : null,
      name: step.dataset.scene!, last: NaN, extra: 0,
    }));
    // Only the signature and the journey through "world" have a timed pass.
    // Keep one paint loop for rate-limited reading, timed shots and links.
    if (phone) {
      const sections = frames.map(frame => frame.step);
      const reel = phoneReel(root);
      let tick = 0;
      const queue = () => { if (!tick) tick = requestAnimationFrame(read); };
      const cuts = phoneCuts(root, reduced, queue);
      const read = (now: number) => {
        tick = 0;
        const mast = nav.offsetHeight;
        if (cuts.advance(now, mast)) tick = requestAnimationFrame(read);
        nav.toggleAttribute("data-at-top", scrollY < 24);
        const line = mast + (innerHeight - mast) * .3;
        const tops = sections.map(section => section.getBoundingClientRect().top);
        const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
        if (reduced.matches) reel.clearType();
        const night = reduced.matches ? tops[3] <= mast / 2 : reel.paint(tops, mast, innerHeight);
        markSection(end ? sections.length - 1 : tops.reduce((last, y, i) => y <= line ? i : last, 0));
        nav.toggleAttribute("data-over-film", night && tops[5] > mast / 2);
      };
      const observer = new ResizeObserver(queue);
      observer.observe(root);
      window.addEventListener("scroll", queue, { passive: true });
      window.addEventListener("resize", queue);
      root.addEventListener("focusin", queue);
      root.addEventListener("focusout", queue);
      reduced.addEventListener("change", queue);
      // Let App place deep links before sampling the first scroll position.
      queue();
      return () => {
        root.removeEventListener("focusin", queue);
        root.removeEventListener("focusout", queue);
        reduced.removeEventListener("change", queue);
        cuts.dispose();
        reel.dispose();
        observer.disconnect();
        cancelAnimationFrame(tick);
        window.removeEventListener("scroll", queue);
        window.removeEventListener("resize", queue);
      };
    }
    const academic = academicReel(root);
    const initial = initialReel(root, smooth);
    const coast = coastReel(frames[3].title!, frames[3].plane, smooth);
    const ending = globeEnding(frames[3].plane, frames[4].plane, frames[5].plane, smooth);
    const heightFor = (name: string, h: number) =>
      name === "publications" || name === "experience" ? academic.height : h;
    let travelHold = 0;
    let raf = 0;
    let measure = true;
    const draw = () => {
      raf = 0;
      const top = nav.offsetHeight;
      if (reduced.matches) {
        markSection(frames.reduce((active, { step }, i) =>
          step.getBoundingClientRect().top <= top + innerHeight * .35 ? i : active, 0));
        const { top: start } = frames[3].step.getBoundingClientRect();
        const { bottom } = frames[4].step.getBoundingClientRect();
        nav.toggleAttribute("data-over-film", start <= top * 1.5 && bottom > top / 2);
        return;
      }
      const h = Math.max(1, innerHeight - top);
      if (measure) {
        frames.forEach((frame, i) => {
          const previous = frames[i - 1];
          // The reading margin sits outside the animation. Only the spacer
          // itself (or the closing gaps between scenes) advances the title.
          frame.extra = previous && previous.name !== "travel" && previous.name !== "sports"
            ? parseFloat(getComputedStyle(previous.step, "::after").height) || 0
            : parseFloat(getComputedStyle(frame.step).marginTop) || 0;
        });
        travelHold = parseFloat(getComputedStyle(frames[3].step).marginTop) || 0;
        initial.reset();
        academic.measure(top);
        coast.measure();
        initial.measure(top);
        measure = false;
      }
      const progress = frames.map(({ step, name, extra }) => {
        const span = heightFor(name, h) + extra;
        const remaining = step.getBoundingClientRect().top - top;
        // Match the playback boundary tolerance. A subpixel discrepancy in
        // either margin must never leave the gallery in its inert flight pose.
        const closing = name === "sports" || name === "contact";
        if (remaining <= (closing ? 1 : .5)) return 1;
        // Focusing the projector at #sports can scroll just over 1px past
        // the stop. Keep its controls live until the epilogue really starts.
        if (closing && remaining >= span - (name === "contact" ? 2 : 1)) return 0;
        let p = 1 - remaining / span;
        // The I has landed at .4. Spend the extra margin on the finished
        // Chapter III, without retiming the coast opening or the globe.
        if (name === "travel" && p < .4) p = Math.min(.4, p + travelHold / span);
        return Math.max(0, p);
      });
      markSection(progress.reduce((active, p, i) => p >= (i === 3 ? .4 : .55) ? i : active, 0));
      const shot = ending.draw(progress[4], progress[5], top, h + frames[4].extra, h + frames[5].extra);
      initial.draw(progress[3], h);
      frames.forEach(({ name, title, plane, last, extra }, i) => {
        if (shot && (name === shot || name === "sports")) {
          frames[i].last = NaN;
          return;
        }
        const enter = progress[i], exit = progress[i + 1] ?? 0;
        const pos = enter + exit;
        if (last === pos) return;
        frames[i].last = pos;
        if (name === "publications") academic.match(enter);
        if (name === "experience") academic.bridge(enter);
        const offset = (enter - 1) * extra;
        if (academic.position(name, plane, enter, exit, offset)) return;
        const travel = name === "travel";
        const closing = name === "contact";
        const arrive = travel ? smooth(.435, .49, enter)
          : closing ? smooth(.29, .505, enter) : smooth(.545, .84, enter);
        const leave = travel ? smooth(0, .55, exit)
          : name === "experience" ? smooth(.095, .33, exit) : smooth(.16, .466, exit);
        const alpha = arrive * (1 - leave);
        const depth = 1 - alpha;
        // Let the globe move with the document, even for the first pixel of
        // trackpad input. Only the other chapters need scroll compensation.
        const shift = travel ? 0 : enter < 1 ? -(1 - enter) * .72
          : .76 * Math.max(0, exit - .12);
        // Slip the two planes behind one another, but restore exact CSS pixels
        // when reading or interacting (especially for WebGL pointer picking).
        const y = travel ? 0 : shift * h + offset;
        plane.style.transform = !y || !alpha ? "" :
          `translate3d(0,${y}px,0) scale(${1 - depth * .075})`;
        if (travel) plane.style.setProperty("--shore-inset", `${(enter - 1) * h + offset}px`);
        plane.style.opacity = String(alpha);
        plane.style.filter = !travel && depth && alpha && !root.hasAttribute("data-mobile-reel")
          ? `blur(${depth * 8}px)` : "";
        const detail = closing ? smooth(.52, .85, enter) : alpha;
        if (closing) plane.style.setProperty("--details", String(detail));
        plane.toggleAttribute("data-passing", travel ? enter < .97 || detail < .25 : detail < .65);
        if (title && travel) coast.draw(enter);
      });
      root.style.setProperty("--page-light", String(smooth(.16,.58,progress[1])));
      root.style.setProperty("--page-mist", String(smooth(.12,.67,progress[2])));
      // The atlas and the screening room share the same dark adaptation.
      // Keep the auditorium dark until the silver screen reaches the mast.
      const dawn = smooth(.66,.825,progress[5]);
      const night = smooth(.812,.966,progress[3]) * (1 - dawn);
      root.style.setProperty("--page-night", String(night));
      // The moving rim passes under the mast at different times across
      // the viewport. Change inks only while the mast is out of shot.
      const mast = 1 - smooth(.29, .535, progress[5]) + smooth(.815, .98, progress[5]);
      nav.style.opacity = mast < 1 ? String(mast) : "";
      nav.style.visibility = mast === 0 ? "hidden" : "";
      // Dissolve the glass during the title, then bring back just the blur
      // as the directory passes beneath the links on the way to Contact.
      const glass = 1 - smooth(.32,.83,progress[3]) * (1 - dawn);
      nav.style.setProperty("--glass", String(glass));
      nav.toggleAttribute("data-over-film", night >= .36);
      root.style.setProperty("--page-end", String(smooth(.1,.62,progress[4])));
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const reset = () => {
      academic.reset();
      initial.reset();
      coast.reset();
      ending.reset();
      measure = true;
      nav.style.removeProperty("--glass");
      nav.style.removeProperty("opacity");
      nav.style.removeProperty("visibility");
      nav.removeAttribute("data-over-film");
      frames.forEach(frame => {
        frame.last = NaN;
        frame.plane.removeAttribute("style");
        frame.plane.removeAttribute("data-passing");
        frame.title?.removeAttribute("style");
      });
      for (const key of ["light", "mist", "night", "end"]) root.style.removeProperty("--page-" + key);
      draw();
    };
    const resize = () => {
      measure = true;
      frames.forEach(frame => { frame.last = NaN; });
      schedule();
    };
    const focus = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLElement) || !event.target.matches(":focus-visible")) return;
      const frame = frames.find(f => f.plane.contains(event.target as Node));
      if (frame && (frame.plane.hasAttribute("data-passing") || Number(frame.plane.style.opacity || 1) < .8)) {
        // Returning focus to a map control should reveal the map, not rewind to the shore.
        const map = frame.name === "travel" && !event.target.matches(".ascent-forward");
        frame.step.scrollIntoView({ behavior: "instant", block: map ? "end" : "start" });
      }
    };
    const observer = new ResizeObserver(entries => {
      // The address bar can resize the distant travel dock mid-sentence.
      // Only changes to the actual typography require rebuilding its geometry.
      if (root.hasAttribute("data-mobile-reel") &&
          entries.every(({ target }) => frames.some((frame, i) => i >= 3 && frame.step === target))) schedule();
      else resize();
    });
    for (const { step } of frames) observer.observe(step);
    // A wrapping byline can move the rule without resizing the full page.
    root.querySelectorAll(".writing .pub").forEach(paper => observer.observe(paper));
    root.querySelectorAll(".sectionhead").forEach(heading => observer.observe(heading));
    window.addEventListener("scroll", schedule, { passive: true });
    const viewportChanged = () => {
      // Safari emits resize as its toolbar slides. The stable type stage
      // has its own observer, so this alone need not tear down the match cut.
      if (root.hasAttribute("data-mobile-reel")) schedule();
      else resize();
    };
    observer.observe(frames[1].title!);
    observer.observe(nav);
    window.addEventListener("resize", viewportChanged);
    reduced.addEventListener("change", reset);
    root.addEventListener("focusin", focus);
    reset();
    const paint = () => {
      // Move the document and update the fixed type in the very same paint.
      cancelAnimationFrame(raf);
      draw();
    };
    // Map the existing reversible shots onto their fully readable frames.
    // Skip only the still margins; the paint functions remain the source of
    // every intermediate picture. Measure on intent, including tall papers.
    function sequence() {
      if (measure) paint();
      const head = nav.offsetHeight;
      const h = innerHeight - head;
      const [, papers, work, shore, sports, end] = frames.map(({ step }) =>
        scrollY + step.getBoundingClientRect().top - head);
      const [, writing, experience, travel] = frames;
      const bottom = (i: number, base: number, view: number) =>
        base + Math.max(0, (parseFloat(frames[i].plane.style.getPropertyValue("--page-height"))
          || frames[i].plane.offsetHeight) - view);
      const opening = academic.height + writing.extra;
      const second = academic.height + experience.extra;
      const third = h + travel.extra;
      const flight = parseFloat(getComputedStyle(travel.step, "::after").height) || 0;
      const chapterThree = shore - .60 * third;
      const limit = document.documentElement.scrollHeight - innerHeight;
      // A zero duration marks a reading range, never an instant jump.
      return [
        { from: 0, to: bottom(0, 0, academic.height), ms: 0 },
        { from: Math.max(0, papers - opening), to: papers, ms: 1700 },
        { from: papers, to: bottom(1, papers, academic.height), ms: 0 },
        { from: work - second, to: work, ms: 1050 },
        { from: work, to: bottom(2, work, h), ms: 0 },
        { from: shore - third - travelHold, to: chapterThree - travelHold, ms: 920 },
        { from: chapterThree, to: shore, ms: 1460 },
        { from: shore, to: shore + flight, ms: 4520 },
        { from: sports - h - frames[4].extra, to: sports, ms: 1520 },
        { from: sports, to: bottom(4, sports, h), ms: 0 },
        { from: end - h - frames[5].extra, to: end, ms: 1520 },
        { from: end, to: limit, ms: 0 },
      ].filter(range => range.to - range.from > (range.ms ? 1 : 8));
    }
    const disposePlayback = stepPlayback(root, paint, reduced, sequence);
    return () => {
      currentLink?.removeAttribute("aria-current");
      disposePlayback();
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", viewportChanged);
      reduced.removeEventListener("change", reset);
      root.removeEventListener("focusin", focus);
    };
  }, [site, phone]);
}

export function matchWords(text: string) {
  const { match } = siteContent.chapters.publications;
  const parts = text.split(new RegExp(`\\b(${match.join("|")})\\b`));
  return parts.map((part, i) => <span key={i} data-match={i % 2 ? part : undefined}>{part}</span>);
}

// Leave the letter inline so wrapping, selection and screen readers still
// get the original words. Only its ink is borrowed on the way to Travel.
export function initialI(text: string, anchor: "internships" | "explore") {
  const index = text.search(/\bI/);
  if (index < 0) return text;
  return <>{text.slice(0, index)}<span data-initial={anchor}>{text[index]}</span>{text.slice(index + 1)}</>;
}

export function Chapter({ name }: { name: "travel" | "sports" | "contact" }) {
  const chapter = siteContent.chapters[name];
  const { lead, emphasis } = chapter;
  const marker = (
    <span className="chapter-marker">{"numeral" in chapter
      ? <>{siteContent.chapterLabel} <b>{chapter.numeral}</b>{"label" in chapter && <> · {chapter.label}</>}</>
      : chapter.marker}</span>
  );
  if (name === "travel") {
    const split = lead.lastIndexOf(" ") + 1;
    const world = lead.slice(split);
    return <div className="chapter chapter--travel">
      <svg className="coast-window" aria-hidden="true" focusable="false">
        <mask id="coast-type" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <rect width="100%" height="100%" fill="white" />
          <text fill="black" stroke="black" strokeLinejoin="round">{world}</text>
        </mask>
        <rect width="100%" height="100%" fill="var(--ink)" opacity="var(--dye)" />
        <rect width="100%" height="100%" fill="var(--mist)" opacity="var(--paper-veil)" mask="url(#coast-type)" />
      </svg>
      <p className="chapter-line">{marker}<span><span className="coast-prefix">{lead.slice(0, split)}</span><span
        className="coast-word">{world}<span /></span></span>{" "}<i>{initialI(emphasis, "explore")}</i></p>
    </div>;
  }
  const split = name === "sports" ? emphasis.indexOf(" ") + 1 : 0;
  const Line = name === "sports" ? "h2" : "p";
  return <div className={`chapter chapter--${name}`}>
    <Line className="chapter-line">{marker}
      <span>{lead}{split > 0 && <> <i>{emphasis.slice(0, split - 1)}</i></>}</span>{" "}
      <i><span>{emphasis.slice(split, -1)}</span><span className="chapter-stop">.<span /></span></i>
    </Line>
  </div>;
}
