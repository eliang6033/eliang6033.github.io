import { useLayoutEffect, useRef } from "react";
import album from "../assets/folio/contacts.webp";
import { introContent as copy } from "../config/introContent";
import { visitedCountryCodes } from "../data/travel";
import { introLengthSeconds, startOpening } from "./opening/startOpening";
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
        <img hidden className="opening-stock" src={album} alt="" />
        <div className="opening-still"><img alt="" /></div>
        <canvas className="opening-model" aria-hidden="true" hidden />
        <canvas className="opening-glass" role="img" aria-label={copy.scene} />
        <p className="opening-stanza opening-past">{visitedCountryCodes.length} countries <i>so far.</i></p>
        <p className="opening-stanza opening-future">{copy.filmTitle.lead} <i>machines see.</i></p>
        <div className="opening-exposure" aria-hidden="true" />
        <p className="opening-film-title">
          <span className="chapter-marker">{copy.filmTitle.marker}</span>
          {copy.filmTitle.lead} <i>{copy.filmTitle.emphasis}</i>
        </p>
      </div>
      <div className="opening-controls">
        <button type="button" className="opening-toggle">
          <span className="opening-pause">
            <svg viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M5 2.5v11M11 2.5v11" />
            </svg>
            {copy.pause}
          </span>
          <span className="opening-play">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d="M4 2l10 6L4 14Z" />
            </svg>
            {copy.play}
          </span>
        </button>
        <button type="button" className="opening-skip">
          <span>
            <small>{copy.introLength(introLengthSeconds)}</small>{" "}
            {copy.skip}
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3.5 12.5l9-9m-8 .05h8v8" />
            </svg>
          </span>
        </button>
      </div>
    </section>
  );
}
