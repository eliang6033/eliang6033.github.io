import { ArrowLeft, ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { sheets, type Print } from "./printIndex";
import "./prints.css";

const prints = sheets.flatMap((sheet, page) => sheet.map(shot => ({ shot, page })));
const columns = 7;
// Bump when the sheet layout or numbered photos change; old prints may still be cached.
const printUrl = (id: string) => `/cutting-room/prints/${id}.webp?v=2`;
const frameNo = (n: number) => String(n + 1).padStart(2, "0");
const wrap = (n: number, length: number) => (n + length) % length;

function Negative({ shot, index, rows, open }: { shot: Print; index: number; rows: number; open: () => void }) {
  const [title, location, aspect, focus = 50, size] = shot;
  const crop = {
    "--aspect": aspect, "--focus": focus + "%",
    backgroundSize: columns * 100 + "% " + rows * 100 + "%",
    backgroundPosition: (index % columns) * 100 / (columns - 1) + "% " +
      Math.floor(index / columns) * 100 / Math.max(rows - 1, 1) + "%",
  } as CSSProperties;
  return <button type="button" className="print-cell" data-size={size} onClick={open}
    aria-label={location ? title + ", " + location : title}>
    <span className="print-art" style={crop}/>
    <span className="print-caption">{title}{location && <small>{location}</small>}</span>
    <ZoomIn aria-hidden="true" size={19}/>
  </button>;
}

function Enlargement({ number }: { number: number }) {
  const [title, location] = prints[number].shot;
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  return <figure className="print-enlargement">
    <div>
      {phase !== "ready" && <span role="status">{phase === "error" ? "Couldn’t load this photo." : "Loading…"}</span>}
      <img src={printUrl(frameNo(number))} alt={title} decoding="async"
        onLoad={() => setPhase("ready")} onError={() => setPhase("error")} hidden={phase !== "ready"}/>
    </div>
    <figcaption aria-live="polite">{title}{location && <small>{location}</small>}</figcaption>
  </figure>;
}

export default function PhotoSheets() {
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const lastPrint = useRef<number | null>(null);
  const [page, setPage] = useState(0);
  const [selected, select] = useState<number | null>(null);
  const offset = prints.findIndex(print => print.page === page);
  const rows = Math.ceil(sheets[page].length / columns);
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
      setPage(prints[selected].page);
      select(null);
    }
  }

  const unit = zoomed ? "photo" : "sheet";
  return <dialog className="print-desk" aria-label="The opening album" ref={dialog}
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
            <p>I asked an LLM to pick a visually diverse set of travel photos from my computer.</p>
          </div>}
        <div className="print-pager">
          <button type="button" aria-label={"Previous " + unit} onClick={() => step(-1)}><ChevronLeft size={21}/></button>
          <span aria-live="polite">{selected === null ? <>Sheet {page+1} <b>/</b> {sheets.length}</>
            : <>{frameNo(selected)} <b>/</b> {prints.length}</>}</span>
          <button type="button" aria-label={"Next " + unit} onClick={() => step(1)}><ChevronRight size={21}/></button>
        </div>
        <button type="button" className="edit-x" aria-label="Return to Opening" onClick={() => location.hash = "behind-the-scenes"}><X size={20}/></button>
      </div>
      <div className="print-scroll" data-layout={rows === 2 ? "large" : undefined} ref={grid} hidden={zoomed}
        style={{"--stock":`url("${printUrl("roll-" + (page+1))}")`} as CSSProperties}>
        {sheets[page].map((shot, i) => <Negative key={i + offset} shot={shot} index={i} rows={rows} open={() => select(offset + i)}/>)}
      </div>
      {selected === null ? <div className="print-foot">
        <span>{frameNo(offset)} – {frameNo(offset+sheets[page].length-1)} &nbsp; / &nbsp; {prints.length}</span>
        <span><ZoomIn size={15}/> Select a photo to enlarge</span>
      </div> : <Enlargement key={selected} number={selected}/>}
    </div>
  </dialog>;
}
