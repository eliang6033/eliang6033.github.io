import { ArrowLeft, ArrowRight, ArrowUpRight, CirclePlay } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createOptics } from "./optics";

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
      optics.draw(time/travelMs);
      if (time === goal) setView(goal ? "side" : "front");
      else frame = requestAnimationFrame(render);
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
    target.current = side ? 0 : travelMs;
    setSide(!side);
    schedule.current();
  }

  const showVideos = view === "side" || view === "failed";

  return <div className="view-lab">
    {!showVideos && <div className="lab-heading">
      <p className="edit-micro">Spatial intelligence</p>
      <h2>My <i>glasses.</i></h2>
    </div>}
    {showVideos && <aside className="lab-videos" aria-label="Short introductions on YouTube">
      <p>Three short clips on YouTube</p>
      {clips.map(item => <button key={item.id} type="button" aria-pressed={clip === item}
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
      <canvas ref={surface} role="img" hidden={!!clip || view==="failed"} aria-label={view==="side"
        ? "From the side, the frame and lenses are in pieces at different depths."
        : "A pair of tortoiseshell glasses seen from the front."}/>
      {view==="loading" && <span className="lab-status">Focusing…</span>}
      {!clip && view==="failed" && <p className="lab-status">The 3D view couldn’t load.</p>}
    </div>
    {clip ? <div className="lab-guide">
      <a href={`https://www.youtube.com/watch?v=${clip.id}&t=${clip.start}s`} target="_blank" rel="noopener noreferrer"
         title={clip.source}>Full video on YouTube · {timestamp(clip.start)}–{timestamp(clip.end)} <ArrowUpRight size={15}/></a>
      <button type="button" onClick={() => setClip(null)}><ArrowLeft size={16}/>Back to the demo</button>
    </div> : view!=="failed" && <div className="lab-guide">
      <p aria-live="polite">{view==="side"
        ? "The pieces only line up from the front. Figuring out how far apart they really are is part of spatial intelligence."
        : "If you know the basics of embodied AI, feel free to skip this. If you’re new to it, let’s start with my glasses."}</p>
      <button type="button" disabled={view==="loading"} onClick={changeView}
        onKeyDown={e=>{if (e.repeat && (e.key==="Enter" || e.key===" ")) e.preventDefault();}}>
        {side ? <><ArrowLeft size={16}/>Back to the front</> : <>Look from the side<ArrowRight size={16}/></>}
      </button>
    </div>}
  </div>;
}
