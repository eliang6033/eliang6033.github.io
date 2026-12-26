import albumUrl from "../../assets/folio/contacts.webp";
import moreUrl from "../../assets/folio/beyond.webp";
import rollingUrl from "../../assets/folio/more-frames.webp";
import pullbackUrl from "../../assets/folio/pullback.webp";
import { atlasColumns, burstFrame, changes, dissolveAt, pullDuration, rolls, settleDuration } from "./newExposures";
import extras from "../../assets/folio/afterimage.webp";
import { layout } from "./contactField";
import { filmFrames } from "../../config/introContent";

// The robot and the film use the same source clock.
export const projectorMs = 4300;
export const cameraStartMs = projectorMs - 300;

// Tall negatives fill less of a circular lens. Let the edges pass behind
// the iris earlier, without ever using different x and y scale factors.
export function filmScale(relativeRadius:number,aspect:number){
  return Math.pow(Math.min(1,relativeRadius),.62+.12*smooth((aspect-.55)/.85));
}
export const filmTrimMs = 500;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function smooth(t:number) {
  const p = clamp(t);
  return p*p*(3-2*p);
}

// Ease back into the original camera clock before the film enters the eye.
export function filmTimeMs(elapsed: number) {
  return elapsed + filmTrimMs*smooth((elapsed-340)/2740);
}

const ratios=[0.75,1.5,1.5,0.74915,0.75,0.75,0.95015,0.75,1.5,1.5,1.5,0.75,1.5,0.75,0.75,0.75,0.75,1.5,0.75,0.75,1.5,0.75,0.75,0.75,1.5,0.75,0.75,0.75,0.75,0.75,0.75,1.33484,1.5,1.33333,0.70885,0.75,0.75,1.33333,0.75,0.75,0.75,0.75,0.75];
const echoes=new Image();
const fresh=new Image();
const spares=new Image();
export const burstAtlas = new Image();
export const pullbackAvailable = () => !!burstAtlas.naturalWidth;
const cropRatios=[0.75,0.75,0.75,0.75,0.75,1.5,1,0.75,0.75,1.5,0.75,1,1,1,1,0.74915];
export const rollingAvailable=()=>!!spares.naturalWidth;
export const nextRollAvailable=()=>!!fresh.naturalWidth;
export async function preparePrint(stock: HTMLImageElement, signal: AbortSignal, onDecoded: () => void) {
  // All five plates are part of the same shot. Never expose a partial print.
  const plates: [HTMLImageElement, string][] = [
    [stock, albumUrl], [spares, rollingUrl], [fresh, moreUrl],
    [echoes, extras], [burstAtlas, pullbackUrl],
  ];
  const cancel = () => {
    for (const [image] of plates) {
      if (!image.complete || !image.naturalWidth) image.removeAttribute("src");
    }
  };
  signal.addEventListener("abort", cancel, { once: true });
  await Promise.all(plates.map(async ([image, url]) => {
    if (!image.getAttribute("src")) image.src = url;
    await image.decode();
    onDecoded();
  }));
  signal.removeEventListener("abort", cancel);
}

export function viewfinder(t:number, phone=false) {
  const from=phone ? .68 : .611;
  const stop=phone ? .895 : .91;
  const s=smooth((t-.59)/2.47);
  const size=Math.pow(from,1-s)*Math.pow(stop,s)+.012*smooth((t-1)/3.3)+(.9595-stop)*smooth((t-3.85)/1.47);
  return {x:.5,y:.5,size};
}

