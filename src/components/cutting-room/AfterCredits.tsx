import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowLeftRight, ChevronLeft, ChevronRight, Clapperboard, Expand, Glasses, Images, Pause, Play, Plus, RotateCcw, X } from "lucide-react";
import { siteContent } from "../../config/siteContent";
import { clips, reels, schoolYears } from "./scenes";
import { changeProjection, canThread, type Pull } from "./projection";
import type { ChinaRegionCode } from "../../types/chinaRegion";
import type { USAStateCode } from "../../types/usaState";
import "../../styles/regional-atlas.css";
import "./room.css";

const Experiment=lazy(()=>import("./Experiment"));
const PhotoSheets=lazy(()=>import("./PhotoSheets"));
const China=lazy(()=>import("../journey/china/ChinaRegionalMode"));
const UnitedStates=lazy(()=>import("../journey/usa/USARegionalMode"));
const image=(id:string)=>"/cutting-room/"+id+".webp";
const counter=(n:number)=>String(n).padStart(2,"0");
const welcome = -1;
const cycle = (n:number) => n < welcome ? reels.length - 1 : n >= reels.length ? welcome : n;

function Screening({id}:{id:string}) {
  const video=useRef<HTMLVideoElement>(null);
  const [phase,setPhase]=useState<"still"|"playing"|"ended">("still");
  const [time,setTime]=useState(0);
  function toggle(){
    const v=video.current;
    if(!v)return;
    if(!v.paused) v.pause();
    else void v.play().catch(()=>setPhase("still"));
  }
  return <div className="screening" data-clip={id}>
    <video ref={video} muted playsInline preload="none" poster={image(id)} src={"/cutting-room/"+id+".mp4"}
      onPlay={()=>setPhase("playing")} onPause={()=>setPhase("still")} onEnded={()=>setPhase("ended")}
      onTimeUpdate={e=>setTime(e.currentTarget.currentTime/(e.currentTarget.duration||1))} />
    <button className="edit-play" type="button" data-phase={phase} onClick={toggle}>
      <span>{phase==="playing"?<Pause size={15}/>:phase==="ended"?<RotateCcw size={15}/>:<Play size={15} fill="currentColor"/>}
      {phase==="playing"?"Pause":phase==="ended"?"Replay":"Play cut"}</span>
    </button>
    <div className="edit-progress" style={{transform:"scaleX("+time+")"}} />
  </div>;
}

function Compare(){
  const [pos,move]=useState(50);
  return <div className="edit-compare">
    <img alt="Robot with the emerald lenses" src={image("emerald")}/>
    <img alt="Earlier round camera lenses" src={image("round")} style={{clipPath:"inset(0 "+(100-pos)+"% 0 0)"}}/>
    <span className="edit-split" style={{left:pos+"%"}}><ArrowLeftRight size={18}/></span>
    <div><span>Original</span><span>Now</span></div>
    <input type="range" min={0} max={100} value={pos} aria-label="Slide to compare the original and current robot"
      onChange={e=>move(e.currentTarget.valueAsNumber)}/>
  </div>;
}

const mountainFrames=[
  ["lake","Königssee, Germany","Low clouds over steep cliffs and green water","50% 94%"],
  ["river","Kanas, China","Forested slopes by turquoise water","50% 39%"],
  ["moraine","Moraine Lake, Canada","Rocky cliffs above an alpine lake","100% 20%"],
  ["yosemite","Yosemite, USA","A granite wall reflected in a river","50% 54%"],
] as const;

function ArchiveImage({id,label}:{id:string;label:string}) {
  if(id!=="distance" && id!=="reveal") return <img draggable={false} src={image(id)} alt={label}/>;
  return <span className="edit-pairs" data-labeled={id==="reveal"}>
    {mountainFrames.map(([source,place,description,focus])=>
      <span key={source}>
        <img src={image("distance/"+source)} draggable={false} alt={description} style={{objectPosition:focus}}/>
        {id==="reveal" && <span>{place}</span>}
      </span>
    )}
  </span>;
}

