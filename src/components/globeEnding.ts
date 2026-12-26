import { globeRadiusRatio } from "./travelDots";

type Ease = (from: number, to: number, progress: number) => number;

// Keep the live canvas in its original dock. Moving the dock itself would
// rewind Hainan, and moving the canvas to a second scene would lose its pose.
export function globeEnding(travel: HTMLElement, sports: HTMLElement, contact: HTMLElement, ease: Ease) {
  const stop = sports.querySelector<HTMLElement>(".chapter-stop > span")!;
  const finalStop = contact.querySelector<HTMLElement>(".chapter-stop > span")!;
  const exhibits = Array.from(sports.querySelectorAll<HTMLElement>(".sport-item"));
  let active: "travel" | "contact" | undefined;

  function reset() {
    if (!active) return;
    for (const plane of [sports, active === "travel" ? travel : contact]) {
      plane.removeAttribute("data-fold");
      plane.removeAttribute("style");
    }
    for (const item of exhibits) item.style.removeProperty("--entrance");
    active = undefined;
  }

  function pin(plane: HTMLElement, offset: number) {
    plane.toggleAttribute("data-fold", true);
    plane.toggleAttribute("data-passing", true);
    plane.style.transform = `translate3d(0,${offset}px,0)`;
    plane.style.opacity = "1";
    plane.style.filter = "";
  }

  // The position of each exhibit is driven by the same scroll clock as the
  // globe. A direction change midway through the reveal has no trailing tween.
  function reveal(t: number) {
    exhibits.forEach((item, i) => {
      const start = i * .16 / Math.max(1, exhibits.length - 1);
      item.style.setProperty("--entrance", String(ease(start, start + .84, t)));
    });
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
    sports.style.setProperty("--details", String(ease(.67, .99, t)));
    reveal((t - .61) / .38);
    return true;
  }

  function carry(t: number, distance: number, viewport: number) {
    // Compensate for native reading scroll on a short display. Keep the two
    // baselines measurable and move only the painted dot between them.
    const from = stop.getBoundingClientRect();
    const to = finalStop.getBoundingClientRect();
    const source = sports.getBoundingClientRect();
    const target = contact.getBoundingClientRect();
    const dx = from.left - source.left - (to.left - target.left) + (from.width - to.width) / 2;
    const dy = from.top - source.top - (to.top - target.top) + (from.height - to.height) / 2
      - Math.max(0, source.height - viewport);
    const flight = ease(.16, .81, t);
    const size = from.width + flight * (to.width - from.width) + 4 * flight * (1 - flight) * from.width * .65;
    active = "contact";
    pin(sports, t * distance);
    pin(contact, (t - 1) * distance);
    sports.style.setProperty("--words", String(1 - ease(.08, .37, t)));
    sports.style.setProperty("--pigment", "0");
    sports.style.setProperty("--details", String(1 - ease(0, .26, t)));
    reveal(1 - t / .39);

    // Leave the end of "world" before moving left across the old line.
    const x = dx * (1 - ease(.25, .81, t));
    const y = dy * (1 - flight);
    contact.style.setProperty("--ink-offset", `${x}px ${y}px`);
    contact.style.setProperty("--ink-size", `${size}px`);
    contact.style.setProperty("--words", String(ease(.54, .81, t)));
    contact.style.setProperty("--line-offset", `${x * .35}px ${y * .35}px`);
    contact.style.setProperty("--details", String(ease(.59, .97, t)));
  }

  function draw(arrival: number, departure: number, header: number, distance: number, nextDistance: number) {
    const folding = arrival > 0 && arrival < 1;
    const carrying = departure > 0 && departure < 1;
    if ((active === "travel" && !folding) || (active === "contact" && !carrying)) reset();
    if (folding && !fold(arrival, header, distance)) reset();
    if (carrying) carry(departure, nextDistance, innerHeight - header);
    return active;
  }

  return { draw, reset };
}
