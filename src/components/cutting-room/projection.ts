// The film is just one thumbnail. Bend its emulsion in narrow strips instead
// of repainting the room, and let the brass gate occlude the leading edge.
const ease=(time:number,a:number,b:number)=>{
  const u=Math.min(1,Math.max(0,(time-a)/(b-a)));
  return u*u*(3-2*u);
};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

function printFrame(frame:HTMLElement) {
  const photo=frame.querySelector("img")!;
  const base=document.createElement("canvas");
  base.width=420;
  base.height=276;
  const c=base.getContext("2d");
  if(!c) return;
  const stock=c.createLinearGradient(0,0,420,276);
  ["#26170e","#76441e","#2e1c0d","#4f311b","#1b1109"].forEach((color,i)=>stock.addColorStop(i/4,color));
  c.fillStyle=stock;
  c.fillRect(0,0,420,276);
  c.strokeStyle="#e3b77d";
  c.lineWidth=2;
  c.strokeRect(1,1,418,274);
  for (let i=0;i<10;i++) for(const y of [9,250]){
    c.beginPath();
    c.roundRect(10+i*42,y,21,17,3);
    c.globalCompositeOperation="destination-out";
    c.fill();
    c.globalCompositeOperation="source-over";
    c.strokeStyle="#d4af765a";
    c.stroke();
  }
  c.fillStyle="#0f0e09";
  c.fillRect(7,32,406,212);
  if(photo.naturalWidth) {
    const ratio=Math.max(398/photo.naturalWidth,204/photo.naturalHeight);
    const w=398/ratio,h=204/ratio;
    c.drawImage(photo,(photo.naturalWidth-w)/2,(photo.naturalHeight-h)/2,w,h,11,36,398,204);
  }
  c.strokeStyle="#fce1ae66";
  c.strokeRect(10,35,400,206);
  return base;
}

function liftFilm(stage:HTMLElement,frame:HTMLElement,gate:DOMRect) {
  const start=frame.getBoundingClientRect();
  const stock=printFrame(frame);
  const film=document.createElement("canvas");
  const c=film.getContext("2d");
  if(!stock || !c) return;
  film.width=420;
  film.height=360;
  film.className="edit-print";
  film.setAttribute("aria-hidden","true");
  stage.appendChild(film);
  const fromX=start.left+start.width/2,fromY=start.top+start.height/2;
  const toX=gate.left+gate.width/2;
  const mouth=gate.bottom;
  const finalWidth=gate.width*.91;
  const finalHeight=finalWidth*stock.height/stock.width;
  const back=fromX<toX ? -1 : 1;
  const across=Math.min(1,Math.abs(fromX-toX)/innerWidth);
  const cut=frame.parentElement!.parentElement!;
  cut.style.setProperty("--cut-x",frame.offsetLeft+6+"px");
  cut.style.setProperty("--cut-w",start.width+"px");
  cut.classList.add("edit-cut");
  return {
    pose(ms:number) {
      const lift=ease(ms,0,355);
      const travel=ease(ms,225,1185);
      const bow=Math.sin(travel*Math.PI);
      const feed=ease(ms,1220,1720);
      const flex=Math.sin(Math.PI*ease(ms,0,1200));
      const opacity=ease(ms,0,85);
      frame.style.opacity=String(1-opacity+ease(ms,1590,1990));
      cut.style.setProperty("--gap",String(opacity*(1-ease(ms,1590,1990))));
      film.style.opacity=String(ms>=1720 ? 0 : opacity);
      if(ms>=1720 || opacity===0) return;
      const width=mix(start.width,finalWidth,travel)*(1+.095*flex);
      const height=width*film.height/film.width;
      // Lift out of the strip before moving sideways. Turn the sheet flat
      // over the slot, let it settle, then pull it straight down behind the lip.
      const x=mix(fromX,toX,travel)-bow*innerWidth*(.088-.055*across);
      const y=mix(fromY-start.height*1.34*lift,mouth-finalHeight/2-4,travel)
        -bow*innerHeight*(.055+.105*across)+(finalHeight+9)*feed;
      const turn=back*(lift*(1-travel)*-6-10*bow+6*bow*travel);
      film.style.width=width+"px";
      film.style.height=height+"px";
      film.style.transform="translate3d("+(x-width/2)+"px,"+(y-height/2)+"px,0) perspective(600px) rotate("+turn+"deg) rotateY("+(-24*back*bow)+"deg)";
      film.style.clipPath=ms<1185?"none":"inset(0 0 "+Math.max(0,y+height/2-mouth)+"px)";
      c.clearRect(0,0,film.width,film.height);
      for(let sx=0;sx<420;sx+=6){
        const bend=flex*32*Math.sin(Math.PI*(sx/420+travel*.85));
        c.drawImage(stock,sx,0,6,276,sx,42+bend,6,276);
      }
      const light=c.createLinearGradient(0,0,420,0);
      const specular=mix(.12,.88,travel);
      light.addColorStop(0,"#0002");
      light.addColorStop(specular-.12,"#fff0");
      light.addColorStop(specular,"rgba(255,227,179,"+flex*.33+")");
      light.addColorStop(specular+.12,"#fff0");
      light.addColorStop(1,"#0003");
      c.globalCompositeOperation="source-atop";
      c.fillStyle=light;
      c.fillRect(0,0,420,360);
      c.globalCompositeOperation="source-over";
    },
    dispose() {
      film.remove();
      frame.style.removeProperty("opacity");
      cut.classList.remove("edit-cut");
      for (const prop of ["--cut-x","--cut-w","--gap"]) cut.style.removeProperty(prop);
    }
  };
}

