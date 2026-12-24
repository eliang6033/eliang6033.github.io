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
function smooth(t: number) {
  const p = clamp(t);
  return p*p*(3-2*p);
}

// Ease back into the original camera clock before the film enters the eye.
export function filmTimeMs(elapsed: number) {
  return elapsed + filmTrimMs*smooth((elapsed-340)/2740);
}

// Cuts have different lengths, but every negative is printed at its own
// aspect ratio. The centre of the focus strip is the Paris–Xinjiang cut.
type Strip = [number, number][];
const landscape: Strip[] = [
  [[3,17],[2,25],[8,19],[5,22],[12,17]],
  [[7,25],[0,21],[4,26],[11,28]],
  [[6,17],[10,22],[1,18],[9,26],[13,17]],
];
const square: Strip[] = [
  [[10,28],[2,41],[8,31]],
  [[7,31],[0,30],[4,39]],
  [[1,23],[9,29],[13,26],[6,22]],
  [[3,20],[5,30],[11,27],[12,23]],
];
const portrait: Strip[] = [
  [[10,30],[2,41],[8,29]],
  [[1,29],[11,39],[6,32]],
  [[0,44],[4,56]],
  [[7,32],[13,38],[9,30]],
  [[3,29],[5,40],[12,31]],
];

export function filmLayout(width:number,height:number) {
  const ratio=width/height;
  const rows=ratio<.73 ? portrait : ratio<1.29 ? square : landscape;
  const pitch=height*.88/rows.length;
  const unit=Math.min(pitch,width/(rows===portrait ? 2.42 : rows===square ? 3.3 : 4.3));
  return {rows,unit,pitch,top:height*.048,margin:width*.058};
}

// Build the negative and a separate ink mask once per viewport, never per frame.
// Both projection and the small reflections on the glass sample this print.
export function printSheet(canvas: HTMLCanvasElement, stock: HTMLImageElement,
  w: number, h: number, limit: number, captions: HTMLCanvasElement, encode = true) {
  const ratio = Math.min(limit/Math.max(w,h), 3, Math.sqrt(5500000/(w*h)));
  const width=Math.round(w*ratio), height=Math.round(h*ratio);
  if (canvas.width===width && canvas.height===height && captions.width===width && captions.height===height) return;
  canvas.width=captions.width=width;
  canvas.height=captions.height=height;
  const c=canvas.getContext("2d",{alpha:false})!;
  const pen=captions.getContext("2d")!;
  if(encode){
    pen.fillStyle="#000";
    pen.fillRect(0,0,width,height);
  }
  const {rows,unit,pitch,top,margin}=filmLayout(width,height);
  const tile=stock.naturalWidth/4;
  c.imageSmoothingQuality="high";
  c.fillStyle="#070807";
  c.fillRect(0,0,width,height);
  let serial=1;
  for (const [row,strip] of rows.entries()) {
    const y=top+pitch*row;
    const lip=pitch*.057;
    const by=y+lip, hh=pitch-2*lip;
    const backing=c.createLinearGradient(0,y,0,y+pitch);
    backing.addColorStop(0,"#825239");
    backing.addColorStop(.007,"#42291b");
    backing.addColorStop(.046,"#26170f");
    backing.addColorStop(.066,"#100c0a");
    backing.addColorStop(.935,"#100c0a");
    backing.addColorStop(.986,"#342119");
    backing.addColorStop(1,"#654731");
    c.fillStyle=backing;
    c.fillRect(0,y,width,pitch);
    // Recessed perforations are dark in reflected light. Only an occasional
    // grazing beam gets through, not a continuous row of bright dots.
    for (const rail of [y+lip*.26,y+pitch-lip*.74]) {
      for(let u=unit*.041*(row+1);u<width;u+=unit*.122) {
        c.beginPath();
        c.roundRect(u,rail,unit*.049,lip*.48,unit*.006);
        c.fillStyle="#080605";
        c.fill();
        c.lineWidth=unit*.003;
        c.strokeStyle="#ae784f80";
        c.stroke();
      }
    }
    let cursor=margin;
    for (const [idx,weight] of strip) {
      const {name,country,aspect,x,y:fy}=filmFrames[idx];
      const space=unit*.034;
      const frame=(width-2*margin)*weight/100;
      const bx=cursor+space*.5, fw=frame-space;
      const span=idx===1 ? .86 : idx===6 ? .90 : 1;
      const du=Math.min(1,fw/hh/aspect)*span,dv=Math.min(1,hh/fw*aspect)*span;
      const sx=tile*(idx%4+(1-du)*x),sy=tile*(Math.floor(idx/4)+(1-dv)*fy);
      c.save();
      c.beginPath();
      c.roundRect(bx,by,fw,hh,unit*.014);
      c.clip();
      if (idx===8 || idx===11) c.filter="contrast(1.12) brightness(1.08)";
      c.drawImage(stock,sx,sy,tile*du,tile*dv,bx,by,fw,hh);
      c.filter="none";
      const shade=c.createLinearGradient(0,by,0,by+hh);
      shade.addColorStop(0,"#1009007a");
      shade.addColorStop(.045,"#100b0910");
      shade.addColorStop(.41,"#00000000");
      shade.addColorStop(.8,"#0306074d");
      shade.addColorStop(1,"#050708ce");
      c.fillStyle=shade;
      c.fillRect(bx,by,fw,hh);
      // A fine edge in the acetate, not a second frame around the image.
      const rim=c.createLinearGradient(bx,by,bx+fw*.16,by+hh);
      rim.addColorStop(0,"#ffe9c177");
      rim.addColorStop(.32,"#c5af8b40");
      rim.addColorStop(1,"#110b08a3");
      c.lineWidth=unit*.011;
      c.strokeStyle=rim;
      c.stroke();
      c.restore();
      c.fillStyle="#d68b4c";
      c.font=unit*.024+"px monospace";
      c.fillText(String(serial++).padStart(2,"0"),cursor-unit*.014,by+hh*.5,space*.8);

      const size=unit*(rows===portrait ? .108 : .091);
      const location=w>=950 && rows===landscape ? country : "";
      pen.save();
      pen.font="400 "+size+"px Georgia, 'Times New Roman', serif";
      const caption=size*Math.min(1,(fw-unit*.14)/pen.measureText(name).width);
      const labelX=bx+unit*.069,baseline=by+hh-unit*.065;
      const extent=Math.max(pen.measureText(name).width*caption/size,location.length*size*.41);
      // Both ends of each label enter the gate together. The two remaining
      // colour channels store the horizontal bounds, red stores ink coverage.
      pen.fillStyle=encode ? "rgb(255,"+Math.round(255*labelX/width)+","+Math.round(255*(labelX+extent)/width)+")" : "#fffdf5";
      pen.font="400 "+caption+"px Georgia, 'Times New Roman', serif";
      pen.fillText(name,labelX,baseline-(location ? size*.68 : 0));
      if(location) {
        pen.font="500 "+size*.472+"px Arial, sans-serif";
        pen.letterSpacing=size*.066+"px";
        pen.fillText(location.toUpperCase(),labelX,baseline);
      }
      pen.restore();
      cursor+=frame;
    }
  }
}

