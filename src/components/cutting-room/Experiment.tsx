import { ArrowLeft, ArrowRight, ArrowUpRight, CirclePlay } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createOptics, sideView } from "./optics";

const travelMs = 2050;

const clips = [
  {
    id: "y8NtMZ7VGmU", start: 319, end: 402,
    topic: "Spatial Intelligence",
    credit: "Fei-Fei Li · TED", source: "With Spatial Intelligence, AI Will Understand the Real World",
  },
  {
    id: "-HzgcbRXUK8", start: 1047, end: 1130,
    topic: "World Models",
    credit: "Demis Hassabis · Lex Fridman Podcast", source: "Lex Fridman Podcast #475 with Demis Hassabis",
  },
  {
    id: "5t1vTLU7s40", start: 930, end: 989,
    topic: "Nonverbal Reasoning",
    credit: "Yann LeCun · Lex Fridman Podcast", source: "Lex Fridman Podcast #416 with Yann LeCun",
  },
];

type Clip = typeof clips[number];

function timestamp(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export default function Experiment() {
  const surface = useRef<HTMLCanvasElement>(null);
  const orbit = useRef({ ...sideView });
  const drag = useRef<{id: number; x: number; y: number} | null>(null);
  const target = useRef(0);
  const schedule = useRef(() => {});
  const [clip, setClip] = useState<Clip | null>(null);
  const [side, setSide] = useState(false);
  const [view, setView] = useState<"loading"|"front"|"side"|"failed">("loading");

  useEffect(() => {
    const canvas = surface.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let optics: ReturnType<typeof createOptics>;
    try {
      optics = createOptics(canvas);
    } catch {
      setView("failed");
      return;
    }
    let time = 0, frame = 0, last = 0;
    function render(now: number) {
      frame = 0;
      const delta = Math.min(120, Math.max(0, now - last));
      last = now;
      const goal = target.current;
      time = reduced.matches ? goal : time + Math.sign(goal-time) * Math.min(Math.abs(goal-time),delta);
      optics.draw(time/travelMs, orbit.current);
      if (time !== goal) {
        frame = requestAnimationFrame(render);
      } else {
        if (!goal) orbit.current = { ...sideView };
        setView(goal ? "side" : "front");
      }
    }
    function request() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(render);
    }
    const observer = new ResizeObserver(request);
    function fail() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      setView("failed");
    }
    schedule.current = request;
    observer.observe(canvas);
    canvas.addEventListener("webglcontextlost",fail);
    request();
    return () => {
      canvas.removeEventListener("webglcontextlost",fail);
      observer.disconnect();
      cancelAnimationFrame(frame);
      optics.dispose();
    };
  }, []);

  function changeView() {
    drag.current = null;
    target.current = side ? 0 : travelMs;
    setSide(!side);
    schedule.current();
  }

  const showVideos = view === "side" || view === "failed";
  const interactive = side && view === "side" && !clip;

  function rotate(dx: number, dy: number) {
    const next = orbit.current.yaw - dx;
    // Wrap the angle so Back takes the short way home, even after several turns.
    orbit.current.yaw = Math.atan2(Math.sin(next), Math.cos(next));
    orbit.current.pitch = Math.max(-1.45, Math.min(1.45, orbit.current.pitch + dy));
    schedule.current();
  }

  return <div className="view-lab">
    {!showVideos && <div className="lab-heading">
      <p className="edit-micro">Spatial intelligence</p>
      <h2>My <i>glasses.</i></h2>
    </div>}
    {showVideos && <aside className="lab-videos" aria-label="Short introductions on YouTube">
      <p>Three short clips on YouTube</p>
      {clips.map(item => <button key={item.id} type="button" aria-pressed={clip === item}
        disabled={view === "side" && !side}
        onClick={() => setClip(clip === item ? null : item)}>
        <CirclePlay aria-hidden="true"/>
        <strong>{item.topic}</strong>
        <span>{timestamp(item.end - item.start)}</span>
        <small>{item.credit}</small>
      </button>)}
    </aside>}
    <div className="lab-stage">
      {clip && <iframe key={clip.id} title={clip.source}
        src={`https://www.youtube-nocookie.com/embed/${clip.id}?start=${clip.start}&end=${clip.end}&autoplay=1&playsinline=1&rel=0`}
        referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/>}
      <canvas ref={surface} hidden={!!clip || view==="failed"}
        role={interactive ? "group" : "img"} tabIndex={interactive ? 0 : undefined}
        aria-label={interactive
          ? "Glasses in pieces at different depths. Drag or use the arrow keys to rotate."
          : "A pair of tortoiseshell glasses seen from the front."}
        onPointerDown={e => {
          if (!interactive || !e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={e => {
          const point = drag.current;
          if (!interactive || point?.id !== e.pointerId) return;
          const {clientWidth, clientHeight} = e.currentTarget;
          rotate((e.clientX - point.x) * 4.2 / clientWidth, (e.clientY - point.y) * 2.2 / clientHeight);
          point.x = e.clientX;
          point.y = e.clientY;
        }}
        onLostPointerCapture={e => {
          if (drag.current?.id === e.pointerId) drag.current = null;
        }}
        onKeyDown={e => {
          if (!interactive || e.altKey || e.ctrlKey || e.metaKey) return;
          const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
          const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
          if (!dx && !dy) return;
          e.preventDefault();
          rotate(dx * Math.PI / 18, dy * Math.PI / 36);
        }}/>
      {view==="loading" && <span className="lab-status">Focusing…</span>}
      {!clip && view==="failed" && <p className="lab-status">The 3D view couldn’t load.</p>}
    </div>
    {clip ? <div className="lab-guide">
      <a href={`https://www.youtube.com/watch?v=${clip.id}&t=${clip.start}s`} target="_blank" rel="noopener noreferrer"
         title={clip.source}>Full video on YouTube · {timestamp(clip.start)}–{timestamp(clip.end)} <ArrowUpRight size={15}/></a>
      <button type="button" onClick={() => setClip(null)}><ArrowLeft size={16}/>Back to the demo</button>
    </div> : view!=="failed" && <div className="lab-guide">
      <p aria-live="polite">{view==="side"
        ? <><span>Drag to rotate.</span> Judging how far apart the pieces are is part of spatial intelligence.</>
        : "If you know the basics of embodied AI, feel free to skip this. If you’re new to it, let’s start with my glasses."}</p>
      <button type="button" disabled={view==="loading"} onClick={changeView}
        onKeyDown={e=>{if (e.repeat && (e.key==="Enter" || e.key===" ")) e.preventDefault();}}>
        {side ? <><ArrowLeft size={16}/>Back to the front</> : <>Look from the side<ArrowRight size={16}/></>}
      </button>
    </div>}
  </div>;
}