// Build the negative and a separate ink mask once per viewport, never per frame.
// Both projection and the small reflections on the glass sample this print.
export function printSheet(canvas: HTMLCanvasElement, stock: HTMLImageElement,
  w: number, h: number, limit: number, captions: HTMLCanvasElement, encode = true, next=false, phone=false) {
  const ratio = Math.min(limit/Math.max(w,h), 3, Math.sqrt(5500000/(w*h)));
  const width=Math.round(w*ratio), height=Math.round(h*ratio);
  if (canvas.width===width && canvas.height===height && captions.width===width && captions.height===height) return;
  canvas.width=width;canvas.height=height;
  if (!next||!encode){ captions.width=width;captions.height=height; }
  const c=canvas.getContext("2d",{alpha:false})!;
  const pen=captions.getContext("2d")!;
  if(encode && !next){
    pen.fillStyle="#000";
    pen.fillRect(0,0,width,height);
  }
  const cssPixel=width/w;
  const unit=Math.min(width/3.8,height/3.65);
  const gap=Math.max(Math.min(width,height)*.0036,cssPixel*1.28);
  c.imageSmoothingQuality="high";
  c.fillStyle="#090a0a";
  c.fillRect(0,0,width,height);
  for (const {id:idx,frame,distance} of layout(w/h,phone)) {
    const main=idx<filmFrames.length;
    const swap=next?changes[idx]:undefined;
    if(next&&!swap)continue;
    const frameInfo=swap??filmFrames[idx];
    const src=next?fresh:main?stock:echoes;
    if(!src?.naturalWidth)continue;
    const n=swap?.cell ?? (main ? idx : idx-filmFrames.length);
    const cols=main?4:8;
    const tile=src.naturalWidth/cols;
    const aspect=main?frameInfo.aspect:ratios[n];
    const x=main?frameInfo.x:.5;
    const fy=main?frameInfo.y:(n===38?.3:.5);
    const bx=width*frame[0]+gap/2,by=height*frame[1]+gap/2;
    const fw=width*frame[2]-gap,hh=height*frame[3]-gap;
    const du=Math.min(1,fw/hh/aspect),dv=Math.min(1,hh/fw*aspect);
    const sx=tile*(n%cols+(1-du)*x),sy=tile*(Math.floor(n/cols)+(1-dv)*fy);
    // Four green levels per frame leave space for all 57 gates and the gutter.
    const channels=","+((idx+1)*4)+","+Math.round(255*distance)+")";
    if(encode && !next){
      pen.fillStyle="rgb(0"+channels;
      pen.fillRect(bx,by,fw,hh);
    }
    c.save();
    c.beginPath();
    c.roundRect(bx,by,fw,hh,gap*.64);
    c.clip();
    if (!encode) c.globalAlpha=1-distance*.51;
    if (idx===11) c.filter="contrast(1.06) brightness(1.015)";
    c.drawImage(src,sx,sy,tile*du,tile*dv,bx,by,fw,hh);
    c.filter="none";
    const shade=c.createLinearGradient(0,by,0,by+hh);
    shade.addColorStop(0,"#1009004d");
    shade.addColorStop(.06,"#100b0909");
    shade.addColorStop(.42,"#00000000");
    shade.addColorStop(.8,main?"#03060772":"#03060717");
    shade.addColorStop(1,main?"#050708bc":"#05070837");
    c.fillStyle=shade;
    c.fillRect(bx,by,fw,hh);
    c.lineWidth=unit*.005;
    c.strokeStyle="#060504ae";
    c.stroke();
    c.restore();
    // A thin polished cut catches light on the top and left edges.
    const rim=c.createLinearGradient(bx,by,bx+fw*.43,by+hh);
    rim.addColorStop(0,"#f4debcce");
    rim.addColorStop(.47,"#c3a78892");
    rim.addColorStop(.86,"#5d5146aa");
    rim.addColorStop(1,"#ac9373af");
    c.lineWidth=unit*.002;
    c.strokeStyle=rim;
    c.stroke();
    if(!main || !frameInfo.name)continue;
    // Keep just the main place names. The other channels of this mask still
    // register every image, including the unlabelled ones, for the dolly.
    if(phone && idx!==0 && idx!==7 && idx!==11) continue;
    const {name}=frameInfo;
    const country=phone ? "" : frameInfo.country;
    const inset=phone ? Math.min(fw,hh)*.074 : Math.min(Math.min(fw,hh)*.085,unit*.063);
    const labelX=bx+inset, baseline=by+hh-inset;
    const size=phone ? cssPixel*16 : Math.max(cssPixel*13.4,Math.min(hh*.122,unit*.084));
    const small=Math.max(9.65*cssPixel,size*.57);
    pen.save();
    pen.font="400 "+size+"px Georgia, 'Times New Roman', serif";
    const caption=size*Math.min(1,(fw-2*inset)/pen.measureText(name).width);
    if(phone && caption<cssPixel*14) { pen.restore(); continue; }
    const tracking=small*.065;
    pen.letterSpacing=tracking+"px";
    pen.font="500 "+small+"px Arial, sans-serif";
    const fit=Math.min(1,(fw-2*inset)/Math.max(pen.measureText(country.toUpperCase()).width,1));
    pen.letterSpacing="0px";
    pen.fillStyle=encode?next?"#0000ff":"rgb(255"+channels:"#fffdf5";
    if(encode&&next)pen.globalCompositeOperation="lighter";
    pen.font="400 "+caption+"px Georgia, 'Times New Roman', serif";
    pen.fillText(name,labelX,baseline-(country ? small*fit*1.26 : 0));
    if(country) {
      pen.font="500 "+small*fit+"px Arial, sans-serif";
      pen.letterSpacing=tracking*fit+"px";
      pen.fillText(country.toUpperCase(),labelX,baseline);
    }
    pen.restore();
  }
}

