import { useLayoutEffect, useRef } from "react";
import fallbackImage from "../assets/folio/observer-fallback.jpg";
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
        <div className="opening-backdrop" />
        <div className="opening-still"><img src={fallbackImage} alt="" /></div>
        <canvas className="opening-model" aria-hidden="true" hidden />
        <canvas className="opening-glass" role="img" aria-label={copy.scene} />
      </div>
      <div className="opening-controls">
        <button type="button" className="opening-pause" aria-label={copy.pause}>Ⅱ</button>
        <input className="opening-seek" aria-label={copy.progress} type="range" min="0" max="1000" step="1" defaultValue="0" />
        <button type="button" className="opening-skip">{copy.skip} &nbsp;↗</button>
      </div>
    </section>
  );
}
