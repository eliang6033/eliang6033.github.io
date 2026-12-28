// All dimensions are in the 1254 x 1254 projector plate, not CSS pixels.
// Only the loader is redrawn. The two full-size reels belong to the projector.
type Brush = string | CanvasGradient;
type Ctx = CanvasRenderingContext2D;

function ramp(t:number, a:number, b:number) {
  const x = Math.max(0, Math.min(1, (t-a)/(b-a)));
  return x*x*(3-2*x);
}

function gradient(c:Ctx, x:number, y:number, dx:number, dy:number, stops:string[]) {
  const g = c.createLinearGradient(x,y,x+dx,y+dy);
  stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
  return g;
}

const brass = ["#51331b","#d9ac71","#ffe8b6","#b18656","#705136","#382616","#785534"];
const steel = ["#29251b","#a39478","#eee7cd","#968266","#554b37","#211a14","#695439"];
const enamel = ["#746956","#3a382f","#26261f","#211f19","#151411","#0b0a08"];

function box(c:Ctx,x:number,y:number,w:number,h:number,r:number,color:Brush) {
  c.beginPath();
  c.roundRect(x,y,w,h,r);
  c.fillStyle=color;
  c.fill();
}
function oval(c:Ctx,x:number,y:number,rx:number,ry:number,color:Brush) {
  c.beginPath();
  c.ellipse(x,y,rx,ry,0,0,2*Math.PI);
  c.fillStyle=color;
  c.fill();
}
function bolt(c:Ctx,x:number,y:number,r:number) {
  oval(c,x,y+2,r+2,r+2,"#100c09");
  oval(c,x,y,r,r,gradient(c,x-r,y-r,r*.6,r*2,brass));
  c.save();
  c.translate(x,y);
  c.rotate(-.65);
  box(c,-r*.72,-r*.13,1.44*r,.29*r,1,"#261c14");
  c.restore();
}

// A permanent swing arm on a short, recessed carriage. The curved bronze
// casting has a fixed length, from the shoulder bearing to the fork.
const armLength = 400, railX = 168, restY = 832;
function rail(c:Ctx) {
  box(c,143,456,50,553,15,"#100e09a0");
  box(c,149,455,38,550,14,gradient(c,149,0,38,0,enamel));
  box(c,155,461,26,536,12,"#100f0d");
  box(c,157,467,5,523,2,"#bba58165");
  box(c,174,467,4,523,2,"#6e6552");
  for (const y of [472,987]) bolt(c,railX,y,9);
}

function swingArm(c:Ctx,shoulder:number,angle:number,grip:number) {
  const L = armLength;
  c.save();
  c.translate(railX,shoulder);
  box(c,-32,-53,64,106,12,gradient(c,-32,0,64,0,enamel));
  oval(c,0,5,49,49,"#070604ae");
  oval(c,0,0,46,46,gradient(c,-28,-40,55,80,brass));
  oval(c,0,0,42,42,gradient(c,0,-42,0,84,enamel));
  c.save();
  c.rotate(angle);
  // Broad at the pivot, slim at the wrist, with an inset and two turned edges.
  const shape = new Path2D();
  shape.moveTo(0,-30);
  shape.bezierCurveTo(116,-45,203,-7,L-46,-19);
  shape.lineTo(L-36,17);
  shape.bezierCurveTo(193,33,109,6,0,30);
  shape.closePath();
  c.save();
  c.translate(-7*Math.sin(angle),7*Math.cos(angle));
  c.lineWidth=9;
  c.strokeStyle="#07060573"; c.stroke(shape);
  c.restore();
  c.fillStyle=gradient(c,0,-32,-2,62,["#554333","#c6a370","#a28058","#503826","#271d13"]);
  c.fill(shape);
  c.lineWidth=3; c.strokeStyle="#301f11"; c.stroke(shape);
  c.beginPath(); c.moveTo(24,-28); c.bezierCurveTo(129,-36,211,-5,L-50,-16);
  c.lineWidth=3; c.strokeStyle="#ffe7aa"; c.stroke();
  c.beginPath(); c.moveTo(44,-5); c.bezierCurveTo(109,-13,178,4,321,1);
  c.lineCap="round"; c.strokeStyle="#352516"; c.lineWidth=15; c.stroke();
  c.strokeStyle="#171a16"; c.lineWidth=10; c.stroke();
  c.translate(L,0);
  // Two fingers straddle the centre stud. They close before the reel
  // moves, then open once the lower flange has settled between the guides.
  for (const side of [-1,1]) {
    c.save(); c.scale(1,side);
    c.translate(-46,3); c.rotate(.37*(1-grip));
    c.beginPath(); c.moveTo(0,0);
    c.bezierCurveTo(21,0,26,34,55,23);
    c.lineTo(63,18);
    c.strokeStyle="#231a12"; c.lineWidth=19; c.stroke();
    c.strokeStyle=gradient(c,0,-4,61,30,steel); c.lineWidth=13; c.stroke();
    c.strokeStyle="#ffdf9e"; c.lineWidth=2; c.stroke();
    c.restore();
  }
  bolt(c,-47,0,16);
  c.restore();
  oval(c,0,2,33,33,"#20160e");
  oval(c,0,0,30,30,gradient(c,0,-32,0,64,brass));
  c.rotate(angle); bolt(c,0,0,17);
  c.restore();
}

