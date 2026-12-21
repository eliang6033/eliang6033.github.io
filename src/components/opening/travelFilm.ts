import { CanvasTexture } from "three";

// Keep the optical pass down to one sampler for all five travelling frames.
// The sixth is the live frame from the mechanical eye, not a duplicate still.
export function createStock(photos: HTMLImageElement[], maxSize: number) {
  if (photos.length !== 5 || photos.some(p => !p.naturalWidth)) return null;
  const sheet = document.createElement("canvas");
  const size = Math.min(1024, Math.floor(maxSize / 3));
  sheet.width = size * 3;
  sheet.height = size * 2;
  const ctx = sheet.getContext("2d", { alpha:false });
  if (!ctx) return null;
  photos.forEach((photo,i) => ctx.drawImage(photo, (i%3)*size, Math.floor(i/3)*size, size, size));
  return new CanvasTexture(sheet);
}

export const filmShader = `
uniform float runningTime, screenAspect;
uniform sampler2D stock;
uniform float stockPosition;
uniform vec4 stockCrop[5];

float speck(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float velvet(float d, float size, float feather) {
  return 1.-smoothstep(size-feather,size+feather,abs(d));
}
float gateBox(vec2 p, vec2 halfSize, float r) {
  vec2 q=abs(p)-halfSize+r;
  return length(max(q,0.))+min(max(q.x,q.y),0.)-r;
}

// Illuminated dust is fixed in the projection booth, not on the negative.
float dust(vec2 ray, float t) {
  vec2 drift=ray*12.+vec2(.22,-.34)*t;
  vec2 cell=floor(drift);
  float seed=speck(cell);
  vec2 shift=vec2(sin(47.*seed+.4*t),cos(72.*seed-.8*t));
  float r=length(fract(drift)-.5-.39*shift);
  return smoothstep(.64,.99,seed)*exp(-r*r*mix(80.,1900.,speck(cell+8.)));
}

// A single sheet bends away from the camera. Its projected pitch is the
// integral of inverse apparent height, so the sprockets and images stay
// registered even as the trailing end recedes into the distance.
vec3 transport(vec2 uv) {
  float t=runningTime;
  float tall=1.-smoothstep(.60,1.37,screenAspect);
  float bank=smoothstep(.02,1.86,t);
  float approach=smoothstep(1.15,2.46,t);
  float align=smoothstep(2.06,3.88,t);
  float lockOn=smoothstep(3.02,4.22,t);
  float enter=smoothstep(3.32,4.21,t);
  float openGate=1.-lockOn;
  vec2 p=uv-.5;
  float height=mix(.364-.048*tall,.505-.111*tall,bank);
  height=mix(height,.845-.22*tall,approach);
  height=mix(height,1./.778,lockOn);
  float ratio=mix(1.19-.36*tall,screenAspect,lockOn);
  float pitch=height*.778*ratio/.96;
  float perspective=(1.-align)*(1.-.72*tall);
  float bend=(1.97-.78*bank)*perspective;
  float heightAtCentre=mix(.214+.044*tall,.235+.031*tall,bank);
  heightAtCentre=mix(heightAtCentre,.5,approach);
  float bankAngle=mix(-.27,.22,bank)-.28*approach;
  float x=p.x+(uv.y-heightAtCentre)*(bankAngle-.082*p.x)*perspective;
  float curl=(.25+.03*bank)*(1.-approach);
  float mid=heightAtCentre+perspective*(curl*x*(x+.23)*3.32+x*(.37-.22*bank));
  mid+=.031*sin(6.*x+2.*t)*perspective;
  float distanceScale=exp(bend*x);
  float across=(uv.y-mid)*distanceScale/height;
  float along=x*(1.+bend*x*(.5+bend*x*(.16667+.04167*bend*x)));
  along+=x*x*x*perspective*.50;
  along*=screenAspect/pitch;

  float s=stockPosition+along;
  float id=floor(s+.5);
  vec2 frame=vec2(s-id,across);
  float margin=abs(across);
  vec2 gate=frame/vec2(.96,.778)+.5;
  float filmAA=clamp(fwidth(across),.0004,.034);
  float grain=speck(gl_FragCoord.xy+floor(t*24.));
  float spill=exp(-13.*dot(p-vec2(.31,.09),p-vec2(.31,.09)));
  vec3 room=vec3(.007,.019,.019)+vec3(.063,.107,.096)*spill;
  room+=vec3(.157,.095,.058)*exp(-11.*dot(p+vec2(.41,.20),p+vec2(.41,.20)));
  room+=vec3(.113,.159,.133)*exp(-2.66*margin);
  // As the stock rolls past the lamp, a moving edge catches the warm
  // backlight. The light grazes the perforations before the picture.
  vec2 axis=vec2(p.x*screenAspect,p.y);
  vec2 beam=axis-vec2(.45*screenAspect,-.31);
  float rays=exp(-15.*abs(beam.y+.51*beam.x));
  rays+=.40*exp(-6.*abs(beam.y+.88*beam.x));
  vec2 gleamPos=vec2((x-.41+.238*t)*screenAspect,(across-.496)*height/distanceScale);
  float pool=dot(gleamPos,gleamPos);
  float lamp=exp(-pool*18.)+.47*exp(-pool*141.);
  float line=exp(-57.*abs(gleamPos.y+.25*gleamPos.x)-7.*abs(gleamPos.x));
  float intensity=1.-smoothstep(1.68,2.94,t);
  vec3 amber=vec3(1.,.637,.328);
  vec3 haze=amber*(.145*lamp+.065*rays+.41*line)*intensity;
  float dusting=dust(axis,t)*(.096+.93*lamp+.17*rays);
  room+=haze+amber*dusting*intensity+(grain-.5)*.019;
  if(margin>.56) return room;

  float exposed=step(-.1,id)*step(id,5.1);
  float fog=smoothstep(.24,.67,abs(x-.04))*(1.-align);
  float radius=filmAA+.034*fog*perspective;
  float onFilm=1.-smoothstep(-radius,radius,gateBox(frame,vec2(.48,.389),.009*openGate));
  float edgeLight=exp(-90.*abs(.493-margin));
  float streak=exp(-52.*pow(abs(x+.12-.52*cos(1.43*t)),2.));
  float gleam=(.12+.8*streak+.31*spill)*openGate;
  float slant=.5+.5*sin(5.*x+.8*t);
  vec3 base=vec3(.019,.034,.031)+vec3(.036,.017,.009)*slant;
  vec3 brass=vec3(.96,.646,.355);
  vec3 cool=vec3(.56,.90,.79);
  vec3 light=mix(cool,brass,slant);
  vec3 stockInk=base+light*(.14*gleam+(.11+.7*gleam)*edgeLight);
  float lip=margin-.441;
  vec2 perf=vec2((fract(8.*s+.5)-.5)/8.*ratio,lip);
  float hole=gateBox(perf,vec2(.032,.025),.006);
  float cut=1.-smoothstep(-radius,radius,hole);
  float glint=velvet(hole,.002,radius);
  stockInk+=light*(.2+.45*gleam)*glint;
  stockInk+=light*(.1+.34*streak)*velvet(margin-.397,.001,radius);
  stockInk=mix(stockInk,room+light*(.115+.58*gleam)+intensity*amber*lamp,cut);
  stockInk+=.35*intensity*amber*lamp*glint;
  vec3 image=base;
  if(id==5.) {
    // Optical enlargement: use the actual plate rendered through the lens.
    vec2 crop=min(vec2(ratio/screenAspect,screenAspect/ratio),vec2(1.));
    image=textureLod(photograph,clamp(mix(vec2(.5,.38),gate,crop),.0,1.),0.).rgb;
  } else if(exposed>.5) {
    vec4 crop=stockCrop[int(id)];
    vec2 span=min(vec2(ratio/crop.w,crop.w/ratio),vec2(1.))*crop.z;
    vec2 local=mix(crop.xy,gate,span);
    vec2 offset=vec2(mod(id,3.),1.-floor(id/3.));
    vec2 tex=(offset+clamp(local,.006,.994))/vec2(3.,2.);
    float lod=clamp(log2(max(1.,1024.*filmAA))+fog*3.2,0.,6.);
    image=textureLod(stock,tex,lod).rgb;
  }
  float falloff=1.-.48*fog-.17*smoothstep(.08,.52,x)*(1.-align);
  image*=mix(vec3(.94,.946,.884)*falloff,vec3(1.),enter);
  image+=gleam*light*.132*(1.-image);
  vec3 paper=mix(stockInk,image,onFilm*exposed);
  paper+=.75*haze;
  paper+=light*edgeLight*.089;
  paper+=(grain-.5)*.029;
  float rim=velvet(across,.50,radius);
  vec3 result=mix(room,paper,rim);
  result*=1.-.49*dot(p,p);
  vec3 target=texture2D(photograph,uv).rgb*(1.-.315*dot(p,p));
  return mix(result,target,smoothstep(4.19,4.3,t));
}
`;
