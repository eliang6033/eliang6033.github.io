import { ArrowUpRight, Power } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { socialLinks } from "../../config/siteContent";
import { hobbyStories as stories } from "../../data/hobbyStories";
import "../../styles/sports.css";

type Props = {
  phone: boolean;
  preview: string | null;
  onPreview: (sport: string) => void;
  onEnter: (event: MouseEvent<HTMLAnchorElement>) => void;
};

export function Exhibits({ phone, preview, onPreview, onEnter }: Props) {
  const room = useRef<HTMLDivElement>(null);
  const incoming = useRef<HTMLImageElement>(null);
  const screen = useRef<HTMLAnchorElement>(null);
  const focusOnStart = useRef(false);
  const [entered, setEntered] = useState(false);
  const [running, setRunning] = useState(false);
  const [showing, setShowing] = useState("");
  const [closed, setClosed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [advance, setAdvance] = useState(0);
  const mail = socialLinks.find(item => item.icon === "email")!;
  const chosen = stories.find(item => item.id === preview);

  function project(id: string) {
    if (preview === id) return;
    setAdvance(turn => turn + 1);
    onPreview(id);
  }

  useLayoutEffect(() => {
    if (focusOnStart.current) screen.current?.focus({ preventScroll: true });
    focusOnStart.current = false;
  }, [preview]);

  useEffect(() => {
    // Observe the chapter in document space, not its pinned, moving contents.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setEntered(true);
      if (phone && entry.isIntersecting) observer.disconnect();
      setRunning(entry.isIntersecting);
    }, phone ? { rootMargin: "280px 0px" } : undefined);
    observer.observe(phone ? room.current! : room.current!.closest("#sports")!);
    return () => observer.disconnect();
  }, [phone]);

  useEffect(() => {
    const frame = incoming.current;
    if (!frame || !preview || preview === showing) return;
    let cancelled = false;
    let timer: number;
    const expose = (error: boolean) => {
      setShowing(preview);
      setFailed(error);
      setClosed(false);
    };

    // Keep the previous print lit during network/decode time. Only splice under
    // a closed shutter, and discard superseded requests on rapid key presses.
    frame.decode().then(() => {
      if (cancelled) return;
      const instant = !showing || room.current?.closest(".sport-stage")?.querySelector("dialog[open]")
        || matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (instant) return expose(false);
      setClosed(true);
      timer = window.setTimeout(() => expose(false), phone ? 125 : 250);
    }, () => {
      if (!cancelled) expose(true); // The detail link still works without a print.
    });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      setClosed(false);
    };
  }, [entered, preview, showing, phone]);

  const choices = <div className="sport-choices" role="group" aria-label={phone ? "Choose a sport" : "Choose a sport to project"}>
    {stories.map((item, index) => (
      <button type="button" key={item.id} className="sport-item" data-sport={item.id}
        aria-pressed={item.id === preview} aria-controls="sports-screen"
        onClick={() => project(item.id)}>
        <span className="booth-key"><span aria-hidden="true">0{index + 1}</span>{item.label}</span>
      </button>
    ))}
  </div>;

  return <>
    <div className="sport-gallery" ref={room} data-running={running}
      data-powered={!!chosen} data-exposed={!!showing}
      data-closed={closed} data-print={showing || preview}
      style={{ "--advance": advance } as CSSProperties}>
      <div className="screen-stage">
        {!phone && <div className="booth-device">
          {entered && <>
            <div className="booth-machine" aria-hidden="true">
              <div className="booth-reel supply"><span><i /></span></div>
              <div className="booth-reel takeup"><span><i /></span></div>
              <span className="booth-feed" />
            </div>
            <div className="booth-beam" aria-hidden="true">
              <div className="booth-air" />
            </div>
          </>}
          {choices}
        </div>}
        <div className="booth-frame">
          {!chosen ? <button id="sports-screen" className="projection booth-start" type="button"
            onClick={event => {
              focusOnStart.current = event.detail === 0;
              project(stories[0].id);
            }}>
            <span className="booth-switch">
              <Power aria-hidden="true" strokeWidth={1.25} />
              Start projector
            </span>
          </button> :
          <a ref={screen} id="sports-screen" className="projection" href={"#sports/" + chosen.id}
            aria-label={"View story: " + chosen.label} aria-haspopup="dialog"
            aria-busy={preview !== showing}
            onClick={event => {
              if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey)
                onEnter(event);
            }}>
            <span className="booth-emulsion">
              {entered && stories.filter(item => item.id === preview || item.id === showing)
                .map(({ id, photos }) => (
                  <span className="film-strip" key={id} data-subject={id} data-showing={showing === id}
                    hidden={showing !== id || failed}>
                    <img ref={preview === id ? incoming : undefined} data-frame={id}
                      src={photos[0].src} alt="" draggable={false} decoding="async" />
                  </span>
                ))}
              {failed && <span className="projection-loading">View photographs</span>}
            </span>
            <span className="projector-halo" />
            {!showing && <span role="status" className="projection-loading">Loading photograph…</span>}
            <span className="booth-open" aria-hidden="true">View story <ArrowUpRight size={16} /></span>
          </a>}
          {!phone && <div className="epilogue-screen" aria-hidden="true" />}
        </div>
        {phone && choices}
      </div>
    </div>
    <p className="sport-invite">I’m learning badminton, and tennis is next on my list.{" "}
      <a href={mail.href + "?subject=Let%E2%80%99s%20play"} className="line-link">Let’s play <ArrowUpRight size={15} aria-hidden="true" /></a>
      <span className="sport-other">I also enjoy photography, gaming and sci-fi movies.</span>
    </p>
  </>;
}
