import type { GlobeMethods } from "react-globe.gl";
import { shoot } from "./frameScene";
import type { Stock } from "./TravelAlbum";

type Direction = "open" | "close";
const settle = "cubic-bezier(.36,0,.36,1)";

// The live Earth, the print plane and the captions share a single timeline.
// At either endpoint the actual UI takes over, with no screenshot swap.
export function unfold(dialog: HTMLDialogElement, direction: Direction, done: () => void,
  { shutter, rolls }: Stock, globe?: GlobeMethods) {
  const atlas = dialog.closest<HTMLElement>(".atlas-scene")!;
  const approaching = atlas.dataset.phase === "approach";
  const stage = atlas.dataset.phase === "map"
    ? atlas.querySelector<HTMLElement>(".china-regional-mode__map-frame, .china-regional-suspense")!
    : atlas.querySelector<HTMLElement>(".journey-globe-stage")!;
  const inner = dialog.querySelector<HTMLElement>(".print-inner")!;
  const sheet = dialog.querySelector<HTMLElement>(".print-scroll")!;
  const enlargement = inner.querySelector(".print-enlargement");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let surface: ReturnType<typeof shoot>;
  if (!reduced && !enlargement && atlas.dataset.phase === "globe" && globe && shutter) {
    try {
      surface = shoot(sheet, globe, shutter, rolls);
    } catch {
      // A context can be lost while capturing the globe. Fade to the live grid instead.
      surface = undefined;
    }
  }
  const duration = reduced ? 170 : surface ? 2360 : enlargement ? 1320 : 1150;
  const tracks: Animation[] = [];
  let raf = 0;
  const closing = direction === "close";
  function play(el: Element, frames: Keyframe[]) {
    // Explicit holds avoid Web Animations interpolating from the element's
    // default (visible, full-size) style before a delayed first keyframe.
    if (frames[0].offset) frames.unshift({ ...frames[0], offset: 0 });
    const end = frames[frames.length - 1];
    if (end.offset != null && end.offset < 1) frames.push({ ...end, offset: 1 });
    const track = el.animate(frames, { duration, fill: "both", direction: closing ? "reverse" : "normal" });
    tracks.push(track);
    return track;
  }
  const fade = (from: number, to: number) => [
    { opacity: 0, offset: from, easing: "ease-in-out" }, { opacity: 1, offset: to },
  ];
  dialog.dataset.inFlight = direction;
  inner.inert = true;
  const clock = play(dialog.querySelector(".print-shade")!, reduced ? fade(0,1) :
    enlargement ? fade(.32,.95) : surface ? fade(0,.125) : fade(.07,.66));
  if (reduced) {
    play(inner, fade(0,1));
  } else if (surface) {
    const { paint, canvas } = surface;
    for (const ui of atlas.querySelectorAll(".journey-frames, .journey-directory, .journey-mode__topbar, .journey-map-key")) {
      play(ui, [{ opacity: 1, easing: "ease-in-out" }, { opacity: 0, offset: .18 }]);
    }
    play(sheet, fade(.904,.937));
    play(canvas, [...fade(0,.125), { opacity: 1, offset: .937 }, { opacity: 0, offset: .97 }]);
    play(inner.querySelector(".print-head")!, fade(.85,.99));
    const render = () => {
      const progress = clock.effect!.getComputedTiming().progress;
      if (progress != null) paint(progress);
      raf = requestAnimationFrame(render);
    };
    render();
  } else if (!enlargement) {
    play(inner, fade(.14, .89));
  } else {
    const pin = stage.querySelector(".china-region-map__region[data-selected=true] .china-region-map__anchor");
    const destination = (pin ?? stage).getBoundingClientRect();
    const cx = destination.left + destination.width / 2, cy = destination.top + destination.height / 2;
    play(stage, [
      { transform: "scale(1)", easing: settle },
      { transform: "scale(.51)", offset: .86 },
    ]);
    // During an approach the regional flight owns the globe's opacity.
    if (!approaching) play(stage, [{ opacity: 1, offset: .24, easing: settle }, { opacity: 0, offset: .79 }]);
    for (const item of inner.querySelectorAll(".print-head,.print-foot,figcaption")) {
      play(item, fade(.72,1));
    }
    // The chosen photograph itself travels into the point at the new view's center.
    const photo = enlargement.querySelector("div")!;
    const rect = photo.getBoundingClientRect();
    const x = cx - rect.left - rect.width / 2, y = cy - rect.top - rect.height / 2;
    play(photo, [
      { transform: `translate(${x}px,${y}px) scale(.01)`, opacity: 0, offset: .11, easing: "ease-in" },
      { transform: `translate(${x*.96}px,${y*.96}px) scale(.12)`, opacity: .84, offset: .39, easing: "cubic-bezier(.32,.12,.36,1)" },
      { transform: "none", opacity: 1 },
    ]);
  }

  function cancel() {
    clock.onfinish = null;
    cancelAnimationFrame(raf);
    surface?.dispose();
    tracks.forEach(track => track.cancel());
    delete dialog.dataset.inFlight;
    inner.inert = false;
  }
  clock.onfinish = () => {
    if (!closing) cancel();
    done();
  };
  return {
    cancel,
    rewind(close: () => void) {
      dialog.dataset.inFlight = "close";
      clock.onfinish = close;
      tracks.forEach(track => track.reverse());
    },
  };
}
