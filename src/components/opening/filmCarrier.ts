import { filmGrade } from "./filmGrade";
import { matTop, matHeight, filmMargin } from "./filmPosition";

// One camera pulls back from the whole projection into the reflected print.
export const filmCarrier = `
uniform float runningTime, aspect;
uniform sampler2D captions;
const vec3 tungsten=vec3(1.,.718,.414);

float noiseAt(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z)-.5;
}
float bellCurve(float x) { return exp(-x*x); }
float filmCount() {return aspect<.73 ? 5. : aspect<1.29 ? 4. : 3.;}
${filmGrade}
uniform vec3 gateView;
const float matTop=${matTop}, matH=${matHeight}, matLeft=${filmMargin};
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
  float rows=filmCount();
  float row=((1.-st.y)-matTop)/matH;
  float side=clamp(floor(row*rows),0.,rows-1.)-floor((rows-1.)*.5);
  vec2 coord=clamp(st,0.,1.);
  vec2 center=vec2(.5,1.-matTop-.5*matH);
  vec2 scale=vec2(aspect,1.);
  vec2 halfSize=vec2(.5-matLeft,.5*matH);
  vec2 inside=(halfSize-abs(st-center))*scale;
  float unit=min(matH/rows,aspect/(rows>4.5?2.42:rows>3.5?3.3:4.3));
  float frameDistance=min(inside.x,inside.y)/unit;
  float printMask=smoothstep(-.004,.004,frameDistance);
  vec3 base=texture2D(valley,coord).rgb;
  vec3 lit=base*(1.-.40*r2)*mix(1.,.882,step(.5,abs(side)));
  lit=gradePrint(lit,base,st.x,side,r2);
  float diagonal=p.x-.27*p.y;
  float passing=bellCurve((diagonal+.64-.69*smoothstep(.38,4.66,t))*3.6);
  float timeFade=1.-smoothstep(3.74,4.76,t);
  float arc=exp(-3.6*dot(p-vec2(-.28,.38),p-vec2(-.28,.38)));
  vec3 metal=base*(.83+.43*passing+.22*arc);

  // A ribbon of light opens into a wide projection. Keep the print still.
  float open=smoothstep(.68,2.60,t);
  float halfHeight=mix(aspect<.73?.079:.098,.54,open);
  float d=abs(st.y-center.y)/gateView.z-halfHeight;
  float shade=smoothstep(-.044,.068,d);
  vec3 bounce=textureLod(valley,clamp(st,center-.88*halfSize,center+.88*halfSize),7.3).rgb;
  float spill=exp(-6.*abs(frameDistance));
  metal=mix(metal,vec3(.012,.014,.017),shade);
  metal+=bounce*(.18*spill+.09*exp(-2.*abs(frameDistance)))*(1.-shade);
  float edge=bellCurve(d*17.)*(1.-smoothstep(.5,1.,open));
  lit=mix(lit,vec3(.016,.018,.02)+bounce*.043,shade);
  lit+=.063*edge*linen;
  lit=mix(metal,lit,printMask);
  lit*=1.-(1.-smoothstep(.57,1.32,t))*.51;

  vec4 text=texture2D(captions,coord);
  vec2 bounds=text.gb/max(.001,text.r);
  float fits=smoothstep(.001,.031,.5*gateView.z-max(gateView.x-bounds.x,bounds.y-gateView.x));
  float foot=1.-matTop-(floor(row*rows)+1.)*matH/rows;
  float baseline=(foot-gateView.y)/gateView.z;
  float clear=smoothstep(-.438,-.404,baseline)*(1.-smoothstep(.407,.47,baseline));
  float show=2.16;
  float letters=smoothstep(show,show+.59,t)*(1.-smoothstep(3.93,4.43,t));
  lit=mix(lit,vec3(1.,.985,.95),text.r*letters*fits*clear*(1.-shade)*.965);
  // The moving light passes through the room, not through separate strips.
  vec2 shaft=uv-vec2(-.105,1.158);
  float theta=atan(shaft.y,shaft.x)+1.07-.37*smoothstep(.76,4.55,t);
  float air=bellCurve(theta*4.1)*exp(-1.68*length(shaft));
  float rays=.65+.12*cos(46.*theta)+.21*cos(theta*16.+.1*t)+.035*cos(theta*97.);
  vec2 motes=uv*scale*26.+t*vec2(.1,-.041);
  vec2 cell=floor(motes);
  vec2 spot=fract(motes)-.50-.59*vec2(noiseAt(cell+47.),noiseAt(cell-19.));
  float dust=bellCurve(length(spot)*22.)*smoothstep(.32,.5,noiseAt(cell));
  float shaftPower=.77;
  float pool=.086;
  vec3 room=tungsten*(shaftPower*air*(rays+.62*dust)+pool*arc);
  lit+=room*(1.-lit)*(.37+.63*timeFade);
  lit+=catchLight(p,q,reveal,t)*(1.-lit);
  return lit+.014*noiseAt(gl_FragCoord.xy);
}
`;