// The static camera also tracks the reflection as one print, with the
// same magnification on both axes, even when WebGL is unavailable.
export function paintFilm(c: CanvasRenderingContext2D, sheet: HTMLCanvasElement, captions: HTMLCanvasElement,
  w: number, h: number, t: number, lens?: {x:number;y:number;r:number}) {
  const {rows,top,pitch}=filmLayout(sheet.width,sheet.height);
  const pull=smooth((t-1.04)/2.12);
  const scale=.97-(1-pull)*(rows===portrait ? .30 : .48);
  const radius=Math.hypot(w,h)*.54;
  const extent=lens && t>cameraStartMs/1000 ? lens.r/.92 : radius;
  const size=filmScale(extent/radius,w/h);
  const x=lens && t>cameraStartMs/1000 ? lens.x : w*.5;
  const y=(lens && t>cameraStartMs/1000 ? lens.y : h*.5)+h*(rows===square ? .104 : .012)*(1-pull);
  const dw=w*size/scale,dh=h*size/scale;
  c.save();
  c.beginPath();
  c.arc(x,y,extent,0,Math.PI*2);
  c.clip();
  const opacity=1-.32*smooth((t-4.14)/1.02)-.68*smooth((t-5.58)/1.34);
  c.globalAlpha=opacity;
  c.fillStyle="#110e0a";
  c.fillRect(0,0,w,h);
  for(const row of rows.keys()){
    const sy=top+row*pitch;
    const main=row===Math.floor((rows.length-1)/2);
    const depth=main ? .988 : .935-.066*(1-pull);
    const dy=y+((sy+pitch*.5)/sheet.height-.5)*dh;
    const rowH=pitch*dh/sheet.height*depth;
    const paint=(src:HTMLCanvasElement)=>c.drawImage(src,0,sy,sheet.width,pitch,x-dw*depth/2,dy-rowH/2,dw*depth,rowH);
    c.globalAlpha=opacity*(main ? 1 : .31+.69*pull);
    paint(sheet);
    if (t>2.44 && t<4.2) {
      c.globalAlpha*=smooth((t-2.44)/.54)*(1-smooth((t-3.7)/.5));
      paint(captions);
    }
  }
  c.restore();
}
