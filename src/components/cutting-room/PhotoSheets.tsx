import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, MapPin, X, ZoomIn } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { sheets as openingSheets, type Print } from "./printIndex";
import "./prints.css";

const columns = 7;
// Bump when the sheet layout or numbered photos change; old prints may still be cached.
const printUrl = (id: string) => `/cutting-room/prints/${id}.webp?v=2`;
const frameNo = (n: number) => String(n + 1).padStart(2, "0");
export const archivePhoto = (id: number) => printUrl(String(id).padStart(2, "0"));
const wrap = (n: number, length: number) => (n + length) % length;
const openingStock = (page: number) => printUrl("roll-" + (page + 1));

export interface AtlasView {
  sheets: Print[][];
  imageUrl: (index: number) => string;
  thumbnailUrl: (roll: number) => string | undefined;
  enter: (el: HTMLDialogElement) => () => void;
  leave: (index?: number, title?: string) => void;
  locateLabel: (index: number) => string | null;
}

function cellPosition(index: number, rows: number) {
  return {
    backgroundSize: columns * 100 + "% " + rows * 100 + "%",
    backgroundPosition: (index % columns) * 100 / (columns - 1) + "% " +
      Math.floor(index / columns) * 100 / Math.max(rows - 1, 1) + "%",
  };
}

function Negative({ shot, index, rows, roll, open }: { shot: Print; index: number; rows: number; roll?: number; open: () => void }) {
  const [title, location, aspect, focus = 50, size] = shot;
  const crop = {
    ...(roll !== undefined && { "--stock": `var(--roll-${roll}, none)` }),
    "--aspect": aspect, "--focus": focus + "%",
    ...cellPosition(index, rows),
  } as CSSProperties;
  return <button type="button" className="print-cell" data-size={size} data-roll={roll}
    data-slot={roll !== undefined ? index : undefined} data-rows={roll !== undefined ? rows : undefined} onClick={open}
    aria-label={location ? title + ", " + location : title}>
    <span className="print-art" style={crop}/>
    <span className="print-caption">{title}{location && <small>{location}</small>}</span>
    <ZoomIn aria-hidden="true" size={19}/>
  </button>;
}

function Enlargement({ number, shot, atlas, page, index }: {
  number: number; shot: Print; atlas?: AtlasView; page: number; index: number;
}) {
  const [title, location, aspect] = shot;
  const preview = atlas?.thumbnailUrl(page);
  const locate = atlas?.locateLabel(number);
  const caption = <>{title}{location && <small>{location}</small>}</>;
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  return <figure className="print-enlargement">
    <div>
      {atlas && preview && phase !== "error" && <span className="print-preview" aria-hidden="true" style={{
        ...cellPosition(index, Math.ceil(atlas.sheets[page].length / columns)),
        aspectRatio: aspect, width: `min(100cqw, ${100 * aspect}cqh)`, backgroundImage: `url("${preview}")`,
      }}/>}
      {phase !== "ready" && <span role="status" className={phase === "loading" && preview ? "sr-only" : undefined}>
        {phase === "error" ? "Couldn’t load this photo." : "Loading…"}
      </span>}
      <img src={atlas ? atlas.imageUrl(number) : archivePhoto(number + 1)} alt={title} decoding="async"
        onLoad={() => setPhase("ready")} onError={() => setPhase("error")} hidden={phase !== "ready"}/>
    </div>
    <figcaption aria-live="polite">
      {atlas && locate ? <button type="button" className="print-locate"
        onClick={() => atlas.leave(number, title)}>
        <span>{caption}</span>
        <span><MapPin size={15}/>{locate}<ArrowUpRight size={16}/></span>
      </button> : caption}
    </figcaption>
  </figure>;
}