function RegionalCut({country}:{country:"china-map"|"us-map"}) {
  const [region,pickRegion]=useState<ChinaRegionCode|null>(null);
  const [state,pickState]=useState<USAStateCode|null>(null);
  const [expanded,expand]=useState(false);
  const full=useRef<HTMLDialogElement>(null);
  const label=country==="china-map" ? "China" : "United States";
  const map=<div className="edit-atlas">
    <Suspense fallback={<span role="status">Loading map…</span>}>
      {country==="china-map"
        ? <China selectedRegionCode={region} onSelectRegion={pickRegion}/>
        : <UnitedStates selectedStateCode={state} onSelectState={pickState}/>}
    </Suspense>
  </div>;
  return <>
    {map}
    <button type="button" className="edit-enlarge" aria-label={"Enlarge "+label+" map"}
      onClick={()=>{expand(true);full.current?.showModal();}}><Expand size={17}/></button>
    <dialog className="edit-full edit-atlas-full" aria-label={label+" map and places visited"} ref={full}
      onClose={()=>expand(false)} onKeyDown={e=>e.stopPropagation()}
      onClick={e=>{if(e.target===e.currentTarget)full.current?.close();}}>
      {expanded && map}
      <button type="button" className="edit-x" aria-label="Close map" onClick={()=>full.current?.close()}><X size={20}/></button>
    </dialog>
  </>;
}

function Still({id,label}:{id:string;label:string}) {
  const full=useRef<HTMLDialogElement>(null);
  return <>
    <button className="edit-still" type="button" aria-label={"Enlarge "+label} onClick={()=>full.current?.showModal()}>
      <ArchiveImage id={id} label={label}/>
      <Expand size={17}/>
    </button>
    <dialog ref={full} className="edit-full" aria-label={label}
      onKeyDown={e=>e.stopPropagation()} onClick={()=>full.current?.close()}>
      <ArchiveImage id={id} label={label}/>
      <button className="edit-x" type="button" aria-label="Close image"><X size={20}/></button>
    </dialog>
  </>;
}

// Use the real contact sheet as the film. Match the shorelines through
// the cuts, then pull back to exactly the same four frames before naming them.
function MountainSequence({sheet,revealed,show}:{sheet:()=>HTMLElement;revealed:boolean;show:(version:number)=>void}) {
  const player=useRef<Animation>();
  const [mode,change]=useState<"ready"|"playing"|"paused">("ready");
  useLayoutEffect(()=>()=>player.current?.cancel(),[]);
  useLayoutEffect(()=>{
    if(revealed && player.current) {
      player.current.cancel();
      player.current=undefined;
      change("ready");
    }
  },[revealed]);
  function toggle(){
    if(player.current){
      if(mode==="playing") {player.current.pause();change("paused");}
      else {player.current.play();change("playing");}
      return;
    }
    show(0);
    const film=sheet();
    const reduce=matchMedia("(prefers-reduced-motion:reduce)").matches;
    const cut=Array.from(film.children,el=>{
      const {offsetLeft:x,offsetTop:y,offsetWidth:w,offsetHeight:h}=el as HTMLElement;
      const scale=Math.max(film.clientWidth/w,film.clientHeight/h);
      return "scale("+scale+") translate("+(-x)+"px,"+(-y)+"px)";
    });
    const focus="cubic-bezier(.45,0,.22,1)";
    const hold="steps(1,end)";
    const clip=film.animate([
      {transform:"none",offset:0,easing:reduce?hold:focus},
      {transform:cut[0],offset:.12,easing:hold},
      {transform:cut[1],offset:.31,easing:hold},
      {transform:cut[2],offset:.50,easing:hold},
      {transform:cut[3],offset:.69,easing:hold},
      {transform:cut[3],offset:.87,easing:reduce?hold:focus},
      {transform:"none",offset:1},
    ],{duration:5000});
    player.current=clip;
    change("playing");
    clip.onfinish=()=>{player.current=undefined;change("ready");show(1);};
  }
  return <button type="button" className="edit-match" onClick={toggle}>
    {mode==="playing"?<Pause size={13}/>:<Play size={13}/>}
    {mode==="playing"?"Pause":mode==="paused"?"Resume":"Play sequence"}
  </button>;
}

function SchoolYears(){
  return <div className="edit-grades">
    <div className="edit-grades-line" role="img" aria-label={"Grades "+schoolYears.join(" to ")}>
      {schoolYears.map((year,i)=>
        <span key={year} data-jump={year===12} style={{animationDelay:i*240+"ms"}}>
          {year===12 ?
            <svg viewBox="0 0 48 32" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 29 C5 1 39 1 46 29 M36 23 L46 29 L47 18"/>
            </svg> :
            i>0 && <ArrowRight/>}
          {year==="UCSD" ? <small>{year}</small> : year}
        </span>
      )}
    </div>
    <p>A real-life <i>jump cut.</i></p>
  </div>;
}

