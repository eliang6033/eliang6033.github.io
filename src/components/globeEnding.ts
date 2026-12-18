import { globeRadiusRatio } from "./travelDots";

type Ease = (from: number, to: number, progress: number) => number;

// Keep the live canvas in its original dock. Moving the dock itself would
// rewind Hainan, and moving the canvas to a second scene would lose its pose.
export function globeEnding(travel: HTMLElement, contact: HTMLElement, ease: Ease) {
  const stop = contact.querySelector<HTMLElement>(".chapter-stop > span");
  let active = false;

  function reset() {
    if (!active) return;
    active = false;
    for (const plane of [travel, contact]) {
      plane.removeAttribute("data-fold");
      plane.removeAttribute("style");
    }
  }

  function draw(t: number, header: number, distance: number) {
    const scene = t * distance > 1 && (1 - t) * distance > 1 && stop
      ? travel.querySelector<HTMLElement>('.journey-mode[data-ready="true"]:not([data-leading]) .atlas-scene[data-phase="globe"]')
      : null;
    const stage = scene?.querySelector<HTMLElement>(".journey-globe-stage:has(.travel-globe canvas)");
    if (!stage || !scene || !stop) {
      reset();
      return false; // Retain the ordinary dissolve if the map is unavailable.
    }

    // Measure in the two stationary layout spaces, never the animated bounds.
    // The baseline and even the title's line count depend on the current font.
    const mark = stop.getBoundingClientRect();
    const page = contact.getBoundingClientRect();
    const width = stage.clientWidth, height = stage.clientHeight;
    const dx = mark.left - page.left + mark.width / 2 - stage.offsetLeft - width / 2;
    const dy = mark.top - page.top + mark.height / 2 + header - scene.offsetTop - stage.offsetTop - height / 2;
    const diameter = 2 * globeRadiusRatio * Math.min(width, height);
    if (!diameter || !mark.width) {
      reset();
      return false;
    }

    // Let the labels clear first. The curve levels out onto the baseline as
    // the last few pixels of the atlas turn into the title's own ink.
    const flight = ease(.045, .79, t);
    const lift = Math.min(height * .09, Math.abs(dx) * .16);
    const x = dx * flight;
    const y = dy * flight - lift * 4 * flight * (1 - flight);
    const size = mark.width + (diameter - mark.width) * Math.pow(1 - flight, 1.65);
    const ink = ease(.48, .665, t);
    const details = ease(.78, .99, t);

    active = true;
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

    contact.toggleAttribute("data-fold", true);
    contact.toggleAttribute("data-passing", details < .65);
    contact.style.transform = `translate3d(0,${(t - 1) * distance}px,0)`;
    contact.style.opacity = "1";
    contact.style.filter = "";
    // The right edge of the italic 'r' follows the left limb of the globe.
    // Never drag the shrinking globe across already legible letters.
    contact.style.setProperty("--ink-offset", `${x - dx}px ${y - dy}px`);
    contact.style.setProperty("--line-offset", `${x - dx - (size - mark.width) / 2}px ${y - dy}px`);
    contact.style.setProperty("--ink-size", `${size}px`);
    contact.style.setProperty("--pigment", String(ink));
    contact.style.setProperty("--words", String(ease(.58, .8, t)));
    contact.style.setProperty("--details", String(details));
    return true;
  }

  return { draw, reset };
}
