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

export const filmMargin=.047;
export const matTop=.093;
export const matHeight=.760;

// Indices refer to the same fourteen negatives in each orientation.
type Strip=[number,number][];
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
export const filmStrips={landscape,square,portrait};

export function filmLayout(width:number,height:number) {
  const ratio=width/height;
  const rows=ratio<.73 ? portrait : ratio<1.29 ? square : landscape;
  const pitch=height*matHeight/rows.length;
  const unit=Math.min(pitch,width/(rows===portrait ? 2.42 : rows===square ? 3.3 : 4.3));
  const gap=unit*.012;
  return {rows,unit,pitch,gap,top:height*matTop,margin:width*filmMargin};
}

// Paint the three bevels once per size, leaving moving reflections to the lens.
function printMount(c:CanvasRenderingContext2D,width:number,height:number) {
  const {margin,top,unit}=filmLayout(width,height);
  const h=height*matHeight, w=width-2*margin;
  const u=Math.min(unit,margin*6.8);
  const leaf=(inset:number,radius:number,colors:string[]) => {
    const d=inset*u;
    const gradient=c.createLinearGradient(margin-d,top-d,margin+w+d,top+h+d);
    colors.forEach((col,i)=>gradient.addColorStop(i/(colors.length-1),col));
    c.fillStyle=gradient;
    c.beginPath();
    c.roundRect(margin-d,top-d,w+2*d,h+2*d,radius*u);
    c.fill();
  };
  leaf(.052,.017,["#413830","#1d1d1b","#0a0a0c","#262221"]);
  leaf(.046,.014,["#191411","#070707","#080707","#0b0c0c"]);
  leaf(.006,.004,["#2c2927","#120f0d","#201b1a"]);
}

export function viewfinder(t:number) {
  const exposure=smooth((t-.6)/2.51);
  const scale=Math.pow(.852,1-exposure)*(.953+.047*smooth((t-.34)/4.57));
  return {x:.5,y:.5+(.5-matTop-matHeight/2)*(1-exposure),size:scale};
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
  const {rows,unit,pitch,top,margin,gap}=filmLayout(width,height);
  const tile=stock.naturalWidth/4;
  c.imageSmoothingQuality="high";
  c.fillStyle="#070807";
  c.fillRect(0,0,width,height);
  printMount(c,width,height);
  for (const [row,strip] of rows.entries()) {
    const y=top+pitch*row;
    const by=y+gap*.5, hh=pitch-gap;
    let cursor=margin;
    for (const [idx,weight] of strip) {
      const {name,country,aspect,x,y:fy}=filmFrames[idx];
      const space=gap;
      const frame=(width-2*margin)*weight/100;
      const bx=cursor+space*.5, fw=frame-space;
      const du=Math.min(1,fw/hh/aspect),dv=Math.min(1,hh/fw*aspect);
      const sx=tile*(idx%4+(1-du)*x),sy=tile*(Math.floor(idx/4)+(1-dv)*fy);
      c.save();
      c.beginPath();
      c.roundRect(bx,by,fw,hh,gap*.52);
      c.clip();
      if (name==="Yellowstone") c.filter="contrast(1.06) brightness(1.015)";
      c.drawImage(stock,sx,sy,tile*du,tile*dv,bx,by,fw,hh);
      c.filter="none";
      const shade=c.createLinearGradient(0,by,0,by+hh);
      shade.addColorStop(0,"#10090055");
      shade.addColorStop(.045,"#100b0910");
      shade.addColorStop(.41,"#00000000");
      shade.addColorStop(.8,"#0306074d");
      shade.addColorStop(1,"#050708bc");
      c.fillStyle=shade;
      c.fillRect(bx,by,fw,hh);
      c.lineWidth=unit*.0045;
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
      const cssPixel=width/w;
      const size=Math.max(unit*(rows===portrait ? .108 : .091),cssPixel*14);
      const location=country;
      pen.save();
      pen.font="400 "+size+"px Georgia, 'Times New Roman', serif";
      const caption=size*Math.min(1,(fw-unit*.14)/pen.measureText(name).width);
      const labelX=bx+unit*.069,baseline=by+hh-unit*.065;
      const placeWidth=pen.measureText(name).width*caption/size;
      const small=Math.max(10.7*cssPixel,size*.565);
      const tracking=small*.057;
      pen.letterSpacing=tracking+"px";
      pen.font="500 "+small+"px Arial, sans-serif";
      const countryWidth=pen.measureText(location.toUpperCase()).width;
      const fit=Math.min(1,(fw-unit*.135)/Math.max(countryWidth,1));
      const extent=Math.max(placeWidth,countryWidth*fit);
      pen.letterSpacing="0px";
      // Both ends of each label enter the gate together. The two remaining
      // colour channels store the horizontal bounds, red stores ink coverage.
      pen.fillStyle=encode ? "rgb(255,"+Math.round(255*labelX/width)+","+Math.round(255*(labelX+extent)/width)+")" : "#fffdf5";
      pen.font="400 "+caption+"px Georgia, 'Times New Roman', serif";
      const lift=small*fit*1.26;
      pen.fillText(name,labelX,baseline-(location ? lift : 0));
      if(location) {
        pen.font="500 "+small*fit+"px Arial, sans-serif";
        pen.letterSpacing=tracking*fit+"px";
        pen.fillText(location.toUpperCase(),labelX,baseline);
      }
      pen.restore();
      cursor+=frame;
    }
  }
}

// Software projection uses the same camera and mount.
export function paintFilm(c: CanvasRenderingContext2D, sheet: HTMLCanvasElement, captions: HTMLCanvasElement,
  w: number, h: number, t: number, lens?: {x:number;y:number;r:number}) {
  const view=viewfinder(t);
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
  c.globalAlpha=opacity*smooth((t-2.65)/.55)*(1-smooth((t-3.87)/.48));
  if(c.globalAlpha>0) c.drawImage(captions,x-dw*view.x,y-dh*(1-view.y),dw,dh);
  c.restore();
}