function Scene({index}:{index:number}){
  const chapter=reels[index];
  const [active,setActive]=useState(0);
  const [version,setVersion]=useState(0);
  const note=chapter.notes[active];
  const [id,label]=note.shots[version];
  const bay=useRef<HTMLDivElement>(null);
  function read(i:number){
    if(i===active) return;
    setActive(i);
    setVersion(0);
    if(bay.current && matchMedia("(max-width:900px)").matches){
      bay.current.closest("dialog")?.scrollTo({top:0,behavior:"instant"});
    }
  }
  return <div className="edit-main">
    <div className="edit-bay" ref={bay}>
      <div className="edit-screen">
        <div className="edit-exposure" key={id==="reveal"?"distance":id}>
          {id==="school-years" ? <SchoolYears/> :
            id==="china-map"||id==="us-map" ? <RegionalCut country={id}/> :
            clips.has(id) ? <Screening id={id}/> : id==="wipe" ? <Compare/> :
            <Still id={id} label={label+" · "+chapter.subject}/>}
        </div>
      </div>
      <div className="edit-takes" role="group" aria-label="Footage for this note">
        {(id==="distance"||id==="reveal") && <MountainSequence revealed={id==="reveal"}
          sheet={()=>bay.current!.querySelector(".edit-still .edit-pairs")!} show={setVersion}/>}
        {note.shots.length===1 ? <span>{label}</span> :
          note.shots.map(([key,name],i)=>
            <button type="button" key={key} aria-pressed={i===version} onClick={()=>setVersion(i)}>{name}</button>)}
      </div>
    </div>
    <article className="edit-copy">
      <span className="edit-micro">{chapter.marker}</span>
      <h2 aria-live="polite">{chapter.subject}<i>.</i></h2>
      {chapter.notes.map((entry,i)=>
        <div className="edit-note" key={entry.title}>
          {chapter.notes.length === 1 ? <h3>{entry.title}</h3> :
          <button type="button" aria-expanded={i===active} aria-controls={"note-"+i} aria-disabled={i===active}
            onClick={()=>read(i)}>
            <small>{counter(i+1)}</small>{entry.title}
            {i!==active && <Plus size={16}/>}
          </button>}
          <p id={"note-"+i} hidden={i!==active} aria-live="polite">
            {id==="reveal" && entry.reveal ? entry.reveal : entry.text}
          </p>
        </div>)}
      {index===0 && <a className="edit-photos" aria-haspopup="dialog" href="#behind-the-scenes/photos">
        <Images size={18}/> Browse the opening album <ArrowRight size={17}/>
      </a>}
    </article>
  </div>;
}

function Welcome({start}:{start:()=>void}){
  return <section className="edit-welcome" aria-labelledby="welcome-title">
    <div className="booth-device" aria-hidden="true">
      <div className="booth-machine">
        <div className="booth-reel supply"><span><i /></span></div>
        <div className="booth-reel takeup"><span><i /></span></div>
        <span className="booth-feed" />
        <div className="edit-engraving">E</div>
      </div>
      <div className="edit-gate"><i/></div>
      <div className="booth-beam"><div className="booth-air" /></div>
    </div>
    <div className="edit-letter">
      <h2 id="welcome-title">I’m glad you<br/>found <i>this.</i></h2>
      <p>I had a feeling someone might be curious about how I designed this site. So I saved a few early cuts and the stories behind them.</p>
      <button type="button" onClick={start}>Start with the opening <ArrowRight size={17}/></button>
    </div>
  </section>;
}

