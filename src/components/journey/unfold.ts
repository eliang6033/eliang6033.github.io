import { globeRadiusRatio } from "../travelDots";

type Direction = "open" | "close";
const glide = "cubic-bezier(.3,0,.18,1)";
const settle = "cubic-bezier(.36,0,.36,1)";

// The live Earth, the print plane and the captions share a single timeline.
// At either endpoint the actual UI takes over, with no screenshot swap.
export function unfold(dialog: HTMLDialogElement, direction: Direction, done: () => void) {
  const atlas = dialog.closest<HTMLElement>(".atlas-scene")!;
  const approaching = atlas.dataset.phase === "approach";
  const stage = atlas.dataset.phase === "map"
    ? atlas.querySelector<HTMLElement>(".china-regional-mode__map-frame, .china-regional-suspense")!
    : atlas.querySelector<HTMLElement>(".journey-globe-stage")!;
  const inner = dialog.querySelector<HTMLElement>(".print-inner")!;
  const sheet = dialog.querySelector<HTMLElement>(".print-scroll")!;
  const enlargement = inner.querySelector(".print-enlargement");
  const earth = stage.getBoundingClientRect();
  const pin = enlargement && stage.querySelector(".china-region-map__region[data-selected=true] .china-region-map__anchor");
  const destination = pin?.getBoundingClientRect() ?? earth;
  const cx = destination.left + destination.width / 2, cy = destination.top + destination.height / 2;
  const radius = Math.min(earth.width, earth.height) * globeRadiusRatio;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = reduced ? 170 : enlargement ? 1320 : 1150;
  const tracks: Animation[] = [];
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
    enlargement ? fade(.32,.95) : fade(.07,.66));
  if (reduced) {
    play(inner, fade(0,1));
  } else {
    play(stage, [
      { transform: "scale(1)", easing: settle },
      { transform: "scale(.51)", offset: .86 },
    ]);
    // During an approach the regional flight owns the globe's opacity.
    if (!approaching) play(stage, [{ opacity: 1, offset: .24, easing: settle }, { opacity: 0, offset: .79 }]);
    for (const item of inner.querySelectorAll(".print-head,.print-foot,figcaption")) {
      play(item, enlargement ? fade(.72,1) : fade(.52,.98));
    }
    if (enlargement) {
      // The chosen photograph itself travels into the point at the new view's center.
      const photo = enlargement.querySelector("div")!;
      const rect = photo.getBoundingClientRect();
      const x = cx - rect.left - rect.width / 2, y = cy - rect.top - rect.height / 2;
      play(photo, [
        { transform: `translate(${x}px,${y}px) scale(.01)`, opacity: 0, offset: .11, easing: "ease-in" },
        { transform: `translate(${x*.96}px,${y*.96}px) scale(.12)`, opacity: .84, offset: .39, easing: "cubic-bezier(.32,.12,.36,1)" },
        { transform: "none", opacity: 1 },
      ]);
    } else {
      // Compress the grid onto a convex disc, preserving each row's order.
      // Measure once; only transform/opacity change while the film is moving.
      const paper = sheet.getBoundingClientRect();
      for (const tile of sheet.children) {
        const rect = tile.getBoundingClientRect();
        if (rect.bottom < paper.top || rect.top > paper.bottom) continue;
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
        const u = (x - paper.left) / paper.width * 2 - 1;
        const v = (y - paper.top) / paper.height * 2 - 1;
        const r = Math.hypot(u, v);
        const k = radius * .8 / Math.sqrt(.80 + r*r);
        const dx = cx + u*k - x, dy = cy + v*k - y;
        const delay = Math.min(.16, r*.12);
        play(tile, [
          { transform: `translate(${dx}px,${dy}px) scale(.025)`, offset: .16, easing: glide },
          { transform: "none", offset: .94 },
        ]);
        play(tile, fade(.12 + delay, .4 + delay));
        play(tile.querySelector(".print-caption")!, fade(.5 + delay, .84 + delay));
      }
    }
  }

  function cancel() {
    clock.onfinish = null;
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
