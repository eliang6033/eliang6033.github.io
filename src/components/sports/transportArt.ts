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

// The arm travels on a vertical guide. Its two bearing centres stay
// a fixed distance apart, including when the head tips down to pick up a reel.
const armLength = 400, railX = 168, restY = 832;
function rail(c:Ctx) {
  box(c,143,456,50,553,15,"#100e09a0");
  box(c,149,455,38,550,14,gradient(c,149,0,38,0,enamel));
  box(c,155,461,26,536,12,"#100f0d");
  box(c,157,467,5,523,2,"#bba58165");
  box(c,174,467,4,523,2,"#6e6552");
  for (const y of [472,987]) bolt(c,railX,y,9);
}

// A lathe-turned hub follows the plane of the reel. The foreshortened
// end face and the exposed neck are two views of the same short cylinder.
function arbor(c:Ctx,x:number,y:number,face:number,latched:number) {
  const neck = Math.sqrt(1-face*face);
  const depth = 21*neck;
  const r = 30-2*latched;
  const rim = gradient(c,x-r,y,2*r,0,["#241f17","#907045","#e7c28b","#6c5034","#3b2817","#a27e54"]);
  const faceLight = gradient(c,x-r,y-r*face,1.3*r,1.75*r*face,brass);
  oval(c,x,y+depth+3,r+2,r*face+2,"#0c0a07");
  box(c,x-r,y,2*r,depth,1,rim);
  oval(c,x,y+depth,r,r*face,rim);
  oval(c,x,y,r+1,r*face+1,"#0b0906");
  oval(c,x,y,r,r*face,faceLight);
  oval(c,x,y,r-4,(r-4)*face,"#26221b");
  oval(c,x,y,r-7,(r-7)*face,gradient(c,x,y-r*face,0,2*r*face,enamel));
  c.save();
  c.translate(x,y);
  c.scale(1,face);
  bolt(c,0,0,13);
  c.restore();
}

function swingArm(c:Ctx,shoulder:number,angle:number,face=1,latched=0) {
  const L = armLength;
  c.save();
  c.translate(railX,shoulder);
  box(c,-28,-49,56,98,11,gradient(c,-28,0,56,0,enamel));
  oval(c,0,5,42,42,"#070604ae");
  oval(c,0,0,40,40,gradient(c,-28,-40,55,80,brass));
  oval(c,0,0,36,36,gradient(c,0,-36,0,72,enamel));

  // Straight parallel cheeks with a single recessed strip of dark enamel.
  c.save();
  c.rotate(angle);
  box(c,0,-13,L+1,40,16,"#07060475");
  box(c,0,-19,L,38,13,"#1a150e");
  box(c,0,-17,L,34,12,gradient(c,0,-17,0,34,
    ["#79593b","#e5c28b","#93714c","#675033","#473421","#261b10","#866643"]));
  box(c,19,-15,L-36,2,1,"#fff0bcaa");
  box(c,22,-9,L-41,19,9,"#bf9a645e");
  box(c,22,-10,L-41,18,9,gradient(c,0,-10,0,18,["#100e09","#28271f","#413b2e"]));
  c.restore();

  arbor(c,L*Math.cos(angle),L*Math.sin(angle),face,latched);
  oval(c,0,2,30,30,"#17130e");
  oval(c,0,0,28,28,gradient(c,0,-28,0,56,brass));
  oval(c,0,0,22,22,gradient(c,0,-22,0,44,enamel));
  c.rotate(angle); bolt(c,0,0,14);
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
  // An open bore, not the screw head of the lifting arm.
  oval(c,0,0,25,25,"#180f09");
  oval(c,0,0,22,22,gradient(c,-15,-16,28,36,brass));
  oval(c,0,0,13,13,"#15110a");
  c.restore();
}

export function drawTransport(c:Ctx, plate:HTMLImageElement, key:HTMLElement | undefined, t:number) {
  c.clearRect(0,0,1254,1254);
  const parked = -Math.PI/2;
  const slot = ramp(t,.57,.69)-ramp(t,.93,1);
  rail(c);
  gate(c,slot);
  if (!key || t<=0 || t>=1) {
    swingArm(c,restY,parked);
    return;
  }

  const slide = ramp(t,.02,.187) + .018*ramp(t,.13,.184) - .018*ramp(t,.187,.223) - ramp(t,.56,.746);
  const origin = 460.5 + 130.4 * Number(key.dataset.row);
  key.toggleAttribute("data-out", slide>0);
  key.style.setProperty("--travel", String(slide));
  if(slide>0) tray(c,origin,slide);

  // The wrist first lines up above the bore, then drops straight into it.
  const pickup = -Math.acos((565-railX)/armLength);
  const dock = -Math.acos((340-railX)/armLength);
  const seat = ramp(t,.719,.778);
  const pickupY = origin+54-armLength*Math.sin(pickup);
  const dockY = 135-armLength*Math.sin(dock)+32*seat;
  const reach = ramp(t,.123,.335);
  const lift = ramp(t,.425,.723);
  const release = ramp(t,.803,.918);
  const returnHome = ramp(t,.864,.995);
  const grip = ramp(t,.335,.4) - ramp(t,.778,.815);
  const tilt = ramp(t,.43,.627);
  const face = 1 - .72*(ramp(t,.18,.32)-tilt);
  const standOff = (48-27*grip)*Math.sqrt(1-face*face);
  const angle = parked+(pickup-parked)*reach+(dock-pickup)*lift+(parked-dock)*release;
  const shoulder = restY+(pickupY-restY)*reach+(dockY-pickupY)*lift+(restY-dockY)*returnHome;

  if (t>.025 && t<.966) {
    // The drawer, spindle and rollers take turns supporting the same object.
    const feeding = t>=.778;
    const onTray = t<.335;
    const x = onTray ? 488+77*slide : feeding ? 340 : railX+armLength*Math.cos(angle);
    const feed = ramp(t,.825,.964);
    const y = onTray ? origin+54*slide : feeding ? 167+236*feed : shoulder+armLength*Math.sin(angle);
    c.save();
    // Clear the mouth completely before passing behind its front lip.
    // The lowest tray takes the longest path across the face of the machine.
    if(lift===1) {
      c.beginPath(); c.rect(0,0,1254,267); c.clip();
    } else if(onTray) {
      c.beginPath(); c.rect(0,origin,1254,133*slide); c.clip();
    }
    oval(c,x+6,y+26,124,44+80*tilt,"#0805035e");
    spool(c,plate,x,y,tilt,.19+.85*lift+.4*feed);
    c.restore();
  }
  swingArm(c,shoulder-standOff,angle,face,grip);
}