export default function PhotoSheets({ atlas }: { atlas?: AtlasView }) {
  const sheets = atlas?.sheets ?? openingSheets;
  const prints = useMemo(() => sheets.flatMap((sheet, page) => sheet.map((shot, index) => ({ shot, page, index }))), [sheets]);
  const continuous = !!atlas;
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const lastPrint = useRef<number | null>(null);
  const [page, setPage] = useState(0);
  const [selected, select] = useState<number | null>(null);
  const offset = continuous ? 0 : prints.findIndex(print => print.page === page);
  const rows = Math.ceil(sheets[page].length / columns);
  const zoomed = selected !== null;
  const enter = atlas?.enter;

  // A direct link mounts both dialogs. Let the archive open in its layout effect first.
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.focus({preventScroll:true});
    const cleanup = enter?.(el);
    return () => { cleanup?.(); el.close(); };
  }, [enter]);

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

  function close() {
    if (atlas) atlas.leave();
    else location.hash = "behind-the-scenes";
  }

  function dismiss() {
    if (selected === null) close();
    else {
      if (!continuous) setPage(prints[selected].page);
      select(null);
    }
  }

  const unit = zoomed ? "photo" : "sheet";
  return <dialog className={atlas ? "print-desk atlas-album" : "print-desk"}
    aria-label={atlas ? "Favorite Frames" : "The opening album"} ref={dialog}
    onCancel={e => {e.preventDefault(); if (e.currentTarget.dataset.inFlight !== "close") dismiss();}}
    onKeyDown={e => {
      if (e.currentTarget.hasAttribute("data-in-flight")) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (continuous && !zoomed) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        step(e.key === "ArrowRight" ? 1 : -1);
      }
    }}>
    {atlas && <div className="print-shade" aria-hidden="true"/>}
    <div className="print-inner">
      <div className="print-head">
        {zoomed ? <button type="button" ref={back} className="print-back" onClick={dismiss}>
          <ArrowLeft size={18}/>All photos</button> :
          <div className="print-heading">
            {atlas ? <>
              <h2>My <i>favorite</i> frames.</h2>
              <p>I picked a few of these for the opening.</p>
            </> : <>
              <h2>The opening <i>photos.</i></h2>
              <p>I asked an LLM to pick a visually diverse set of travel photos from my computer.</p>
            </>}
          </div>}
        {(!continuous || zoomed) && <div className="print-pager">
          <button type="button" aria-label={"Previous " + unit} onClick={() => step(-1)}><ChevronLeft size={21}/></button>
          <span aria-live="polite">{selected === null ? <>Sheet {page+1} <b>/</b> {sheets.length}</>
            : <>{frameNo(selected)} <b>/</b> {prints.length}</>}</span>
          <button type="button" aria-label={"Next " + unit} onClick={() => step(1)}><ChevronRight size={21}/></button>
        </div>}
        <button type="button" className="edit-x" aria-label={atlas ? "Close photographs" : "Return to Opening"} onClick={close}>
          {atlas && <span>Close</span>}<X size={20}/></button>
      </div>
      <div className="print-scroll" data-layout={rows === 2 ? "large" : undefined} ref={grid} hidden={zoomed}
        tabIndex={continuous ? 0 : undefined} aria-label={continuous ? "Travel photos" : undefined}
        style={continuous ? undefined : {"--stock":`url("${openingStock(page)}")`} as CSSProperties}>
        {continuous ? prints.map(({ shot, page, index }, i) =>
          <Negative key={i} shot={shot} index={index} rows={Math.ceil(sheets[page].length / columns)}
            roll={page} open={() => select(i)}/>) :
          sheets[page].map((shot, i) => <Negative key={i + offset} shot={shot} index={i} rows={rows} open={() => select(offset + i)}/>)}
      </div>
      {selected === null ? !continuous && <div className="print-foot">
        <span>{frameNo(offset)} – {frameNo(offset+sheets[page].length-1)} &nbsp; / &nbsp; {prints.length}</span>
        <span><ZoomIn size={15}/> Select a photo to enlarge</span>
      </div> : <Enlargement key={selected} number={selected} {...prints[selected]} atlas={atlas}/>}
    </div>
  </dialog>;
}
