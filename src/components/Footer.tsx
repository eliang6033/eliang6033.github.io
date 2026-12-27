import { Glasses, RotateCcw } from "lucide-react";
import { lazy, Suspense, useRef, useSyncExternalStore } from "react";
import { siteContent, socialLinks } from "../config/siteContent";

const ExperimentDialog = lazy(() => import("./cutting-room/ExperimentDialog"));
const isExperimentOpen = () => location.hash === "#two-worlds";
function subscribe(sync: () => void) {
  window.addEventListener("hashchange", sync);
  return () => window.removeEventListener("hashchange", sync);
}

export function Footer({ onReplay }: { onReplay: () => void }) {
  const showExperiment = useSyncExternalStore(subscribe, isExperimentOpen);
  const guide = useRef<HTMLDialogElement>(null);
  const { hero, footer } = siteContent;
  const [first, preferred, last] = hero.nameParts;
  return <>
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
      <div className="film-extras">
        <button id="replay" type="button" onClick={onReplay}><RotateCcw size={15} />{footer.replay}</button>
        <a href="#two-worlds" aria-haspopup="dialog"><Glasses size={18} />{footer.experimentTitle}</a>
      </div>
      <button className="line-link" type="button" onClick={() => guide.current?.showModal()}>{footer.credits}</button>
    </div>
    {showExperiment && <Suspense fallback={null}><ExperimentDialog /></Suspense>}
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