export type Pull={frame:HTMLElement;base:number;distance:number;held:boolean};
export const canThread=()=>matchMedia("(min-width:960px) and (min-height:540px) and (prefers-reduced-motion:no-preference)");

// Only crossing the booth threshold runs the full load. Cuts within a reel
// stay direct, and a new selection always cancels the outstanding frame.
export function changeProjection(
  stage:HTMLElement,frame:HTMLElement,to:number,from:number,done:()=>void,pull?:Pull,
) {
  const motion=canThread();
  if(!motion.matches) { done(); return; }
  const find=(selector:string)=>stage.querySelector<HTMLElement>(selector)!;
  const screen=find(".edit-screen");
  if (to>=0 && from>=0) {
    const cut=screen.animate([
      {opacity:.58,transform:"translateY("+Math.sign(to-from)*10+"px) scale(.991)"},
      {opacity:1,transform:"none"},
    ],{duration:390,easing:"cubic-bezier(.18,.68,.24,1)"});
    cut.onfinish=done;
    return ()=>cut.cancel();
  }
  const backwards=to<0;
  const machine=find(".booth-device");
  const card=find(".edit-letter");
  const lettering=Array.from(card.children) as HTMLElement[];
  const beam=find(".booth-beam");
  stage.classList.add("edit-travelling");
  const source=card.getBoundingClientRect();
  const target=screen.getBoundingClientRect();
  const gate=find(".edit-gate i").getBoundingClientRect();
  const paper=backwards ? undefined : liftFilm(stage,frame,gate);
  const dx=source.left-target.left,dy=source.top-target.top;
  const sx=source.width/target.width,sy=source.height/target.height;
  const copy=find(".edit-copy"),takes=find(".edit-takes");
  const reels=Array.from(stage.querySelectorAll<HTMLElement>(".booth-reel span"));
  const marks=Array.from(screen.querySelectorAll<HTMLElement>(".edit-split,.edit-compare div,.edit-still svg,.edit-play"));
  const duration=backwards ? 1080 : 2930;
  let start=performance.now();
  let handle=0;
  if(backwards) stage.querySelector("video")?.pause();
  stage.inert=true;
  function pose(now:number) {
    // A gentle pull scrubs the extraction. Letting go hands it to the rollers.
    if(pull?.held) start=now-Math.min(1185,Math.sqrt(pull.distance/innerHeight)*1030);
    const elapsed=Math.max(0,now-start);
    const ms=backwards?mix(2930,1280,elapsed/duration):elapsed;
    const exposure=ease(ms,1660,1910);
    const push=ease(ms,1910,2880);
    const out=ease(ms,1850,2550);
    const read=ease(ms,2260,2920);
    const wind=backwards ? 0 : ease(ms,1170,2070);
    const dim=backwards ? ease(ms,1280,1760) : ease(ms,0,380);
    paper?.pose(ms);
    for (const reel of reels) reel.style.rotate=(wind*124)+"deg";
    machine.style.transform="translate3d("+(-out*112)+"%,0,0) scale("+(1+.29*out)+")";
    machine.style.opacity=String(1-ease(ms,2060,2510));
    beam.style.opacity=String(1-.86*dim*(1-exposure));
    for(const el of lettering) el.style.opacity=String(backwards ? 1-ease(ms,1280,1660) : 1-ease(ms,0,260));
    // Darken the cloth itself: the curtain should never show through it.
    card.style.filter="brightness("+(1-.79*dim)+")";
    card.style.opacity=String(1-exposure);
    screen.style.opacity=String(exposure);
    screen.style.transform="translate3d("+dx*(1-push)+"px,"+dy*(1-push)+"px,0) scale("+mix(sx,1,push)+","+mix(sy,1,push)+")";
    copy.style.opacity=String(read);
    copy.style.transform="translate3d("+(-18*(1-read))+"px,0,0)";
    takes.style.opacity=String(read);
    for (const control of marks) control.style.opacity=String(read);
    if(elapsed<duration) handle=requestAnimationFrame(pose);
    else done();
  }
  pose(start);
  window.addEventListener("resize",done);
  motion.addEventListener("change",done);
  return ()=>{
    cancelAnimationFrame(handle);
    window.removeEventListener("resize",done);
    motion.removeEventListener("change",done);
    paper?.dispose();
    stage.inert=false;
    stage.classList.remove("edit-travelling");
    for(const el of [machine,card,beam,screen,copy,takes,...marks,...lettering]){
      el.style.removeProperty("opacity");
      el.style.removeProperty("transform");
    }
    for(const reel of reels) reel.style.removeProperty("rotate");
    card.style.removeProperty("filter");
  };
}
