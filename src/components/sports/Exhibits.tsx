import { ArrowUpRight, Power } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { hobbyStories as stories } from "../../data/hobbyStories";
import "../../styles/sports.css";
import { reelChanger } from "./reelChanger";
import "../../styles/reel-changer.css";

type Props = {
  phone: boolean;
  preview: string | null;
  onPreview: (sport: string) => void;
  onEnter: (event: MouseEvent<HTMLAnchorElement>) => void;
};

export function Exhibits({ phone, preview, onPreview, onEnter }: Props) {
  const room = useRef<HTMLDivElement>(null);
  const incoming = useRef<HTMLImageElement>(null);
  const mechanism = useRef<HTMLCanvasElement>(null);
  const transport = useRef<ReturnType<typeof reelChanger>>();
  const [threading, setThreading] = useState(false);
  const [entered, setEntered] = useState(false);
  const [running, setRunning] = useState(false);
  const [showing, setShowing] = useState("");
  const [closed, setClosed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [advance, setAdvance] = useState(0);
  const switchedAt = useRef(-Infinity);
  const reel = stories.findIndex(item => item.id === preview);
  const chosen = stories[reel];

  function project(id: string) {
    if (preview === id) return;
    if (phone) {
      switchedAt.current = performance.now();
      setAdvance(turn => turn + 1);
    }
    transport.current?.select(stories.findIndex(item => item.id === id));
    onPreview(id);
  }

  useLayoutEffect(() => {
    if (!entered || !mechanism.current || !room.current) return;
    const changer = reelChanger(mechanism.current, room.current, busy => {
      setThreading(busy);
      if (!busy) setAdvance(turn => turn + 1);
    });
    transport.current = changer;
    return () => {
      changer.dispose();
      transport.current = undefined;
    };
  }, [entered]);

  // A direct story link or a selection made inside the reader is already loaded.
  useLayoutEffect(() => {
    transport.current?.sync(stories.findIndex(item => item.id === preview));
  }, [entered, preview]);

  useEffect(() => {
    // Observe the chapter in document space, not its pinned, moving contents.
    const target = phone ? room.current! : room.current!.closest("#sports")!;
    // Preload only the machine as a phone approaches the theatre. The motor
    // has a separate, strict viewport boundary and the prints wait for a tap.
    const nearby = phone && new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      setEntered(true);
      observer.disconnect();
    }, { rootMargin: "280px 0px" });
    if (nearby) nearby.observe(target);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setEntered(true);
      setRunning(entry.isIntersecting);
    });
    observer.observe(target);
    return () => {
      if (nearby) nearby.disconnect();
      observer.disconnect();
    };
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
      if (cancelled || threading) return;
      const instant = !phone || !showing || room.current?.closest(".sport-stage")?.querySelector("dialog[open]")
        || matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (instant) return expose(false);
      setClosed(true);
      timer = window.setTimeout(() => expose(false), 125);
    }, () => {
      if (!cancelled && !threading) expose(true); // The detail link still works without a print.
    });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      setClosed(false);
    };
  }, [entered, preview, showing, phone, threading]);

  const ready = !!chosen && !threading && preview === showing;
  const lit = ready || (phone && !!showing);
  const loading = threading || (phone && !!chosen && !ready);
  const choices = <div className="sport-choices" role="group" aria-label={phone ? "Choose a sport" : "Choose a sport to project"}>
    {stories.map((item, index) => (
      <button type="button" key={item.id} className="sport-item" data-sport={item.id} data-row={index}
        aria-pressed={item.id === preview} aria-controls="sports-screen"
        onClick={() => project(item.id)}>
        <span className="booth-key"><span aria-hidden="true">0{index + 1}</span>{item.label}</span>
      </button>
    ))}
  </div>;

  return <>
    <div className="sport-gallery" ref={room} data-running={running}
      data-powered={lit} data-exposed={!!showing && lit} data-loading={loading}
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
            <canvas ref={mechanism} className="reel-changer" width={1254} height={1254} aria-hidden="true" />
            <div className="changer-label" aria-hidden="true">{!chosen ? "Select a reel" : !lit ? "Loading" : "Now showing"}</div>
          </>}
          {choices}
        </div>}
        <div className="booth-frame">
          {!chosen ? <button id="sports-screen" className="projection booth-start" type="button"
            aria-label="Start the projector with Skeet Shooting" onClick={() => project(stories[0].id)}>
            <span><Power aria-hidden="true" strokeWidth={1.5}/>Start the projector</span>
          </button> :
          <a id="sports-screen" className="projection" href={ready ? "#sports/" + chosen.id : undefined}
            aria-label={"View story: " + chosen.label} aria-haspopup="dialog"
            aria-busy={!ready}
            onClick={event => {
              // The screen changes from switch to link under the same thumb.
              // A second tap on the switch must not also launch the reader.
              if (!ready || (phone && event.detail && performance.now() - switchedAt.current < 300)) {
                event.preventDefault();
                return;
              }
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
            {!ready && <span role="status" className={phone && !showing ? "projection-loading" : "sr-only"}>Loading {chosen.label} reel…</span>}
            <span className="booth-open" aria-hidden="true">View story <ArrowUpRight size={16} /></span>
          </a>}
          {phone ? <i className="pocket-roller" aria-hidden="true" /> :
            <div className="epilogue-screen" aria-hidden="true" />}
        </div>
        {phone && <div className="pocket-console">
          {entered && <div className="pocket-light" aria-hidden="true"><div className="booth-air" /></div>}
          <div className="pocket-projector" aria-hidden="true">
            {entered && <>
              <div className="booth-machine">
                <div className="booth-reel supply"><span><i /></span></div>
                <div className="booth-reel takeup"><span><i /></span></div>
                <span className="booth-feed" />
                <div className="pocket-counter">
                  <div style={{ transform: "translateY(" + -100 * (reel + 1) + "%)" }}>
                    <span>—</span>
                    {stories.map((item, i) => <span key={item.id}>0{i + 1}</span>)}
                  </div>
                </div>
              </div>
              <i className="pocket-prism" />
            </>}
          </div>
          {choices}
        </div>}
      </div>
    </div>
    <p className="sport-invite">
      I’m learning badminton, and tennis is next on my list. If you ever want to play, just let me know.
      <span className="sport-other">I also enjoy photography, gaming and sci-fi movies.</span>
    </p>
  </>;
}