// Prepare just one small plate for transient images. It stays registered
// to the same contact sheet even as the optics pull back on mobile.
export function rollingSheet(canvas:HTMLCanvasElement,w:number,h:number,limit:number,phone=false){
  const source=spares;
  if(!source.naturalWidth)return;
  const scale=Math.min(limit/Math.max(w,h),2,Math.sqrt(1600000/(w*h)));
  const width=Math.round(w*scale),height=Math.round(h*scale);
  if(canvas.width===width && canvas.height===height)return;
  canvas.width=width;canvas.height=height;
  const c=canvas.getContext("2d",{alpha:false})!;
  c.imageSmoothingQuality="high";
  const gap=Math.max(Math.min(width,height)*.0036,1.28*scale);
  for(const {id,frame:[x,y,b,d]} of layout(w/h,phone)){
    const roll=rolls[id];if(!roll)continue;
    const n=roll.cell,ratio=cropRatios[n],cols=4,tile=source.naturalWidth/cols;
    const left=x*width+gap/2,top=y*height+gap/2,fw=b*width-gap,fh=d*height-gap;
    const du=Math.min(1,fw/fh/ratio),dv=Math.min(1,fh/fw*ratio);
    const sx=(n%cols+.5*(1-du))*tile;
    const anchorY = n === 9 ? .58 : .5;
    const sy=(Math.floor(n/cols)+anchorY*(1-dv))*tile;
    c.save();
    c.beginPath();c.roundRect(left,top,fw,fh,gap*.64);c.clip();
    c.drawImage(source,sx,sy,du*tile,dv*tile,left,top,fw,fh);
    const g=c.createLinearGradient(0,top,0,top+fh);
    g.addColorStop(0,"#10090033");g.addColorStop(.11,"#10090000");
    g.addColorStop(.58,"#0306070a");g.addColorStop(1,id<14?"#030607ae":"#03060746");
    c.fillStyle=g;c.fillRect(left,top,fw,fh);
    c.strokeStyle="#e1c19267";c.lineWidth=gap*.27;c.stroke();c.restore();
  }
}

