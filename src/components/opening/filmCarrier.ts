import { pullDuration, slotCount } from "./newExposures";
import { firstLight } from "./firstLight";
import { filmGrade } from "./filmGrade";

// One camera pulls back from the whole projection into the reflected print.
export const filmCarrier = `
${firstLight}
uniform float aspect;
uniform sampler2D captions,nextPrint,rollPlate;
uniform float albumTime;
uniform vec4 gates[${slotCount}];
uniform float durations[${slotCount}];
const vec3 tungsten=vec3(1.,.718,.414);

float noiseAt(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z)-.5;
}
float bellCurve(float x) { return exp(-x*x); }
${filmGrade}
uniform vec3 gateView;
const vec3 linen=vec3(1.,.907,.762);
const vec3 peacock=vec3(.58,.892,.874);

// The side light comes from the same high left as the robot's real lamp.
// Only the reflected ray changes coordinate system, not the photographs.
vec3 catchLight(vec2 p,vec2 q,float take,float t){
  vec2 v=mix(p*vec2(1.72,1.86),q,take);
  float glide=smoothstep(1.32,4.85,t);
  float distance=length((v-vec2(.47,-.53))*vec2(.92,1.));
  float locus=1.58-.25*glide;
  float crown=exp(-1.8*dot(v-vec2(-.54,.63),v-vec2(-.54,.63)));
  float curve=bellCurve(4.6*(distance-locus));
  float outer=bellCurve(76.*(distance-locus-.092));
  float inner=bellCurve(51.*(distance-locus+.052));
  float sky=bellCurve((v.x-.25*v.y+.83-.09*glide)*3.5);
  float pin=exp(-57.*dot(v-vec2(-.426,.52),v-vec2(-.426,.52)));
  float film=smoothstep(1.7,3.84,t)*.21;
  float k=mix(film,1.,take);
  vec3 coat=peacock*crown*(.123*curve+.063*inner);
  coat+=linen*(crown*(.157*outer+.054*sky)+.063*sky+.122*pin*take);
  return k*coat;
}

vec3 develop(vec2 uv,vec2 q,float reveal) {
  float t=runningTime;
  vec2 p=uv-.5;
  float r2=dot(p,p);
  vec2 st=gateView.xy+p*gateView.z;
  vec2 coord=clamp(st,0.,1.);
  vec2 scale=vec2(aspect,1.);
  vec4 mark=texture2D(captions,coord);
  // Do not interpolate plate IDs along cut edges as the print recedes.
  ivec2 pixels=textureSize(captions,0);
  float field=texelFetch(captions,min(ivec2(coord*vec2(pixels)),pixels-1),0).g;
  int slotId=int(floor(field*31.875+.5))-1;
  int index=clamp(slotId,0,${slotCount-1});
  int shot=slotId<14?slotId:-1;
  float depth=shot<0?mark.b:0.;
  vec4 gate=gates[index];
  float duration=durations[index];
  bool first=duration<0. && slotId>=0;
  bool after=!first && slotId>=0 && albumTime>=gate.w;
  float named=slotId<0?0.:smoothstep(gate.z,gate.z+${pullDuration},albumTime);
  float extra=smoothstep(gate.w,gate.w+abs(duration),albumTime);
  float advance=first||after?extra:named;
  float seam=(coord.y-gate.x)/gate.y-advance;
  vec2 shift=vec2(0.,gate.y*(slotId>=14?.18:.13));
  vec2 outgoing=coord-shift*advance;
  vec2 incoming=coord+shift*(1.-advance);
  float lift=smoothstep(.0,.055,advance)*(1.-smoothstep(.945,1.,advance));
  float mask=advance<=0.?0.:advance>=1.?1.:1.-smoothstep(-.012,.012,seam);
  vec2 at=mix(outgoing,incoming,mask);
  vec3 original=texture2D(valley,at,1.29*depth).rgb;
  vec3 replacement=texture2D(nextPrint,at).rgb;
  vec3 reserve=texture2D(rollPlate,at,1.29*depth).rgb;
  float developed=first ? 0. : after ? named : mask;
  float rollMix=first?1.-mask:after?mask:0.;
  vec3 base=mix(mix(original,replacement,developed),reserve,rollMix);
  float ink=shot<0?0.:mark.r*(1.-smoothstep(0.,.06,named))+mark.b*smoothstep(.53,.95,named);
  if(after) ink*=1.-smoothstep(0.,.08,extra);
  float side=smoothstep(.035,.215,abs(st.y-.5));
  float edgeFall=smoothstep(.32,.61,length(p*vec2(.93,1.02)));
  vec3 lit=base*(1.-.38*r2)*(1.-.114*side);
  lit=gradePrint(lit,base,max(developed,rollMix)>.5 ? -1 : shot,side,r2);
  // Edge of the next print catches light, and shades only the frame behind it.
  lit*=1.-lift*(.23*bellCurve(seam*53.)+.145*bellCurve((seam-.035)*12.));
  lit+=lift*vec3(.16,.126,.08)*bellCurve((seam+.009)*131.);
  float timeFade=1.-smoothstep(3.74,4.76,t);
  float arc=exp(-3.6*dot(p-vec2(-.28,.38),p-vec2(-.28,.38)));
  float open=smoothstep(.65,2.68,t);
  float halfHeight=mix(aspect<.73?.092:.113,.57,open);
  float d=abs(p.y)-halfHeight;
  float shade=smoothstep(-.056,.085,d);
  vec3 bounce=textureLod(valley,coord,6.7).rgb;
  float edge=bellCurve(d*17.)*(1.-smoothstep(.5,1.,open));
  lit=mix(lit,vec3(.013,.015,.017)+bounce*.037,shade);
  lit+=.053*edge*linen;
  lit*=1.-(1.-smoothstep(.57,1.32,t))*.51;
  lit*=1.-depth*(.306+.369*edgeFall);
  lit*=1.-.46*smoothstep(.37,.52,-p.y)*open;
  float letters=smoothstep(2.43,3.02,t)*(1.-smoothstep(3.93,4.43,t));
  lit=mix(lit,vec3(1.,.985,.95),ink*letters*(1.-shade)*.966);
  // The moving light passes through the room, not through separate strips.
  vec2 shaft=uv-vec2(-.105,1.158);
  float theta=atan(shaft.y,shaft.x)+1.07-.37*smoothstep(.76,4.55,t);
  float air=bellCurve(theta*4.1)*exp(-1.68*length(shaft));
  float rays=.65+.12*cos(46.*theta)+.21*cos(theta*16.+.1*t)+.035*cos(theta*97.);
  vec2 motes=uv*scale*26.+t*vec2(.1,-.041);
  vec2 cell=floor(motes);
  vec2 spot=fract(motes)-.50-.59*vec2(noiseAt(cell+47.),noiseAt(cell-19.));
  float dust=bellCurve(length(spot)*22.)*smoothstep(.32,.5,noiseAt(cell));
  float shaftPower=.77-.50*smoothstep(2.,4.18,t);
  float pool=.086;
  vec3 room=tungsten*(shaftPower*air*(rays+.62*dust)+pool*arc);
  lit+=room*(1.-lit)*(.37+.63*timeFade);
  // A warm oblique patch develops on the film before concentrating on glass.
  vec2 lightPatch=uv-mix(vec2(.16,.82),vec2(.267,.694),smoothstep(2.2,4.75,t));
  vec2 ray=vec2(dot(lightPatch,vec2(.80,-.60)),dot(lightPatch,vec2(.60,.80)));
  float warmth=falloff(ray.x*2.75)*(.13*falloff(ray.y*7.)+.069*falloff(ray.y*21.));
  lit+=lampGold*warmth*(1.-lit)*smoothstep(1.48,3.77,t)*(1.-reveal);
  lit*=1.-.17*edgeFall*open;
  lit+=catchLight(p,q,reveal,t)*(1.-lit);
  return lit+.014*noiseAt(gl_FragCoord.xy);
}
`;
