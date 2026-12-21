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
  return smoothstep(-feather,feather,d+size)-smoothstep(-feather,feather,d-size);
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

// Intersect an off-axis pinhole ray with a bent strip in 3D. The radius
// tends to infinity as the projection gate squares up. Using tan(angle/2)
// keeps the intersection well conditioned even in this flat limit.
vec3 transport(vec2 uv) {
  float t=runningTime;
  float tall=1.-smoothstep(.60,1.37,screenAspect);
  // Level the gate as the title clears. By Zaandam the viewer can track
  // the buildings horizontally instead of chasing a rising, rolling strip.
  float bank=smoothstep(.0,1.66,t);
  float approach=smoothstep(.84,1.94,t);
  float align=smoothstep(2.44,3.82,t);
  float lockOn=smoothstep(3.06,4.22,t);
  float enter=smoothstep(3.36,4.21,t);
  float openGate=1.-lockOn;
  vec2 p=uv-.5;
  float ratio=1.435;
  float gateHeight=mix(.68,.317,tall);
  float height=mix(.478-.183*tall,.608-.278*tall,bank);
  height=mix(height,gateHeight/.72,approach);
  height=mix(height,1.026*max(1.,screenAspect/ratio)/.72,lockOn);
  float pitch=height*.72*ratio/.952;
  float centre=mix(.218+.06*tall,.5,approach);

  // A partial wrap around the roller with two tangent runs of free film.
  // Feed from the far shoulder and follow it into the flat gate.
  float swing=smoothstep(.18,1.96,t);
  float roll=mix(-.09,.055,swing)*(1.-align);
  float incline=mix(.51,.28,bank)*(1.-align);
  float yaw=mix(.38,.16,swing)*(1.-align);
  float bend=mix(1.70,1.34,bank)*(1.+.10*tall)*(1.-align);
  float focal=max(.98,screenAspect*1.61);
  vec2 v=vec2(p.x*screenAspect,uv.y-centre);
  vec2 d=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*v;
  float h=cos(incline), g=sin(incline);
  float c=cos(yaw), b=sin(yaw);
  float lens=focal*h;
  float q=d.x/(lens+g*d.y);
  float limit=q<0. ? -.85 : .85;
  float tip=(sin(limit)-b)/(bend+c-cos(limit));
  float hit=sign(q)*min(abs(q),abs(tip));
  float a=c-hit*b;
  float disc=a*a-hit*bend*(2.*(b+hit*c)+hit*bend);
  float root=hit/(a+sqrt(max(.0001,disc)));
  float u=root*bend;
  float turn=2.*atan(u);
  float theta=yaw+turn;
  float D=1.+2.*root*(b+c*u)/(1.+u*u);
  float run=(q-hit)*D/max(.06,cos(theta)-q*sin(theta));
  D+=run*sin(theta);
  float depth=D*lens/(lens+g*d.y);
  float across=(d.y*depth-g*lens*(D-1.))/(h*height);
  float arc=lens*(run+(abs(u)<.02 ? 2.*root*(1.-u*u/3.) : turn/bend));
  float s=stockPosition+arc/pitch;
  float id=floor(s+.5);
  vec2 frame=vec2(s-id,across);
  float margin=abs(across);
  vec2 gate=frame/vec2(.952,.72)+.5;
  vec2 footprint=max(fwidth(vec2(s,across)),vec2(.00008));
  float grain=speck(gl_FragCoord.xy+floor(t*24.))-.5;
  float focus=mix(1.035,1.,smoothstep(.65,1.94,t));
  float fog=smoothstep(.06,.29,abs(1./depth-focus))*(1.-align);
  float blur=.011*fog/height;
  float shutter=.0032*bank*(1.-smoothstep(3.08,3.56,t));
  float aa=max(footprint.y*.56,footprint.x*.45)+blur;
  float fade=1.-smoothstep(2.22,3.98,t);
  // Follow a single backlight just above the roller. The flare stays in
  // camera space while the holes cross it in stock space.
  float lampArc=mix(.35,-.155,smoothstep(.03,2.77,t))*min(screenAspect,1.6);
  float halfTurn=.5*bend*lampArc/lens;
  vec2 keyXZ=lampArc*(1.-halfTurn*halfTurn/6.)*vec2(cos(yaw+halfTurn),sin(yaw+halfTurn));
  float lampHeight=(.497+.054*tall)*height;
  vec2 key=focal*vec2(keyXZ.x,g*keyXZ.y+h*lampHeight)/(focal+h*keyXZ.y-g*lampHeight);
  vec2 lightRay=d-key;
  float distance2=dot(lightRay,lightRay);
  float lamp=exp(-distance2*15.);
  float beam=exp(-7.*abs(lightRay.y+.36*lightRay.x)-1.7*abs(lightRay.x));
  float glint=exp(-115.*abs(lightRay.y+.24*lightRay.x)-3.6*abs(lightRay.x));
  vec3 amber=vec3(1.,.617,.295);
  vec3 haze=(amber*(.18*lamp+.11*beam+.21*glint)+vec3(.62,.41,.20)*exp(-distance2*137.))*fade;
  vec3 room=vec3(.012,.021,.023);
  room+=vec3(.064,.144,.133)*exp(-7.*dot(p-vec2(.36,.08),p-vec2(.36,.08)));
  room+=vec3(.147,.107,.068)*exp(-6.*dot(p+vec2(.4,.28),p+vec2(.4,.28)));
  room+=vec3(.083,.107,.104)*exp(-3.8*abs(margin-.48)*height);
  room+=haze+amber*dust(v,t)*(.076+.59*lamp+.12*beam)*fade+grain*.019;
  if(margin>.51+aa) return room;

  // The same grazing reflection crosses both the emulsion and the rebate.
  vec3 normal=vec3(sin(theta),g*cos(theta),-h*cos(theta));
  vec3 viewRay=normalize(vec3(d,focal));
  vec3 mirror=reflect(viewRay,normal);
  float facing=clamp(-dot(normal,viewRay),0.,1.);
  float fresnel=.047+.953*pow(1.-facing,5.);
  float softbox=mirror.x-.64*mirror.y+.21-.67*swing;
  float soft=exp(-5.*softbox*softbox);
  float stripLight=exp(-115.*softbox*softbox);
  vec3 reflection=vec3(.63,.79,.84)*(.113*soft+.079*stripLight+fresnel*.26);
  reflection+=vec3(1.,.74,.52)*(.093*lamp+.029*beam);
  reflection*=1.-smoothstep(2.94,4.,t);
  float fibre=speck(vec2(floor(130.*s),floor(across*563.)))-.5;
  float gateD=gateBox(frame,vec2(.476,.36),.013*openGate);
  float onFilm=1.-smoothstep(-aa,aa,gateD);
  vec3 base=vec3(.018,.015,.012)+vec3(.068,.031,.013)*exp(-.9*abs(d.x));
  float edge=velvet(margin-.497,.0022,aa);
  vec2 perf=vec2((fract(8.*s+.5)-.5)*.1357,margin-.432);
  float hole=gateBox(perf,vec2(.0283,.0399),.007);
  // Project the far lip through the stock's thickness. On the returning
  // side it occludes a sliver of the lamp instead of glowing from within.
  vec3 tangent=vec3(cos(theta),g*sin(theta),h*sin(theta));
  vec2 offsetLip=vec2(dot(viewRay,tangent),sign(across)*dot(viewRay,vec3(0.,h,-g)));
  float back=gateBox(perf+.0037*offsetLip/max(.22,facing),vec2(.0283,.0399),.007);
  float softHole=max(aa,shutter);
  float cut=1.-smoothstep(-softHole,softHole,max(hole,back));
  float wall=1.-smoothstep(-softHole,softHole,hole)-cut;
  float bevel=clamp(.5+.25*perf.x/.0283+.44*perf.y/.0399,0.,1.);
  float gateLight=velvet(gateD-.003,.0025,aa);
  vec3 film=base*(1.+.15*fibre)+reflection;
  vec3 rimLight=mix(vec3(.49,.55,.5),vec3(1.,.71,.39),clamp(lamp*1.5*fade,0.,1.));
  film+=rimLight*(.077*gateLight+(.45+.62*soft)*edge+wall*bevel*.38);
  film+=rimLight*velvet(hole-.001,.0015,softHole)*bevel*.53;
  film+=amber*exp(-67.*(.5-margin))*(.053+lamp*fade*.44);
  film+=amber*velvet(margin-.481,.00085,aa)*.15;

  // Low-density edge printing in the rebate, never over a photograph.
  float mark=s*158.;
  float code=step(.46,speck(vec2(floor(mark),sign(across))))*velvet(fract(mark)-.5,.44,softHole*158.);
  float ink=velvet(frame.x+.235,.127,aa)*code*(1.-smoothstep(.001,.008,aa));
  float notch=velvet(frame.x-.39,.015,aa);
  film+=vec3(.71,.39,.13)*velvet(margin-.376,.0075,aa)*(.43*ink+.54*notch);
  vec3 image=base;
  float exposed=step(-.1,id)*step(id,5.1);
  if(id==5.) {
    // Let the rails travel out of shot instead of stretching the last
    // gate into a phone screen. Use the original negative for overscan.
    vec2 dims=vec2(textureSize(valley,0));
    float aspect=dims.x/dims.y;
    float fill=max(1.,screenAspect/aspect);
    // Stay within the negative until its edges have cleared the screen.
    float mount=gateHeight*max(1.,ratio/aspect);
    float settle=smoothstep(2.93,3.72,t);
    vec2 extent=vec2(aspect,1.)*mix(1.045*mount,fill,settle);
    // On a 3:4 tablet the frame and plate are equally wide. Keep a little
    // negative outside the lens while the roller still exposes its far edge.
    float guardBand=smoothstep(.66,1.,screenAspect/aspect)*(1.-smoothstep(3.42,3.83,t));
    if(aspect<ratio) extent*=1.+.146*guardBand;
    vec2 centreUV=vec2(.5-(screenAspect<=.75 ? .11 : 0.)*(1.-screenAspect/(aspect*fill)),.5/fill);
    vec2 at=mix(vec2(.5),centreUV,settle)+(gate-.5)*vec2(ratio,1.)*(.72*height)/extent;
    vec2 spot=(.74*footprint+blur)*vec2(pitch,height)*dims/extent;
    image=textureLod(valley,at,clamp(log2(max(spot.x,spot.y)),0.,5.)).rgb;
  } else if(exposed>.5) {
    vec4 crop=stockCrop[int(id)];
    vec2 span=min(vec2(ratio/crop.w,crop.w/ratio),vec2(1.))*crop.z;
    vec2 local=mix(crop.xy,gate,span);
    vec2 offset=vec2(mod(id,3.),1.-floor(id/3.));
    vec2 tex=(offset+clamp(local,.006,.994))/vec2(3.,2.);
    vec2 spot=(.72*footprint+blur)*span/vec2(.952,.72);
    float lod=clamp(log2(1024.*max(spot.x,spot.y)),0.,5.);
    image=textureLod(stock,tex,lod).rgb;
  }
  float density=1.-.24*fog-.20*smoothstep(.19,.62,abs(p.x));
  vec3 printColor=smoothstep(vec3(-.15),vec3(1.19),image);
  printColor*=vec3(.985,.987,.955)*density;
  // Keep the warm backlight on the perforations without veiling the print.
  printColor+=.68*reflection*(1.-.45*image);
  printColor+=amber*(.035+.27*image)*lamp*fade;
  printColor*=1.-.17*exp(-29.*abs(gateD));
  vec3 paper=mix(film,mix(printColor,image,enter),exposed*onFilm);
  paper+=(.39-.17*onFilm)*haze+grain*.024*openGate;
  vec3 light=room+fade*vec3(1.,.75,.445)*(.42*lamp+1.6*exp(-94.*distance2));
  paper=mix(paper,light,cut);
  vec3 result=mix(room,paper,velvet(across,.5,aa));
  result*=1.-mix(.54,.315,enter)*dot(p,p);
  vec3 target=textureLod(photograph,uv,0.).rgb*(1.-.315*dot(p,p));
  return mix(result,target,smoothstep(4.12,4.22,t));
}
`;
