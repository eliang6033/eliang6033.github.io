import { Clapperboard, Glasses, RotateCcw } from "lucide-react";
import { lazy, Suspense, useRef, useSyncExternalStore } from "react";
import { siteContent, socialLinks } from "../config/siteContent";

const AfterCredits = lazy(() => import("./cutting-room/AfterCredits"));
const subscribe = (sync: () => void) => {
  window.addEventListener("hashchange", sync);
  return () => window.removeEventListener("hashchange", sync);
};
function getExtra() {
  if (location.hash === "#behind-the-scenes/photos") return "photos";
  return location.hash === "#two-worlds" ? "experiment" :
    location.hash === "#behind-the-scenes" ? "archive" : null;
}

// The reel locks pointer input during a transition, including after a resize.
// Keep its modal views outside that moving layer.
export function FilmExtras() {
  const extra = useSyncExternalStore(subscribe, getExtra);
  return extra && <Suspense fallback={null}><AfterCredits mode={extra} /></Suspense>;
}

export function Footer({ onReplay }: { onReplay: () => void }) {
  const guide = useRef<HTMLDialogElement>(null);
  const { hero, footer } = siteContent;
  const [first, preferred, last] = hero.nameParts;
  return <>
    <div className="film-extras">
      <a className="line-link" href="#behind-the-scenes" aria-haspopup="dialog"><Clapperboard size={20} strokeWidth={1.6} />Behind the scenes</a>
      <a className="line-link" href="#two-worlds" aria-haspopup="dialog"><Glasses size={23} strokeWidth={1.6} />{footer.experimentTitle}</a>
    </div>
    <footer id="contact" className="wrap">
      <div><h2>{first} <i>{preferred}</i> {last}</h2><p>{hero.school}</p></div>
      <div className="links">
        {(["email", "linkedin", "resume"] as const).map(icon => {
          const link = socialLinks.find(item => item.icon === icon);
          return link && <a href={link.href} key={icon} target={icon === "email" ? undefined : "_blank"} rel="noreferrer">{link.label} ↗</a>;
        })}
        <a href="#home">{footer.backToTop} ↑</a>
      </div>
    </footer>
    <div className="credits wrap">
      <button id="replay" type="button" onClick={onReplay}><RotateCcw size={15} />{footer.replay}</button>
      <button className="line-link" type="button" onClick={() => guide.current?.showModal()}>{footer.credits}</button>
    </div>
    <dialog id="guide" ref={guide} aria-labelledby="guide-title" onClick={e => {
      if (e.target !== e.currentTarget) return;
      const b = e.currentTarget.getBoundingClientRect();
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) guide.current?.close();
    }}>
      <div className="dialog-head"><strong id="guide-title">{footer.credits}</strong>
        <button type="button" onClick={() => guide.current?.close()}>{footer.dismiss} ×</button></div>
      <div className="paper">{footer.sourceSections.map(group =>
        <section key={group.title}><h3>{group.title}</h3><p>{group.text}</p>
          {"links" in group && <div className="links">{group.links.map(l => <a key={l.href} href={l.href} target="_blank" rel="noreferrer">{l.label} ↗</a>)}</div>}
        </section>)}</div>
    </dialog>
  </>;
}
