import { ArrowLeft, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { hobbyStories as stories } from "../data/hobbyStories";
import { Exhibits } from "./sports/Exhibits";
import { matchCut } from "./sports/matchCut";
import "../styles/hobby-stories.css";
import "../styles/phone-sports.css";

const link = (id: string) => "#sports/" + id;

export function HobbyStories({ phone = false }: { phone?: boolean }) {
  const [active, setActive] = useState(-1);
  // A deep link selects its print on arrival. Otherwise wait for the viewer.
  const [preview, setPreview] = useState<string | null>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const source = useRef<HTMLElement>();
  const cut = useRef<{ cancel: () => void; reverse?: (close: () => void) => void }>();
  const returning = useRef(false);

  useEffect(() => {
    const sync = () => {
      const index = stories.findIndex(item => link(item.id) === location.hash.replace("#hobbies/", "#sports/"));
      setActive(index);
      if (index >= 0) setPreview(stories[index].id);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const open = active !== -1;
  useLayoutEffect(() => {
    if (!open) return;
    const dialog = panel.current!;
    const trigger = source.current;
    source.current = undefined;
    dialog.showModal();
    if (trigger && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialog.dataset.opened = "";
      cut.current = matchCut(dialog, trigger, false, () => { cut.current = undefined; });
    }
    return () => {
      cut.current?.cancel();
      cut.current = undefined;
      returning.current = false;
      dialog.close();
      if (location.hash === "#sports") trigger?.focus({ preventScroll: true });
    };
  }, [open, phone]);

  function choose(i: number) {
    if (returning.current) return;
    const dialog = panel.current!;
    const item = document.querySelector<HTMLElement>('[data-sport="' + stories[active].id + '"]');
    const close = () => {
      history.replaceState(history.state, "", "#sports");
      setActive(-1);
    };
    if (i < 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      returning.current = true;
      if (cut.current?.reverse) {
        cut.current.reverse(close);
      } else if (item && !dialog.scrollTop &&
          dialog.querySelector(".hobby-print img")?.getAttribute("src") === stories[active].photos[0].src) {
        cut.current = matchCut(dialog, item, true, close);
      } else {
        const fade = dialog.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 260, easing: "ease-in-out", fill: "forwards",
        });
        fade.onfinish = close;
        cut.current = { cancel: () => fade.cancel() };
      }
      return;
    }
    cut.current?.cancel();
    cut.current = undefined;
    if (i < 0) { close(); return; }
    if (i !== active) delete dialog.dataset.opened;
    history.replaceState(history.state, "", link(stories[i].id));
    setPreview(stories[i].id);
    setActive(i);
    if (panel.current) panel.current.scrollTop = 0;
  }

  return <>
    <Exhibits key={phone ? "phone" : "desktop"} phone={phone}
      preview={preview} onPreview={setPreview}
      onEnter={event => {
        source.current = event.currentTarget;
        if (!phone) return;
        // A local opening should not send the document back up to the heading.
        event.preventDefault();
        const hash = event.currentTarget.hash;
        history.pushState(history.state, "", hash);
        setActive(stories.findIndex(item => link(item.id) === hash));
      }} />
    {open && <dialog ref={panel} className="hobby-viewer" aria-label="Sports"
      onCancel={event => { event.preventDefault(); choose(-1); }}>
      <div className="hobby-layout">
        <div className="hobby-bar">
          <button type="button" className="hobby-close" onClick={() => choose(-1)}><ArrowLeft size={18} /> Back to Sports</button>
          <div className="hobby-sections" role="group" aria-label="Choose a sport">
            {stories.map((item, i) => <button type="button" key={item.id} aria-pressed={i === active}
              onClick={() => choose(i)}>{item.label}</button>)}
          </div>
        </div>
        <Story key={active} story={stories[active]} onChange={() => {
          if (returning.current) return false;
          if (phone && panel.current) delete panel.current.dataset.opened;
          cut.current?.cancel();
          cut.current = undefined;
          return true;
        }} />
      </div>

    </dialog>}
  </>;
}

function Story({ story, onChange }: { story: typeof stories[number]; onChange: () => boolean }) {
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const swipe = useRef<{ x: number; y: number }>();
  const { photos } = story;
  const photo = photos[index];
  const multiple = photos.length > 1;
  const film = useRef<HTMLVideoElement>(null);
  const [playback, setPlayback] = useState<"still" | "playing" | "paused" | "rewound" | "error">("still");
  const showingClip = playback !== "still" && playback !== "error";

  useEffect(() => {
    const video = film.current;
    return () => { video?.pause(); };
  }, [photo.clip]);

  const move = useCallback((by: number) => {
    if (!multiple || !onChange()) return;
    setPlayback("still");
    setReady(false);
    setFailed(false);
    setIndex(i => (i + by + photos.length) % photos.length);
  }, [multiple, photos.length, onChange]);

  useEffect(() => {
    if (!multiple) return;
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        move(e.key === "ArrowLeft" ? -1 : 1);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [multiple, move]);

  const image = <img key={photo.src + attempt} src={photo.src} alt={photo.alt} draggable={false}
    aria-hidden={showingClip}
    data-loaded={ready} onLoad={() => setReady(true)} onError={() => setFailed(true)} />;

  return <article className="hobby-spread" data-story={story.id} aria-labelledby="hobby-title">
    <div className="hobby-copy" aria-live="polite">
      <p className="hobby-context">{story.context}</p>
      <h2 id="hobby-title">
        {story.title[1] && <>{story.title[0]}{" "}</>}<i>{story.title[1] ?? story.title[0]}</i>
      </h2>
      <p className="hobby-note">{story.text}</p>
      {story.results && <div className="race-print">
        <img src={story.results.src} alt={story.results.alt} width="583" height="244" />
      </div>}
    </div>
    <figure className="hobby-figure">
      <div className="hobby-print" data-crop={photo.crop}
        onTouchStart={e => {
          const p = e.touches[0];
          swipe.current = e.touches.length === 1 ? { x: p.clientX, y: p.clientY } : undefined;
        }}
        onTouchCancel={() => { swipe.current = undefined; }}
        onTouchEnd={e => {
          const start = swipe.current;
          swipe.current = undefined;
          if (!start) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > Math.max(38, Math.abs(dy) * 1.5)) move(dx < 0 ? 1 : -1);
        }}>
        {failed ? <button type="button" onClick={() => { setAttempt(a => a + 1); setFailed(false); }}>
          Photo unavailable · Retry
        </button> : <>
          {!ready && <span role="status">Loading photograph…</span>}
          {photo.clip ? <div className="clip-frame">{image}</div> :
            photo.crop === "interview" ? <div className="interview-frame">{image}</div> : image}
          {photo.clip && <video ref={film} muted playsInline preload="none"
            src={photo.clip.src} aria-label={photo.clip.description} aria-hidden={!showingClip}
            onPlaying={() => setPlayback("playing")}
            onPause={e => { if (!e.currentTarget.ended) setPlayback(p => p === "playing" ? "paused" : p); }}
            onEnded={e => {
              // Keep the film visible at frame zero, not the projector photograph.
              e.currentTarget.currentTime = 0;
              setPlayback("rewound");
            }} onError={() => setPlayback("error")} />}
        </>}
      </div>
      <figcaption>
        {photo.clip && !failed && playback !== "error" ? <div className="clip-controls">
          <button type="button" onClick={() => {
            const video = film.current!;
            if (!video.paused) video.pause();
            else video.play().catch(error => {
              if (error.name !== "AbortError") setPlayback("error");
            });
          }}>{({ still: "Play", playing: "Pause", paused: "Resume", rewound: "Play" })[playback]}</button>
        </div> : <span aria-live="polite">{photo.caption}</span>}
        {multiple && <div className="hobby-controls">
          <button type="button" aria-label="Previous photo" onClick={() => move(-1)}><ArrowLeft size={19} /></button>
          <span>0{index + 1} / 0{photos.length}</span>
          <button type="button" aria-label="Next photo" onClick={() => move(1)}><ArrowRight size={19} /></button>
        </div>}
      </figcaption>
    </figure>
  </article>;
}