// Software projection uses the same camera and mount.
export function paintFilm(c: CanvasRenderingContext2D, sheet: HTMLCanvasElement, captions: HTMLCanvasElement,
  w: number, h: number, t: number, album:number, second:HTMLCanvasElement, newInk:HTMLCanvasElement, roll:HTMLCanvasElement, lens?: {x:number;y:number;r:number}, phone=false) {
  const view=viewfinder(t,phone);
  const radius=Math.hypot(w,h)*.54;
  const extent=lens && t>cameraStartMs/1000 ? lens.r/.92 : radius;
  const size=filmScale(extent/radius,w/h);
  const x=lens && t>cameraStartMs/1000 ? lens.x : w*.5;
  const y=lens && t>cameraStartMs/1000 ? lens.y : h*.5;
  const dw=w*size/view.size,dh=h*size/view.size;
  c.save();
  c.beginPath();
  c.arc(x,y,extent,0,Math.PI*2);
  c.clip();
  const opacity=1-.32*smooth((t-4.14)/1.02)-.68*smooth((t-5.58)/1.34);
  c.globalAlpha=opacity;
  c.fillStyle="#100f0e";
  c.fillRect(0,0,w,h);
  const open=h*(.086+.42*smooth((t-.69)/1.94));
  c.beginPath();
  c.rect(0,h/2-open,w,2*open);
  c.clip();
  c.drawImage(sheet,x-dw*view.x,y-dh*(1-view.y),dw,dh);
  const title=opacity*smooth((t-2.43)/.59)*(1-smooth((t-3.93)/.50));
  c.globalAlpha=title;
  const left=x-dw*view.x, top=y-dh*(1-view.y);
  for(const {id,frame:[a,b,s,h0]} of layout(w/h,phone)){
    const cut=changes[id];
    const extra=rollingAvailable()?rolls[id]:undefined;
    const burst = pullbackAvailable() ? burstFrame(id,album) : null;
    const r=cut&&fresh.naturalWidth?smooth((album-cut.at)/pullDuration):0;
    const a2=extra?smooth((album-extra.at)/extra.length):0;
    const x0=left+dw*a, y0=top+dh*b, fw=dw*s, fh=dh*h0;
    const draw=(texture:HTMLCanvasElement,lo:number,hi:number,dy:number,level:number)=>{
      if(hi<=lo || level<=0)return;
      c.save();c.beginPath();c.rect(x0,y0+fh*lo,fw,fh*(hi-lo));c.clip();
      c.globalAlpha=level;
      c.drawImage(texture,left,top+fh*dy,dw,dh);
      c.restore();
    };
    if(phone){
      if(r>0)draw(second,0,1,0,opacity*r);
      if(extra)draw(roll,0,1,0,opacity*(extra.first ? 1-a2 : a2));
    }else{
      if(extra?.first && a2<1)draw(roll,0,1-a2,-.13*a2,opacity);
      if(r>0)draw(second,1-r,1,.13*(1-r),opacity);
      if(extra&&!extra.first && a2>0){
        const settle=smooth((album-dissolveAt)/settleDuration);
        if(settle<1)draw(roll,1-a2,1,.13*(1-a2)*(1-settle),opacity);
        if(settle>0)draw(roll,0,1,0,opacity*settle);
      }
    }
    if(id<filmFrames.length && title>0){
      draw(captions,0,1,0,title*(1-smooth(r/.06))*(extra&&!extra.first ? 1-smooth(a2/.08) : 1));
      draw(newInk,0,1,0,title*smooth((r-.53)/.42));
    }
    if (burst) {
      const tile = burstAtlas.naturalWidth / atlasColumns;
      const unit = tile / Math.max(fw,fh);
      c.save();
      c.beginPath();c.rect(x0,y0,fw,fh);c.clip();
      const print = (cell:number, weight:number) => {
        const sx=(cell%atlasColumns+.5)*tile-fw*unit/2;
        const sy=(Math.floor(cell/atlasColumns)+.5)*tile-fh*unit/2;
        c.globalAlpha=opacity*(id<14?1:.72)*weight;
        c.drawImage(burstAtlas,sx,sy,fw*unit,fh*unit,x0,y0,fw,fh);
      };
      if (burst.from >= 0) {
        c.globalCompositeOperation="copy";
        print(burst.from,1-burst.mix);
        c.globalCompositeOperation="lighter";
      }
      print(burst.to,burst.mix);
      c.restore();
    }
  }
  c.restore();
}
