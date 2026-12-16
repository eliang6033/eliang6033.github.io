import { useLayoutEffect, useRef } from "react";
import { introContent } from "../../config/introContent";
import { travelLocationByIsoCode } from "../../data/travel";
import { travelPreviewContent } from "../../data/travelPreviewContent";
import { prepareAscent } from "../../utils/preloadJourney";
import { defaultTravelView, globeRadiusRatio, mountTravelDots } from "../travelDots";
import type { Departure } from "./JourneySession";

export const landingView = {lat:26,lng:113};
const blend = (a:number,b:number,t:number) => a+(b-a)*t;
function ease(a:number,b:number,t:number) {
  const k=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return k*k*(3-2*k);
}

export function HainanPassage({departure, ready, finish}:{
  departure?: Departure;
  ready: boolean;
  finish: () => void;
}) {
  const layer=useRef<HTMLDivElement>(null);
  const canLand=useRef(ready);
  useLayoutEffect(()=>{canLand.current=ready;},[ready]);

  useLayoutEffect(()=>{
    const root=layer.current!;
    const target=root.querySelector<HTMLElement>(".journey-passage")!;
    const dotsCanvas=root.querySelector<HTMLCanvasElement>(".ascent-dots")!;
    const film=root.querySelector<HTMLCanvasElement>(".ascent-film")!;
    const ink=root.querySelector<HTMLCanvasElement>(".ascent-routes")!;
    const pose={...(departure?.pose ?? defaultTravelView)};
    const start={...pose};
    const turn=(landingView.lng-start.lng+540)%360-180;
    if(departure){
      dotsCanvas.width=departure.canvas.width;
      dotsCanvas.height=departure.canvas.height;
      dotsCanvas.getContext("2d")?.drawImage(departure.canvas,0,0);
    }
    const dots=mountTravelDots(dotsCanvas,()=>pose);
    let shot: ReturnType<Awaited<ReturnType<typeof prepareAscent>>["create"]> | undefined;
    let live=true, frame=0, previous=0, clock=0, wait=0;
    let compiled=false, upload: (()=>boolean) | undefined;
    let box=target.getBoundingClientRect();
    let w=root.clientWidth,h=root.clientHeight;
    function measure(){
      box=target.getBoundingClientRect();
      w=root.clientWidth; h=root.clientHeight;
      shot?.resize(w,h);
    }
    const observer=new ResizeObserver(measure);
    observer.observe(root); observer.observe(target);
    film.addEventListener("webglcontextlost", finish);
    void prepareAscent().then(({create,photos})=>{
      if(!live)return;
      shot=create(film,ink,photos,landingView);
      measure();
      const loading=shot.prepare();
      upload=loading.upload;
      loading.compile.then(()=>{compiled=true;}).catch(()=>{if(live)finish();});
      root.dataset.origin=shot.islandOnly ? "island" : "haikou";
    }).catch(()=>{if(live)finish();});

    function path(t:number) {
      const push=ease(.38,1.08,t);
      const size=Math.min(box.width,box.height);
      const radius=blend((departure?.bounds.width ?? size*.68)*globeRadiusRatio,size*globeRadiusRatio,ease(0,.62,t));
      const pushRadius=blend(radius,Math.hypot(w,h)*.58,push*push);
      const gather=ease(0,.65,t);
      const x=departure?blend(departure.bounds.x+departure.bounds.width/2,w/2,gather):w/2;
      const y=departure?blend(departure.bounds.y+departure.bounds.height/2,h/2,gather):h/2;
      return { pushRadius, transform: `translate3d(${x-box.x-box.width/2}px,${y-box.y-box.height/2}px,0) scale(${pushRadius/(size*globeRadiusRatio)})` };
    }

    // The compositor carries the first movement independently while the two
    // WebGL scenes compile. At 450ms the camera takes over with the same pose.
    const gather=dotsCanvas.animate(Array.from({length:28},(_,i)=>({
      transform:path(.45*i/27).transform,
    })),{duration:450});
    function tick(now:number){
      if(!live)return;
      const dt=previous?Math.min(.067,(now-previous)/1000):0;
      const gathering=gather.currentTime;
      previous=now;
      if(!document.hidden)clock+=dt;
      if(clock<.45 && typeof gathering==="number")clock=Math.max(clock,Math.min(.45,gathering/1000));
      // On a cold connection stay on the actual preview globe, never a blank frame.
      try { if(upload?.()) upload=undefined; } catch { finish();return; }
      const ready=compiled && !upload;
      if(!ready && clock>.45) {
        clock=.45;
        wait+=dt;
        if(wait>.20) {finish();return;}
      }
      // A missing city tile simply starts the same flight at island altitude.
      // Ease up to the normal camera velocity before the first departure.
      const lift=Math.max(0,clock-.95);
      const fast=2.38+.08*clock+.92*(lift < .66 ? lift*lift/1.32 : lift-.33);
      const t=shot?.islandOnly ? fast : clock;
      const {transform, pushRadius}=path(clock);
      if (clock<1.18) {
        pose.lat=blend(start.lat,landingView.lat,ease(.02,.96,clock));
        pose.lng=start.lng+turn*ease(.02,.96,clock);
        dots.redraw();
        dotsCanvas.style.transform=transform;
        dotsCanvas.style.opacity=String((departure ? 1 : ease(0,.29,clock))*(1-ease(.69,1.08,clock)));
        film.style.opacity=String(ease(.63,1.06,clock));
      }
      try { if (ready && clock>.47) shot?.paint(t,box,pushRadius); } catch { finish();return; }
      const caption=shot?.islandOnly ? ease(.82,1.05,clock)*(1-ease(1.77,2.28,clock)) : ease(.92,1.32,t)*(1-ease(2.75,3.37,t));
      root.style.setProperty("--caption",String(caption));
      if(shot && t>=shot.alignAt) {
        if(!canLand.current && wait < .35){clock-=dt;wait+=dt;}
        else {
          // Crossfade only the aligned globe. The trails remain over the
          // real country highlights while the last planes fade away.
          film.style.opacity=String(1-ease(shot.alignAt,shot.alignAt+.65,t));
          root.parentElement?.style.setProperty("--landing","1");
        }
        if(t>=shot.finishAt){finish();return;}
      }
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
    const mode=root.parentElement;
    return ()=>{
      live=false;
      cancelAnimationFrame(frame);
      gather.cancel();
      film.removeEventListener("webglcontextlost",finish);
      observer.disconnect();
      dots.dispose();
      shot?.dispose();
      mode?.style.removeProperty("--landing");
    };
  },[departure,finish]);

  return <>
    <div className="ascent" aria-hidden="true" ref={layer}>
      <div className="journey-passage"><canvas className="ascent-dots" /></div>
      <canvas className="ascent-film" />
      <canvas className="ascent-routes" />
      <div className="ascent-location">
        <p>{travelPreviewContent.origin}</p>
        <span>{travelLocationByIsoCode.get("CHN")?.highlight}</span>
      </div>
    </div>
    <button type="button" className="journey-back ascent-skip" onClick={finish}>{introContent.skip} ↗</button>
  </>;
}
