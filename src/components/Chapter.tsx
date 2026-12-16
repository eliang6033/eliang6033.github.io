import { useLayoutEffect, type RefObject } from "react";
import { siteContent } from "../config/siteContent";
import { academicReel } from "./academicReel";
import { mobilePlayback } from "./mobilePlayback";
import "../styles/chapters.css";

const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

// The titles have no scroll height. The same seam between two real pages
// drives the outgoing image, the sharp title and the incoming image.
export function useChapterReel(site: RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    const root = site.current!;
    const nav = root.querySelector("header")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const frames = Array.from(root.querySelectorAll<HTMLElement>(".reel-step"), step => ({
      step, plane: step.querySelector<HTMLElement>(".reel-plane")!,
      title: step.previousElementSibling?.matches(".chapter") ? step.previousElementSibling as HTMLElement : null,
      name: step.dataset.scene!, last: NaN, extra: 0,
    }));
    const academic = academicReel(root);
    const heightFor = (name: string, h: number) =>
      name === "publications" || name === "experience" ? academic.height : h;
    let raf = 0;
    let measure = true;
    const draw = () => {
      raf = 0;
      const top = nav.offsetHeight;
      if (reduced.matches) {
        const { top: start, bottom } = frames[3].step.getBoundingClientRect();
        nav.toggleAttribute("data-over-film", start <= top * 1.5 && bottom > top / 2);
        return;
      }
      const h = Math.max(1, innerHeight - top);
      if (measure) {
        for (const frame of frames) {
          frame.extra = parseFloat(getComputedStyle(frame.step).marginTop) || 0;
        }
        academic.measure(top);
        measure = false;
      }
      const progress = frames.map(({ step, name, extra }) => {
        const height = heightFor(name, h);
        return Math.max(0, Math.min(1, 1 - (step.getBoundingClientRect().top - top) / (height + extra)));
      });
      frames.forEach(({ name, title, plane, last, extra }, i) => {
        const enter = progress[i], exit = progress[i + 1] ?? 0;
        const pos = enter + exit;
        if (last === pos) return;
        frames[i].last = pos;
        if (name === "publications") academic.match(enter);
        if (name === "experience") academic.bridge(enter);
        // Cancel only the extra distance the document has moved. Both sides
        // of a cut now share one reversible playhead, including on a fling.
        const offset = (enter - 1) * extra + exit * (frames[i + 1]?.extra ?? 0);
        if (academic.position(name, plane, enter, exit, offset)) return;
        const travel = name === "travel";
        const closing = name === "contact";
        // The travel title is completely gone before the coast comes in.
        const arrive = travel ? smooth(.705, 1, enter)
          : closing ? smooth(.29, .505, enter) : smooth(.545, .84, enter);
        const leave = travel ? smooth(0, .55, exit) : smooth(.16, .466, exit);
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
        plane.toggleAttribute("data-passing", detail < (travel ? .25 : .65));
        if (title && travel) {
          const reveal = smooth(.235, .425, enter);
          const release = smooth(.53, .705, enter);
          title.style.opacity = String(reveal * (1 - release));
          title.style.setProperty("--rise", `${(1 - reveal) * 9 - release * 12}svh`);
          title.style.setProperty("--size", String(.9 + .1 * reveal - .13 * release));
          title.style.setProperty("--focus", `${(1 - reveal) * 7 + release * 3}px`);
        }
      });
      root.style.setProperty("--page-light", String(smooth(.16,.58,progress[1])));
      root.style.setProperty("--page-mist", String(smooth(.12,.67,progress[2])));
      const night = smooth(.705,1,progress[3]) * (1 - smooth(.11,.47,progress[4]));
      root.style.setProperty("--page-night", String(night));
      // Dissolve the glass during the title, then bring back just the blur
      // as the directory passes beneath the links on the way to Contact.
      const glass = 1 - smooth(.32,.83,progress[3]) * (1 - smooth(.01,.19,progress[4]));
      nav.style.setProperty("--glass", String(glass));
      nav.toggleAttribute("data-over-film", night >= .36);
      root.style.setProperty("--page-end", String(smooth(.1,.62,progress[4])));
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const reset = () => {
      academic.reset();
      measure = true;
      nav.style.removeProperty("--glass");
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
      if (frame && Number(frame.plane.style.opacity || 1) < .8) {
        // Returning focus to a map control should reveal the map, not rewind to the shore.
        frame.step.scrollIntoView({ behavior: "instant", block: frame.name === "travel" ? "end" : "start" });
      }
    };
    const observer = new ResizeObserver(entries => {
      // The address bar can resize the distant travel dock mid-sentence.
      // Only changes to the actual typography require rebuilding its geometry.
      if (root.hasAttribute("data-mobile-reel") &&
          entries.every(({ target }) => target === frames[3].step || target === frames[4].step)) schedule();
      else resize();
    });
    for (const { step } of frames) observer.observe(step);
    // Opening Authors can move the bottom rule without resizing the full page.
    root.querySelectorAll(".writing .pub").forEach(paper => observer.observe(paper));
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
    const disposePlayback = mobilePlayback(root, () => {
      const top = nav.offsetHeight;
      return frames.slice(1).map(({ name, step, extra }) => {
        const end = scrollY + step.getBoundingClientRect().top - top;
        return { name, start: end - heightFor(name, innerHeight - top) - extra, end };
      });
    }, () => {
      // Move the document and update the fixed type in the very same paint.
      cancelAnimationFrame(raf);
      draw();
    });
    return () => {
      disposePlayback();
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", viewportChanged);
      reduced.removeEventListener("change", reset);
      root.removeEventListener("focusin", focus);
    };
  }, [site]);
}

export function matchWords(text: string) {
  const { match } = siteContent.chapters.publications;
  const parts = text.split(new RegExp(`\\b(${match.join("|")})\\b`));
  return parts.map((part, i) => <span key={i} data-match={i % 2 ? part : undefined}>{part}</span>);
}

export function Chapter({ name }: { name: keyof typeof siteContent.chapters }) {
  const { lead, emphasis } = siteContent.chapters[name];
  const text = name === "publications" ? matchWords : (value: string) => value;
  return <div className={`chapter chapter--${name}`}>
    {name === "publications" &&
      <p className="signature-echo" aria-hidden="true">{matchWords(siteContent.hero.statement)}</p>}
    <p className="chapter-line"><span>{text(lead)}</span>{" "}<i>{text(emphasis)}</i></p>
  </div>;
}
