import { globeRadiusRatio } from "./travelDots";

type Ease = (from: number, to: number, progress: number) => number;

// Keep the live canvas in its original dock. Moving the dock itself would
// rewind Hainan, and moving the canvas to a second scene would lose its pose.
export function globeEnding(travel: HTMLElement, sports: HTMLElement, contact: HTMLElement, ease: Ease) {
  const stop = sports.querySelector<HTMLElement>(".chapter-stop > span")!;
  const gate = sports.querySelector<HTMLElement>(".booth-frame")!;
  const epilogue = contact.querySelector<HTMLElement>(".chapter--contact")!;
  const line = epilogue.querySelector<HTMLElement>(".chapter-line")!;
  let active: "travel" | "contact" | undefined;

  function reset() {
    if (!active) return;
    for (const plane of [sports, active === "travel" ? travel : contact]) {
      plane.removeAttribute("data-fold");
      plane.removeAttribute("data-projecting");
      plane.removeAttribute("style");
    }
    active = undefined;
  }

  function pin(plane: HTMLElement, offset: number) {
    plane.toggleAttribute(active === "travel" ? "data-fold" : "data-projecting", true);
    plane.toggleAttribute("data-passing", true);
    plane.style.transform = `translate3d(0,${offset}px,0)`;
    plane.style.opacity = "1";
    plane.style.filter = "";
  }

  // Wind the reels into place first, then open the gate. Reversing the
  // chapter clock closes the iris before the projector itself disappears.
  function reveal(t: number) {
    sports.style.setProperty("--details", String(ease(0, .72, t)));
    sports.style.setProperty("--aperture", String(ease(.36, 1, t)));
    sports.style.setProperty("--wind", String(ease(.1, 1, t) - 1));
  }

  function fold(t: number, header: number, distance: number) {
    const scene = travel.querySelector<HTMLElement>('.journey-mode[data-ready="true"]:not([data-leading]) .atlas-scene[data-phase="globe"]');
    const stage = scene?.querySelector<HTMLElement>(".journey-globe-stage:has(.travel-globe canvas)");
    if (!stage || !scene) return false; // Ordinary dissolve while the atlas loads.

    // Measure in the two stationary layout spaces, never the animated bounds.
    // The baseline and even the title's line count depend on the current font.
    const mark = stop.getBoundingClientRect();
    const page = sports.getBoundingClientRect();
    const width = stage.clientWidth, height = stage.clientHeight;
    const dx = mark.left - page.left + mark.width / 2 - stage.offsetLeft - width / 2;
    const dy = mark.top - page.top + mark.height / 2 + header - scene.offsetTop - stage.offsetTop - height / 2;
    const diameter = 2 * globeRadiusRatio * Math.min(width, height);
    if (!diameter || !mark.width) return false;

    // Let the labels clear first. The curve levels out onto the baseline as
    // the last few pixels of the atlas turn into the title's own ink.
    const flight = ease(.045, .79, t);
    const lift = Math.min(height * .09, Math.abs(dx) * .16);
    const x = dx * flight;
    const y = dy * flight - lift * 4 * flight * (1 - flight);
    const size = mark.width + (diameter - mark.width) * Math.pow(1 - flight, 1.65);
    const ink = ease(.48, .665, t);
    active = "travel";
    travel.toggleAttribute("data-fold", true);
    travel.toggleAttribute("data-passing", t > .035);
    travel.style.opacity = "1";
    travel.style.setProperty("--shore-inset", `${distance * t}px`);
    travel.style.setProperty("--sky", String(1 - ease(.09, .37, t)));
    travel.style.setProperty("--light", String(.65 * ease(.14,.37,t) * (1 - ease(.37,.6,t))));
    // Keep the directory at full contrast while its buttons are still live.
    travel.style.setProperty("--labels", String(1 - ease(.035, .19, t)));
    travel.style.setProperty("--orbit", `${x}px ${y}px`);
    travel.style.setProperty("--disc", String(size / diameter));
    travel.style.setProperty("--surface", String(1 - ease(.58, .68, t)));

    pin(sports, (t - 1) * distance);
    // The last letter follows the left limb of the globe.
    // Never drag the shrinking globe across already legible letters.
    sports.style.setProperty("--ink-offset", `${x - dx}px ${y - dy}px`);
    sports.style.setProperty("--line-offset", `${x - dx - (size - mark.width) / 2}px ${y - dy}px`);
    sports.style.setProperty("--ink-size", `${size}px`);
    sports.style.setProperty("--pigment", String(ink));
    sports.style.setProperty("--words", String(ease(.58, .8, t)));
    reveal((t - .62) / .38);
    return true;
  }

  // The actual epilogue is the last frame in the projector. Only its type
  // rides in front of the silver screen; the links wait until we reach it.
  function project(t: number, distance: number, header: number) {
    const source = sports.getBoundingClientRect();
    const screen = gate.getBoundingClientRect();
    const destination = contact.getBoundingClientRect();
    const title = epilogue.getBoundingClientRect();
    if (!screen.width || !screen.height) return false;

    // Measure the stationary mount, never the magnified screen inside it.
    // A short viewport may have scrolled to the bottom of the sports page.
    const x = screen.left - source.left + screen.width / 2;
    const y = screen.top - source.top + screen.height / 2 + innerHeight - source.height;
    const dx = x - source.width / 2;
    const dy = y - innerHeight / 2;
    const titleY = header + title.top - destination.top + title.height / 2;
    const cover = 1.025 * Math.max(source.width / screen.width, innerHeight / screen.height);
    const push = ease(.235, .885, t);
    const scale = 1 + (cover - 1) * push;
    // Finish the dissolve before the screen travels, in either direction.
    const light = ease(0, .22, t);
    const initial = Math.min(.78, screen.width / (12 * parseFloat(getComputedStyle(line).fontSize)));

    active = "contact";
    pin(sports, t * distance);
    pin(contact, (t - 1) * distance);
    sports.style.setProperty("--house", String(1 - ease(.06, .33, t)));
    sports.style.setProperty("--lamp", String(light));
    sports.style.setProperty("--wind", String(.35 * ease(.015, .58, t)));
    sports.style.setProperty("--approach", String(push));
    // Track the near edge of the screen rather than guessing how far the
    // projector should move on an ultrawide or a stacked phone layout.
    sports.style.setProperty("--edge-x", `${-dx * push - screen.width * (scale - 1) / 2}px`);
    sports.style.setProperty("--edge-y", `${-dy * push + screen.height * (scale - 1) / 2}px`);
    sports.style.setProperty("--screen-move", `translate3d(${-dx * push}px,${-dy * push}px,0) scale(${scale})`);
    sports.style.opacity = String(1 - ease(.825, .97, t));

    // Settle the text slightly above centre to make room for the credits.
    // Uniform scaling keeps the type sharp even on a portrait display.
    const size = initial + (1 - initial) * push;
    const lift = (innerHeight / 2 - titleY) * (1 - ease(.32, .92, t));
    const left = dx * (1 - push);
    const top = dy * (1 - push) + lift + screen.height * .032 * (1 - push);
    contact.style.setProperty("--intertitle", `translate3d(${left}px,${top}px,0) scale(${size})`);
    contact.style.setProperty("--caption-scale", String(.7 + .3 / size));
    contact.style.setProperty("--title-opacity", String(ease(.16, .315, t)));
    contact.style.setProperty("--details", String(ease(.755, .99, t)));
    return true;
  }

  function draw(arrival: number, departure: number, header: number, distance: number, nextDistance: number) {
    const folding = arrival > 0 && arrival < 1;
    const projecting = departure > 0 && departure < 1;
    if ((active === "travel" && !folding) || (active === "contact" && !projecting)) reset();
    if (folding && !fold(arrival, header, distance)) reset();
    if (projecting && !project(departure, nextDistance, header)) reset();
    return active;
  }

  return { draw, reset };
}
