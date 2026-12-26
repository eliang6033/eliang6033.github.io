import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { socialLinks } from "../../config/siteContent";
import { hobbyStories as stories } from "../../data/hobbyStories";
import "../../styles/sports.css";

type Props = {
  preview: string;
  onPreview: (sport: string) => void;
  onEnter: (trigger: HTMLAnchorElement) => void;
};

export function Exhibits({ preview, onPreview, onEnter }: Props) {
  const room = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);
  const [showing, setShowing] = useState("");
  const [last, setLast] = useState("");
  const [requested, setRequested] = useState(preview);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setEntered(true);
      observer.disconnect();
    });
    observer.observe(room.current!.closest("#sports")!);
    return () => observer.disconnect();
  }, []);
  // Do not request a photograph when the pointer merely passes over a title.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setRequested(preview);
      setUnavailable(false);
      if (preview === last) {
        setLast(showing);
        setShowing(preview);
      }
    }, 85);
    return () => clearTimeout(timer);
  }, [preview, last, showing]);

  const projected = stories.find(story => story.id === showing);
  const mail = socialLinks.find(item => item.icon === "email")!;
  const enter = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey)
      onEnter(event.currentTarget);
  };
  return <>
    <div className="sport-gallery" ref={room}>
      <div className="screen-stage">
        <div className="projector" aria-hidden="true">
          <div className="projector-shaft" />
        </div>
        <a className="projection" href={"#sports/"+(showing || preview)}
          aria-label={"Open " + (projected?.label ?? "sports photos")}
          aria-haspopup="dialog" onClick={enter}>
          {entered && stories.filter(item => item.id === requested || item.id === showing || item.id === last)
            .map(({ id, photos }) => (
              <span key={id} className="film-strip" data-subject={id} data-showing={showing === id}>
                <img data-frame={id} src={photos[0].src} alt="" draggable={false} decoding="async"
                  onLoad={() => { if (requested === id) { setLast(showing); setShowing(id); } }}
                  onError={() => { if (requested === id) setUnavailable(true); }} />
              </span>
            ))}
          {!projected && <span className="projection-loading">{unavailable ? "View photographs" : ""}</span>}
          <span className="projector-halo" />
        </a>
      </div>
      <div className="sport-choices" role="group" aria-label="Choose a sport">
        {stories.map(item => <a key={item.id} className="sport-item" data-sport={item.id}
          data-selected={item.id === preview} onClick={enter}
          onPointerEnter={e => { if (e.pointerType === "mouse") onPreview(item.id); }}
          onFocus={e => { if (e.currentTarget.matches(":focus-visible")) onPreview(item.id); }}
          href={"#sports/" + item.id} aria-haspopup="dialog">
          {item.label}<ArrowUpRight aria-hidden="true" size={15} />
        </a>)}
      </div>
    </div>
    <p className="sport-invite">I’m learning badminton, and tennis is next on my list.{" "}
      <a href={mail.href + "?subject=Let%E2%80%99s%20play"} className="line-link">Let’s play <ArrowUpRight size={15} aria-hidden="true" /></a>
    </p>
  </>;
}
