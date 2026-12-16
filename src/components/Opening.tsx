import { useLayoutEffect, useRef } from "react";
import valley from "../assets/folio/valley-wide.webp";
import valleyTall from "../assets/folio/valley-tall.webp";
import valleyPortrait from "../assets/folio/valley-tall.avif";
import valleyWide from "../assets/folio/valley-wide.avif";
import valley5k from "../assets/folio/valley-5k.avif";
import valleyMax from "../assets/folio/valley-max.avif";
import { introContent as copy } from "../config/introContent";
import { startOpening } from "./opening/startOpening";
import "../styles/opening.css";

export default function Opening({ onClose }: { onClose: () => void }) {
  const stage = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; }, [onClose]);
  useLayoutEffect(() => {
    if (!stage.current) return;
    return startOpening(stage.current, () => close.current());
  }, []);

  return (
    <section id="opening" ref={stage} role="dialog" aria-modal="true" aria-label={copy.title} tabIndex={-1}>
      <div className="opening-scene">
        <picture>
          <source media="(max-aspect-ratio: 3/4)" type="image/avif" srcSet={valleyPortrait} />
          <source media="(max-aspect-ratio: 3/4)" srcSet={valleyTall} />
          <source
            type="image/avif"
            srcSet={`${valleyWide} 3344w, ${valley5k} 5016w, ${valleyMax} 6688w`}
            sizes="(min-aspect-ratio: 16/9) 100vw, 178vh"
          />
          <img className="opening-backdrop" src={valley} alt="" />
        </picture>
        <div className="opening-still"><img alt="" /></div>
        <canvas className="opening-model" aria-hidden="true" hidden />
        <canvas className="opening-glass" role="img" aria-label={copy.scene} />
        <div className="opening-location">
          <div className="opening-caption">
            <div lang="de">{copy.location.name}</div>
            <div>{copy.location.region}</div>
            <time dateTime={copy.location.date}>{copy.location.month}</time>
          </div>
        </div>
        <div className="opening-exposure" aria-hidden="true" />
        <p className="opening-film-title">{copy.filmTitle.lead} <i>{copy.filmTitle.emphasis}</i></p>
      </div>
      <button type="button" className="opening-skip" hidden>
        <span>
          {copy.skip}
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3.5 12.5l9-9m-8 .05h8v8" />
          </svg>
          <i aria-hidden="true" />
        </span>
      </button>
      <div className="opening-controls">
        <button type="button" className="opening-pause" aria-label={copy.pause}>Ⅱ</button>
        <input className="opening-seek" aria-label={copy.progress} type="range" min="0" max="1000" step="1" defaultValue="0" />
      </div>
    </section>
  );
}