function CuttingRoom({index,select}:{index:number;select:(n:number)=>void}){
  const track=useRef<HTMLDivElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const pull=useRef<Pull>();
  const [settled,setSettled]=useState(index);
  const showing=index===welcome ? settled : index;
  useLayoutEffect(()=>{
    const rail=track.current!;
    const frame=rail.children[Math.max(index,0)] as HTMLElement;
    const center=(animate:boolean)=>rail.scrollTo({
      left:frame.offsetLeft+(frame.clientWidth-rail.clientWidth)/2,
      behavior:animate && !matchMedia("(prefers-reduced-motion: reduce)").matches?"smooth":"instant",
    });
    center(true);
    const onResize=()=>center(false);
    window.addEventListener("resize",onResize);
    return ()=>window.removeEventListener("resize",onResize);
  },[index]);
  useLayoutEffect(()=>{
    if (index===settled) return;
    const frame=track.current!.children[showing] as HTMLElement;
    const drag=pull.current;
    return changeProjection(stage.current!,frame,index,settled,()=>setSettled(index),
      drag?.frame===frame && drag.distance>6 ? drag : undefined);
  },[index,settled,showing]);
  return <div className="edit-room">
    <div className="edit-stage" ref={stage}>
      {(index===welcome || settled===welcome) && <Welcome start={()=>select(0)}/>}
      {showing!==welcome && <Scene key={showing} index={showing}/>}
    </div>
    <div className="edit-timeline" role="group" aria-label="Behind the scenes chapters">
      <button type="button" className="edit-arrow" aria-label={index===0?"Back to the projector":"Previous chapter"} onClick={()=>select(cycle(index-1))}><ChevronLeft/></button>
      <div className="edit-film"><div className="edit-rail" ref={track}>
        {reels.map((item,i)=><button key={item.subject} type="button" aria-pressed={index===i} onClick={()=>select(i)}
          onPointerDown={e=>{
            if(index!==welcome || settled!==welcome || e.pointerType!=="mouse" || e.button!==0 || !canThread().matches) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            pull.current={frame:e.currentTarget,base:e.clientY,distance:0,held:true};
          }}
          onPointerMove={e=>{
            const drag=pull.current;
            if(!drag || drag.frame!==e.currentTarget || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            drag.distance=Math.max(0,drag.base-e.clientY);
            if(drag.distance>6 && index===welcome) select(i);
          }}
          onLostPointerCapture={()=>{
            if(pull.current) pull.current.held=false;
            pull.current=undefined;
          }}>
          <img draggable={false} loading="lazy" src={"/cutting-room/thumbs/"+item.cover+".webp"} alt=""/>
          <span><small>{counter(i+1)}</small>{item.subject}</span>
        </button>)}
      </div></div>
      <button type="button" className="edit-arrow" aria-label={index===reels.length-1?"Return to the projector":"Next chapter"} onClick={()=>select(cycle(index+1))}><ChevronRight/></button>
    </div>
  </div>;
}

export default function AfterCredits({mode}:{mode:"archive"|"experiment"|"photos"}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [index,select]=useState(mode==="photos"?0:welcome);
  const lab=mode==="experiment";
  const title=lab?siteContent.footer.experimentTitle:"Behind the scenes";
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    el.focus({preventScroll:true});
    return ()=>el.close();
  },[]);
  useEffect(()=>{
    const el=dialog.current!;
    el.scrollTop=0;
    if(!el.contains(document.activeElement)) el.focus({preventScroll:true});
    const old=document.title;
    document.title=title+" — Qifeng Liang";
    return ()=>{document.title=old;};
  },[title,index]);
  return <dialog className="cutting-room" data-mode={lab?"experiment":"archive"} ref={dialog} aria-label={title}
    onCancel={e=>{if(e.target===e.currentTarget){e.preventDefault();location.hash="contact";}}}
    onKeyDown={e=>{
      if (lab||mode==="photos"||e.target instanceof HTMLInputElement||e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
        e.preventDefault();
        select(cycle(index+(e.key==="ArrowRight"?1:-1)));
      }
    }}>
    <div className="edit-shell">
      <div className="edit-bar">
        {lab?<a className="edit-back" href="#behind-the-scenes"><ArrowLeft size={17}/>Behind the scenes</a>:
        <button type="button" className="edit-brand" aria-label="Behind the scenes — return to the projector"
          disabled={index===welcome} onClick={()=>select(welcome)}>
          <Clapperboard size={22}/> <span>Behind the <i>scenes.</i></span>
        </button>}
        {!lab&&<a className="edit-switch" href="#two-worlds"><Glasses size={21}/> <span>{siteContent.footer.experimentTitle}</span><ArrowRight size={16}/></a>}
        <button type="button" aria-label="Close and return to the epilogue" className="edit-x" onClick={()=>location.hash="contact"}><X size={21}/></button>
      </div>
      {lab ? <Suspense fallback={<div className="lab-status">Focusing…</div>}><Experiment/></Suspense>:
        <CuttingRoom index={index} select={select}/>}
    </div>
    {mode==="photos" && <Suspense fallback={null}><PhotoSheets/></Suspense>}
  </dialog>;
}