function gate(c:Ctx,open:number) {
  // Recessed opening, sliding black shutter and front lip.
  const y=249;
  box(c,189,y-7,305,51,11,"#100e09");
  box(c,190,y-10,302,42,11,gradient(c,190,y-10,0,42,steel));
  box(c,209,y-3,262,29,8,"#090704");
  box(c,211,y-2,258,22*(1-open),5,gradient(c,211,y-2,0,22,enamel));
  box(c,193,y+18,300,33,7,gradient(c,193,y+18,0,33,enamel));
  box(c,212,y+18,259,7,2,gradient(c,212,y+18,0,7,brass));
  for (const x of [203,478]) bolt(c,x,y+32,6);
}

function tray(c:Ctx,y:number,out:number) {
  const dx=154*out,dy=133*out;
  c.save();
  c.translate(248,y);
  box(c,-4,-3,488,117,16,"#090705");
  box(c,dx-2,dy+15,506,119,15,"#0007");
  // A set of parallel slides, projected toward the viewer.
  c.transform(1,0,154/133,1,0,0);
  box(c,0,0,479,dy+20,8,gradient(c,0,0,0,dy+20,["#100d0a","#31271c","#5b4732","#15110e"]));
  for (const x of [0,442]) {
    box(c,x,0,37,dy+15,6,gradient(c,x,0,37,0,enamel));
    box(c,x+6,0,17,dy+12,5,gradient(c,x+6,0,17,0,steel));
    bolt(c,x+13,dy*.68,5);
  }
  c.restore();
  oval(c,488+dx*.5,y+dy*.53,152,dy*.36,"#0c0907");
  oval(c,488+dx*.5,y+dy*.47,142,dy*.32,gradient(c,488+dx*.5-142,y,284,0,enamel));
  if (out>.25) {
    const cx=488+dx*.5, cy=y+dy*.48;
    oval(c,cx,cy,32,11,"#0d0a07");
    box(c,cx-19,cy-15,38,14,2,gradient(c,cx-19,cy,38,0,brass));
    oval(c,cx,cy-15,19,6,"#c9a468");
    oval(c,cx,cy-15,10,3,"#251e17");
  }
  box(c,248+dx-8,y+dy-3,502,121,15,gradient(c,248+dx,y+dy,0,119,enamel));
  box(c,255+dx,y+dy-2,485,8,4,gradient(c,0,y+dy-2,0,9,brass));
}

