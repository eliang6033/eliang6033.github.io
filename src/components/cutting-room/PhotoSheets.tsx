import { ArrowLeft, ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { sheets, type Print } from "./printIndex";
import "./prints.css";

const prints = sheets.flat();
const base = "/cutting-room/prints/";
const frameNo = (n: number) => String(n + 1).padStart(2, "0");
const wrap = (n: number, length: number) => (n + length) % length;

function Negative({ shot, index, open }: { shot: Print; index: number; open: () => void }) {
  const [title, country, aspect, focus = 50, size] = shot;
  const crop = {
    "--aspect": aspect, "--focus": focus + "%",
    backgroundPosition: (index % 8) * 100 / 7 + "% " + Math.floor(index / 8) * 25 + "%",
  } as CSSProperties;
  return <button type="button" className="print-cell" data-size={size} onClick={open}
    aria-label={country ? title + ", " + country : title}>
    <span className="print-art" style={crop}/>
    <span className="print-caption">{title}{country && <small>{country}</small>}</span>
    <ZoomIn aria-hidden="true" size={19}/>
  </button>;
}

function Enlargement({ number }: { number: number }) {
  const [title, country] = prints[number];
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  return <figure className="print-enlargement">
    <div>
      {phase !== "ready" && <span role="status">{phase === "error" ? "Couldn’t load this photo." : "Loading…"}</span>}
      <img src={base + frameNo(number) + ".webp"} alt={title} decoding="async"
        onLoad={() => setPhase("ready")} onError={() => setPhase("error")} hidden={phase !== "ready"}/>
    </div>
    <figcaption aria-live="polite">{title}{country && <small>{country}</small>}</figcaption>
  </figure>;
}

export default function PhotoSheets() {
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const lastPrint = useRef<number | null>(null);
  const [page, setPage] = useState(0);
  const [selected, select] = useState<number | null>(null);
  const offset = page === 0 ? 0 : sheets[0].length;
  const zoomed = selected !== null;

  // A direct link mounts both dialogs. Let the archive open in its layout effect first.
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.focus({preventScroll:true});
    return () => el.close();
  }, []);

  useLayoutEffect(() => {
    if (selected !== null) {
      if (lastPrint.current === null) back.current?.focus({preventScroll:true});
      lastPrint.current = selected;
    } else if (lastPrint.current !== null) {
      const cell = grid.current?.children[lastPrint.current - offset] as HTMLElement;
      cell?.focus({preventScroll:true});
      cell?.scrollIntoView({block:"nearest", behavior:"instant"});
      lastPrint.current = null;
    } else {
      grid.current?.scrollTo({top:0, behavior:"instant"});
    }
  }, [selected, offset]);

  function step(delta: number) {
    if (selected === null) setPage(wrap(page + delta, sheets.length));
    else select(wrap(selected + delta, prints.length));
  }

  function dismiss() {
    if (selected === null) location.hash = "behind-the-scenes";
    else {
      setPage(selected < sheets[0].length ? 0 : 1);
      select(null);
    }
  }

  const unit = zoomed ? "photo" : "sheet";
  return <dialog className="print-desk" aria-label="Opening photographs" ref={dialog}
    onCancel={e => {e.preventDefault(); dismiss();}}
    onKeyDown={e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        step(e.key === "ArrowRight" ? 1 : -1);
      }
    }}>
    <div className="print-inner">
      <div className="print-head">
        {zoomed ? <button type="button" ref={back} className="print-back" onClick={dismiss}>
          <ArrowLeft size={18}/>All photos</button> :
          <div className="print-heading">
            <h2>The opening <i>photos.</i></h2>
            <p>I picked these from about 400 photos I collected on trips to 13 countries.{" "}
              <span>The full set would take a while to load, and even longer to scroll through.</span>
            </p>
          </div>}
        <div className="print-pager">
          <button type="button" aria-label={"Previous " + unit} onClick={() => step(-1)}><ChevronLeft size={21}/></button>
          <span aria-live="polite">{selected === null ? <>Sheet {page+1} <b>/</b> {sheets.length}</>
            : <>{frameNo(selected)} <b>/</b> {prints.length}</>}</span>
          <button type="button" aria-label={"Next " + unit} onClick={() => step(1)}><ChevronRight size={21}/></button>
        </div>
        <button type="button" className="edit-x" aria-label="Return to Opening" onClick={() => location.hash = "behind-the-scenes"}><X size={20}/></button>
      </div>
      <div className="print-scroll" ref={grid} hidden={zoomed}
        style={{"--stock":"url(" + base + "roll-" + (page+1) + ".webp)"} as CSSProperties}>
        {sheets[page].map((shot, i) => <Negative key={i + offset} shot={shot} index={i} open={() => select(offset + i)}/>)}
      </div>
      {selected === null ? <div className="print-foot">
        <span>{frameNo(offset)} – {frameNo(offset+sheets[page].length-1)} &nbsp; / &nbsp; {prints.length}</span>
        <span><ZoomIn size={15}/> Select a photo to enlarge</span>
      </div> : <Enlargement key={selected} number={selected}/>}
    </div>
  </dialog>;
}
