import { phoneCoast } from "./phoneCoast";
import { phoneSignature } from "./phoneSignature";

// Keep every composition a function of the document position, whether
// reached by native scroll, a timed cut or a direct link.
function through(start: number, end: number, value: number) {
  const x = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

export function phoneReel(site: HTMLElement) {
  const find = (selector: string) => site.querySelector<HTMLElement>(selector)!;
  const coast = find(".phone-shore");
  const end = find('[data-scene="contact"]');
  const release: (() => void)[] = [];
  const signature = phoneSignature(site);
  const aperture = phoneCoast(site);
  release.push(signature.dispose, aperture.dispose);
  // Only dirty the small subtree that is actually moving, and never schedule
  // a frame on our own. In particular, don't repaint the atlas while reading.
  function channel(selector: string, key: string) {
    const node = find(selector);
    let previous = "";
    release.push(() => node.style.removeProperty(key));
    return (progress: number) => {
      const value = progress.toFixed(4);
      if (previous === value) return;
      node.style.setProperty(key, value);
      previous = value;
    };
  }
  const portrait = channel(".portrait", "--drift");
  const rule = channel(".experience .sectionhead", "--rule-in");
  const gather = channel(".experience .sectionhead", "--rule-gather");
  const drop = channel(".experience .sectionhead", "--rule-drop");
  const horizon = channel(".chapter--travel", "--horizon");
  const sunrise = channel('[data-scene="travel"]', "--shore-in");
  const ascent = channel('[data-scene="travel"]', "--shore-out");
  const entrance = channel(".sport-stage", "--pocket-entry");
  const exit = channel(".sport-stage", "--pocket-exit");
  const projector = channel(".chapter--sports", "--show-title");
  const credits = channel('[data-scene="contact"]', "--last-frame");

  function paint(tops: number[], mast: number, screen: number) {
    const [home, papers, work, travel, sports, contact] = tops;
    const shore = coast.getBoundingClientRect();
    // On tall phones the page ends with some of the auditorium still in view.
    const footer = end.offsetHeight;
    const reach = Math.min(screen - mast, footer);
    const cut = through(0, Math.min(reach * .81, 350), screen - contact);
    const arrive = (top: number, span: number) => through(screen, screen * (1 - span), top);

    signature.paint(papers, mast);
    aperture.paint(mast, screen);
    portrait(through(0, Math.min(516, screen * .61), mast - home));
    // Fold the last rule to a small stroke in the outer margin, carry
    // it past the heading and unfurl it below. The rows remain readable.
    const bridge = (screen - work + Math.max(36, Math.min(56, screen * .06))) /
      Math.max(310, screen * .55);
    gather(through(.015, .38, bridge) - through(.61, .96, bridge));
    drop(through(.23, .71, bridge));
    rule(through(.3, .9, bridge));
    horizon(arrive(travel, .55));
    sunrise(arrive(shore.top, .62));
    ascent(through(.38 * screen, -shore.height, shore.top));
    entrance(arrive(sports, .56));
    projector(arrive(sports, .43));
    exit(cut);
    credits(cut);
    return aperture.dark ?? travel <= mast / 2;
  }
  return { paint, clearType: signature.clear, dispose: () => release.forEach(clear => clear()) };
}