// Reuse the photographed reel, reprojected onto a tilting spindle. The
// back rim and film edge remain visible even when the flange is edge-on.
function spool(c:Ctx,plate:HTMLImageElement,x:number,y:number,tilt:number,turn:number) {
  const rx=126-12*tilt, ry=35+80*tilt, thickness=36-26*tilt;
  c.save();
  c.translate(x,y);
  oval(c,0,thickness,rx+1,ry+3,"#140e08");
  oval(c,0,thickness,rx,ry,gradient(c,-rx,0,rx*2,0,brass));
  const roll=gradient(c,-rx,0,rx*2,0,["#130b06","#714622","#482a10","#2f1b0b","#83592c","#110906"]);
  for(let offset=thickness-5;offset>=0;offset-=3) oval(c,0,offset,rx-5,ry,roll);
  for(let i=-8;i<=8;i++) {
    const angle=i*.174+turn%.174;
    const t=Math.cos(angle);
    for(const f of [.25,.73]) box(c,(rx-7)*Math.sin(angle)-5*t,(ry-1)*t+thickness*f-2,10*t,4,1,"#f1ca8699");
  }
  c.scale(rx/120,ry/120);
  oval(c,0,0,121,121,gradient(c,-80,-93,114,196,brass));
  c.save();
  c.beginPath(); c.arc(0,0,118,0,2*Math.PI); c.clip();
  c.rotate(turn);
  if(plate.naturalWidth) c.drawImage(plate,746,32,378,421,-120,-120,240,240);
  else {
    oval(c,0,0,118,118,"#886a47");
    for(let i=0;i<6;i++) {
      oval(c,0,-77,27,30,"#130e09");
      c.rotate(Math.PI/3);
    }
  }
  c.restore();
  oval(c,0,0,118,118,gradient(c,-95,-60,175,134,["#ffe8b044","#ffdc8b08","#0002"]));
  bolt(c,0,0,20);
  c.restore();
}

export function drawTransport(c:Ctx, plate:HTMLImageElement, key:HTMLElement | undefined, t:number) {
  c.clearRect(0,0,1254,1254);
  const parked = -Math.PI/2;
  const slot = ramp(t,.57,.69)-ramp(t,.93,1);
  rail(c);
  gate(c,slot);
  if (!key || t<=0 || t>=1) {
    swingArm(c,restY,parked,0);
    return;
  }

  const slide = ramp(t,.02,.187) + .018*ramp(t,.13,.184) - .018*ramp(t,.187,.223) - ramp(t,.56,.746);
  const origin = 460.5 + 130.4 * Number(key.dataset.row);
  key.toggleAttribute("data-out", slide>0);
  key.style.setProperty("--travel", String(slide));
  if(slide>0) tray(c,origin,slide);

  // Find the shoulder height that lets the same fixed-length fork touch
  // the spindle in any of the four open drawers and at the loading slot.
  const pickup = -Math.acos((565-railX)/armLength);
  const dock = -Math.acos((340-railX)/armLength);
  const seat = ramp(t,.719,.778);
  const pickupY = origin+54-armLength*Math.sin(pickup);
  const dockY = 135-armLength*Math.sin(dock)+32*seat;
  const reach = ramp(t,.123,.335);
  const lift = ramp(t,.425,.723);
  const release = ramp(t,.803,.918);
  const returnHome = ramp(t,.864,.995);
  const grip = ramp(t,.334,.391) - ramp(t,.764,.815);
  const angle = parked+(pickup-parked)*reach+(dock-pickup)*lift+(parked-dock)*release;
  const shoulder = restY+(pickupY-restY)*reach+(dockY-pickupY)*lift+(restY-dockY)*returnHome;

  if (t>.025 && t<.966) {
    // The drawer, fork and rollers take turns supporting the same object.
    const feeding = t>=.778;
    const onTray = t<.335;
    const x = onTray ? 488+77*slide : feeding ? 340 : railX+armLength*Math.cos(angle);
    const feed = ramp(t,.825,.964);
    const y = onTray ? origin+54*slide : feeding ? 167+236*feed : shoulder+armLength*Math.sin(angle);
    const tilt = ramp(t,.43,.627);
    c.save();
    if(t>.69) {
      c.beginPath(); c.rect(0,0,1254,267); c.clip();
    } else if(onTray) {
      c.beginPath(); c.rect(0,origin,1254,133*slide); c.clip();
    }
    oval(c,x+6,y+26,124,44+80*tilt,"#0805035e");
    spool(c,plate,x,y,tilt,.19+.85*lift+.4*feed);
    // A raised pin stays visible through the open fork.
    oval(c,x,y,22,22,"#190e08");
    bolt(c,x,y,18);
    c.restore();
  }
  swingArm(c,shoulder,angle,grip);
}
