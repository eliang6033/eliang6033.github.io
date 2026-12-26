import { firstLight } from "./firstLight";
import { earthShader } from "./earthShader";

// The contact sheet and the satellite texture are sampled in display space. Use the
// same response curve for the glass, anodised rings and satin ceramic.
export const studioShader = `
varying vec3 n,v,p,world;
varying float materialIndex, lensExtent;
layout(location=1) out highp vec4 lensData;
uniform float focalDistance, planetIn;
uniform vec3 headCentre, headAxis;
uniform float alive,focus,longitude,softness,roomLight,passage,discRadius,daylight;
uniform sampler2D earth,studio;
uniform vec4 framing;
uniform vec2 screenSize;
// Keep the original 3:4 reflection framing independently of the wide plate.
vec2 reflectionUV(vec2 uv){
  return vec2(.5+(uv.x-.5)*768./max(768.,float(textureSize(studio,0).x)),uv.y);
}
const vec3 sun = vec3(1.,.811,.536);
const vec3 fill = vec3(.61,.835,.82);
float grain(vec2 q){
  vec3 a = fract(q.xyx*vec3(.1031,.1030,.0973));
  a += dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z)-.5;
}
float bell(vec3 r,vec3 d,float k){return pow(max(dot(r,normalize(d)),0.),k);}
float band(float x,float a,float radius,float edge){return 1.-smoothstep(radius,radius+edge,abs(x-a));}

// The high alpine sky is the softbox; darker spruce and rock fill the
// lower hemisphere. Use the actual valley for each specular reflection.
vec3 landscape(vec3 r,float lod){
  vec2 uv = vec2(.5,.495)+vec2(r.x*.49,r.y*.369);
  vec3 valley = textureLod(studio,reflectionUV(uv),max(5.5,lod)).rgb;
  return mix(vec3(.37,.48,.53),valley,roomLight);
}
vec3 skylight(vec3 r,float spread){
  float cloud=bell(r,vec3(-.62,.63,.25),8.-15.*spread);
  float ridge=bell(r,vec3(.89,.42,-.14),17.-40.*spread);
  return vec3(.94,.979,1.)*(cloud+.52*ridge);
}
${firstLight}
${earthShader}


// Keep the disc intact while the space around it takes on the soft green
// of the page. No additive light: even at the limb the exposure is bounded.
vec3 daylightTransfer(vec3 c, vec2 xy) {
  float d = length(xy);
  float edge = .018 + .08 * softness;
  float outside = smoothstep(1.-edge,1.+edge,d);
  float sky = .5 + .5 * dot(xy / (1.+d),vec2(-.69,.72));
  vec3 air = mix(vec3(.35,.49,.45),vec3(.79,.87,.78),sky);
  vec3 shade = mix(vec3(.16,.27,.24),vec3(.53,.64,.59),sky);
  return mix(mix(c,shade,softness),mix(c,air,daylight),outside);
}

// One continuous piece of optical glass. Only the reflected Earth is round.
// The peripheral reflections follow the asymmetric lens, not the planet.
vec3 objective(vec3 R,vec3 V,bool primary){
  // The solid is mirrored at the bridge, but the map and the light are not.
  vec2 uv = vec2(primary ? -p.x : p.x, p.y)/.389;
  float visible = primary?planetIn:0.;
  float through = primary?passage:0.;
  float e = lensExtent;
  vec2 q = uv + .13*V.xy;
  float y = q.y;
  float top = smoothstep(.02,.96,y);
  float bottom = smoothstep(.17,1.,-y);
  float wash = .4+.6*smoothstep(-.8,.94,y-.52*q.x);
  float shoulder = smoothstep(.66,.92,e)*(1.-smoothstep(.92,1.,e));
  float fade = 1.-smoothstep(.86,1.,e);
  vec3 jade = vec3(.018,.381,.25);
  vec3 c = vec3(.001,.037,.025) + jade*(.057+.128*wash+.022*bottom);
  c += jade*(.11+.19*bottom)*shoulder;
  c *= .29+.71*fade;
  // A trace of the same sky in the left pane before the Earth resolves.
  if (primary) {
    float skyY = y-.122 + .052*q.x*q.x;
    float far = smoothstep(.09,.92,-q.x);
    float dusk = .14+.86*falloff((q.x-.31)*2.3);
    float mist=weatherNoise(q*vec2(3.,17.))+.43*weatherNoise(q*vec2(8.,33.));
    float land= .083*weatherNoise(vec2(8.*q.x,0.))+.014*weatherNoise(vec2(32.*q.x,0.));
    float coast=smoothstep(-.139,-.093,skyY-land-.065*far);
    vec3 sky = vec3(.008,.266,.56)*far*falloff((skyY-.124)*4.6);
    sky += vec3(.0,.113,.112)*falloff(skyY*3.5);
    sky += lampGold*dusk*(.23*falloff(skyY*7.)+.48*falloff(skyY*24.));
    sky += lampCore*.57*falloff((q.x-.31)*12.)*falloff(skyY*44.);
    sky *= .89+.36*mist;
    vec3 ground=jade*(.06+.14*mist);
    ground+=lampGold*.059*dusk*falloff((skyY+.15)*13.);
    c+=mix(ground,sky,coast)*fade*(1.-smoothstep(0.,.78,visible));
  }
  c *= 1.-through;
  if (visible>.001) {
    vec2 xy = uv/discRadius;
    float d = length(xy);
    float dawn = smoothstep(-.57,.85,xy.y-xy.x);
    float haze = .017+.15*softness*(1.-through);
    if (d < 1.+haze) {
      vec3 planet = globe(xy/max(1.,d));
      float boundary = 1.-smoothstep(1.-haze,1.+haze*.45,d);
      c = mix(c,planet,visible*boundary);
    }
    float morning=1.-sunElevation();
    c += visible*(.16+.84*dawn)*(1.-.7*morning)*vec3(.48,.89,.79)*(.43*band(d,1.,.002,haze)+.13*band(d,1.,.01,.18));
    // Thin scattering layer on the terminator; the core is fixed to the limb.
    float angle=length(xy/max(d,.001)-sunriseAxis);
    float crest=falloff(angle*2.45);
    float solar=falloff(length(xy-sunriseAxis)*18.);
    float skyglow=falloff((d-1.)*7.8);
    float mist=falloff((d-1.)*32.);
    float glimmer=smoothstep(6.87,7.52,runningTime)*(1.-smoothstep(7.73,8.25,runningTime));
    vec3 radiance=lampGold*(crest*(.56*skyglow+.46*mist)+.52*falloff(length(xy-sunriseAxis)*5.));
    float aureole=falloff((d-1.009)*57.)*falloff(angle*1.38);
    radiance+=vec3(1.,.43,.118)*(.62*aureole+.41*crest*skyglow);
    radiance+=lampCore*(solar*3.12+.86*crest*mist);
    c+=(1.-c)*(1.-exp(-glimmer*radiance));
  }

  // Broad grazing highlights above the eye, with a much softer return
  // below. These fade before we pass the glass, leaving the dawn intact.
  float gloss = (1.-.91*visible)*(1.-through);
  float arc = falloff((q.x+.62)*3.46)*top;
  float strip = e-.862-.026*q.x;
  vec3 sheen = vec3(.41,1.,.843) * (arc*(.94*falloff(strip*48.)+
    .195*falloff((e-.86)*16.)) + .045*top*shoulder);
  sheen += vec3(.15,.84,.58)*(.175*bottom+.08*top)*falloff((e-.935)*65.);
  sheen += .072*landscape(R,5.85)*vec3(.26,1.,.89);
  sheen += vec3(.055,.105,.084)*falloff((e-.799)*41.)*top;
  c += gloss*sheen;
  return primary && daylight>0. ? daylightTransfer(c,uv/discRadius) : c;
}

// Polished acetate: embedded warm flecks stay locked to each moulding.
// A narrow reflection along the rolled edge separates it from the mask.
vec3 tortoise(vec3 N,vec3 R,float key,float footprint){
  vec2 at = p.xy+vec2(.18*p.z,.04*p.z) + vec2(.52,.23)*sign(world.x);
  vec2 flow = vec2(weatherNoise(at*6.5),weatherNoise(at.yx*5.8));
  float speck = weatherNoise(26.*at+flow*2.3);
  float amber = weatherNoise(11.*at+flow*1.65)+.36*speck;
  vec3 base = vec3(.028,.013,.006) + .018*key;
  base += vec3(.212,.068,.013)*smoothstep(.112,.53,amber);
  base += vec3(.057,.023,.006)*smoothstep(.23,.485,speck)*smoothstep(-.02,.24,amber);
  vec3 env = landscape(R,6.7);
  float polish = .045+.20*abs(N.x)+.37*abs(N.y);
  vec3 edge = vec3(1.,.914,.811)*(.65*bell(R,vec3(-.15,.91,-.27),9.)
    + .46*bell(R,vec3(.76,.57,-.2),15.) + .36*bell(R,vec3(-.66,.60,.55),20.));
  edge += vec3(.93,.61,.31)*.36*bell(R,vec3(.18,-1.,-.36),16.);
  vec3 c = base+env*polish+edge;
  return c + vec3(.008)*weatherNoise(at*170.)*(1.-smoothstep(.002,.007,footprint));
}

// The head is a moving capsule. Find the nearest point on its axis to
// the daylight ray and widen the penumbra with distance to the receiver.
float headShade(vec3 light) {
  vec3 q=world-headCentre;
  float angle=dot(light,headAxis);
  float s=clamp((dot(q,headAxis)-angle*dot(q,light))/(1.-angle*angle),-.724,.724);
  q-=s*headAxis;
  float t=max(0.,-dot(q,light));
  float d=length(q+t*light);
  float softness=.046+.145*t;
  return 1.-smoothstep(.91-softness,.91+softness,d);
}

// The environment is a photograph rather than an HDR cube. The treeline
// crosses it just below halfway up. Fold the rear hemisphere onto the plate
// with a small azimuth offset, keeping the ridge continuous around a bevel.
vec3 valleyFinish(vec3 r,float roughness) {
  vec2 uv=vec2(.5+.46*r.x-.13*r.z,.46+.41*r.y);
  vec3 sampleColor=textureLod(studio,reflectionUV(uv),max(5.7,roughness)).rgb;
  return mix(vec3(.35,.44,.47),sampleColor,roomLight);
}

// Object-space satin enamel. Suppress each scale before it falls below
// one pixel: a distant moving part must not sparkle like sand.
vec3 enamel(vec3 N,vec3 V,vec3 light,float shadow,float footprint) {
  vec2 uv=p.xy+vec2(.51,.83)*p.z;
  float resolved=1.-smoothstep(.006,.023,footprint);
  vec2 peel=vec2(weatherNoise(uv*44.),weatherNoise(uv.yx*49.+13.))*resolved;
  vec3 coatNormal=normalize(N+vec3(.026*peel,0.));
  vec3 reflected=reflect(-V,coatNormal);
  float facing=clamp(dot(N,V),0.,1.);
  float grazing=pow(1.-facing,3.);
  float sky=.5+.5*N.y;
  vec3 dome=textureLod(studio,reflectionUV(vec2(.5+.37*N.x,.82)),6.).rgb;
  vec3 meadow=textureLod(studio,reflectionUV(vec2(.5+.38*N.x,.139)),6.).rgb;
  vec3 spruce=textureLod(studio,vec2(.5+.43*N.x,.21),5.).rgb;
  vec3 ground=vec3(.049,.054,.039)+.145*meadow+.122*spruce;
  vec3 overhead=vec3(.284,.295,.313)+.286*dome;
  float key=max(0.,dot(N,light))*(1.-.88*shadow);
  float back=max(0.,dot(N,normalize(vec3(-.91,.42,-.49))));
  // Sum the broad sources before returning to the plate's display space.
  vec3 diffuse=mix(ground,overhead,sky)+vec3(1.,.956,.861)*(.774*key+.183*back);
  vec3 c=vec3(.963,.965,.949)*sqrt(diffuse);
  float lod=3.81+1.3*peel.y+1.45*(1.-resolved);
  vec3 coat=valleyFinish(reflected,lod);
  c=mix(c,coat*(.82+.58*coat),.123+.38*grazing);
  vec2 plateUV=(gl_FragCoord.xy/screenSize+.026*N.xy)*framing.xy+framing.zw;
  vec3 bounce=textureLod(studio,plateUV,6.).rgb;
  c=mix(c,bounce,roomLight*(.29*grazing+.04*(1.-sky)));
  c+=vec3(.843,.946,1.)*(.06+.14*sky)*grazing;
  c+=skylight(reflected,.086)*.094;
  c+=vec3(1.,.94,.825)*(.64*bell(reflected,light,185.)+.126*bell(reflected,light,24.))*(1.-shadow);
  c+=sun*.25*bell(reflected,vec3(-.84,.39,-.33),36.);
  return c+.024*peel.x;
}

void main(){
  vec3 N=normalize(n), V=normalize(v);
  if(dot(N,V)<0.) N=-N;
  vec3 R=reflect(-V,N);
  float rim=pow(1.-clamp(dot(N,V),0.,1.),2.7);
  vec3 light=normalize(vec3(-.68,.94,.18));
  float shadow=world.y < -.85 ? headShade(light)*(1.-smoothstep(-1.25,-.85,world.y)) : 0.;
  float key=max(0.,dot(N,light))*(1.-.84*shadow);
  float sky=dot(N,vec3(.0,.8,.29))*.5+.5;
  float m=materialIndex;
  vec3 c;
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  float grainValue=weatherNoise((p.xy+p.z*vec2(.531,.85))*155.)*
    (1.-smoothstep(.003,.009,footprint));
  if (m<.5) {
    c=enamel(N,V,light,shadow,footprint)+.043*grainValue;
    if (world.y < -1.37) {
      // The torso and shoulder caps rotate together, so use local coordinates
      // for their opposing contact shadows rather than a fixed screen mask.
      if (p.z < -1.54) {
        float collar=1.-smoothstep(.566,.79,length(p.xy));
        vec3 toJoint=vec3(abs(p.x)-1.475,(p.z+2.305)*.89,p.y);
        float socket=1.-smoothstep(.67,.98,length(toJoint));
        float seat=length(vec2(max(0.,abs(p.x)-.478),p.z+2.64));
        c*=1.-.61*collar-.51*socket;
        c*=1.-.38*(1.-smoothstep(.182,.285,seat))*smoothstep(.75,1.1,-p.y);
        c*=1.-.21*band(p.z,-1.76,.003,.026);
        c*=1.-.19*max(band(p.z,-3.25,.023,.042),band(p.z,-3.58,.023,.042));
      } else {
        float cap=smoothstep(-3.2,-2.9,world.y)*smoothstep(-.715,-.58,p.y);
        float outward=sign(world.x)*p.x;
        float socket=smoothstep(.06,.58,-outward);
        c*=1.-cap*(.48*socket+.23*band(outward,.059,.008,.045));
      }
      c*=1.-.16*shadow;
      c*=.842+.158*smoothstep(-2.87,-1.61,world.y);
    } else {
      float rimDistance=length(vec2(max(abs(p.x)-.724,0.),p.y));
      if(p.z>.57) c*=.50+.50*smoothstep(.66,.733,rimDistance);
      float bearing=length(p.yz+vec2(.06,.07));
      c*=1.-.39*smoothstep(1.38,1.5,abs(p.x))*(1.-smoothstep(.354,.486,bearing));
      c*=1.-.26*band(p.z,.301,.004,.028);
      c+=.047*band(p.z,.318,.001,.008)*key;
    }
  } else if(m<1.5){
    vec2 loc=vec2(abs(p.x)-.647,p.y);
    float border=.68-length(vec2(max(abs(p.x)-.724,0.),p.y));
    vec2 q=abs(loc+vec2(.0,.028))*vec2(1.+.14*loc.y,1.);
    float shade=length(max(q-vec2(.218,.205),0.));
    c=vec3(.055,.058,.057)+.022*sky+.011*key;
    c+=valleyFinish(R,5.6)*.036+grainValue*.049;
    c*=.26+.74*smoothstep(.25,.356,shade);
    c*=.52+.48*smoothstep(.0,.103,border);
  } else if(m>11.5){
    c=vec3(.012,.022,.017)+.056*valleyFinish(R,5.6)+.036*key;
    c+=vec3(.53,.74,.67)*(.51*bell(R,vec3(-.43,.89,-.1),11.)+.26*bell(R,vec3(.1,-1.,.1),13.));
  } else if(m>10.5){
    c=vec3(1.,.735,.396)*(.24+.47*sky+.46*key+.35*skylight(R,.1));
    c+=lampCore*(.56*bell(R,vec3(.1,.5,.8),11.)+.31*bell(R,vec3(0.,-.8,.6),9.));
  } else if(m>9.5){
    c=vec3(.92,.88,.81)*(.34+.38*sky+.48*key+.36*skylight(R,.08));
  } else if(m>8.5){
    c=tortoise(N,R,key,footprint);
  } else if(m<2.5 || m>6.5) {
    // Fine concentric machining catches a moving streak across the bevel.
    float brush=weatherNoise(vec2(length(p.xy)+.64*p.z,.032*p.z)*178.)*
      (1.-smoothstep(.002,.008,footprint));
    vec3 metal = m>7.5 ? vec3(.47,.508,.525) : (m>6.5 ? vec3(.72,.45,.24) : vec3(1.,.817,.569));
    // Pre-filter tightly curved rims by the angular width of a pixel too.
    float slope=max(length(dFdx(R)),length(dFdy(R)));
    float lod=(m>7.5 ? 3.57 : 3.06)+1.18*brush+1.42*smoothstep(.003,.025,footprint);
    vec3 env=valleyFinish(R,max(lod,log2(1.+slope*298.)));
    vec3 lobe=.077+.066*sky+.095*key+.092*brush+.029*grainValue+env*(.81*env+.34);
    lobe+=.59*skylight(R,.045)+.203*sun*pow(max(-R.y,0.),4.)+vec3(.21)*rim;
    lobe+=.43*bell(R,vec3(.7,.62,-.23),16.)+1.57*bell(R,vec3(-.84,.39,-.33),38.);
    lobe+=1.35*bell(R,light,318.)*(1.-shadow);
    c = metal*lobe+vec3(.41,.376,.30)*bell(R,vec3(-.55,.45,.65),105.);
    if (world.y < -1.0) {
      c*=(.71+.29*smoothstep(.18,.67,length(world.xz)))*(1.-.26*shadow);
      if (world.y < -1.61) c*=1.-.44*smoothstep(.91,1.22,abs(world.x));
    }
  } else if(m<3.5){
    c=vec3(.019,.024,.022)+.046*key+.037*sky+.095*rim+.039*skylight(R,.07)+.016*grainValue;
  } else if(m<4.5) {
    c=objective(R,V,m>4.1);
  } else if(m<5.5){
    c=mix(vec3(.35,.181,.085),vec3(1.6,1.16,.51),alive);
  } else {
    vec2 slots=p.xy*22.;
    slots.x+=.5*mod(floor(slots.y),2.);
    float perforation=smoothstep(.22,.37,length(fract(slots)-.5));
    c=vec3(.031,.044,.042)+vec3(.119,.125,.113)*perforation*(.82+.32*key);
  }
  // Follow a sloped pool of light in the moving head's own coordinates.
  // Brass flashes on the bevel; the recessed bridge only takes a soft wash.
  if (runningTime>4.26 && runningTime<7.68 && world.y>-.72) {
    float k=acrossBridge();
    vec2 pos=vec2(dot(world-headCentre,headAxis),world.y-headCentre.y);
    vec2 spot=vec2(.647-1.294*k,0.)+sunriseAxis*mix(.33,.31,k);
    spot.y+=.069*sin(k*3.141593);
    vec2 delta=pos-spot;
    float litTime=smoothstep(4.28,5.28,runningTime)*(1.-smoothstep(6.83,7.67,runningTime));
    float soft=falloff((delta.x+.54*delta.y)*3.74)*falloff(delta.y*3.);
    float highlight=falloff(length(delta)*8.2);
    float rimCatch=falloff((delta.x+.57*delta.y)*19.)*falloff(delta.y*4.5);
    float brass=(m>1.5 && m<2.5) || (m>6.5 && m<8.5) ? 1. : 0.;
    float lens=m>3.5 && m<4.5 ? 1. : 0.;
    vec3 glint=lampCore*brass*(rimCatch*(.84+1.1*rim)+highlight*.42);
    glint+=lampGold*(soft*(.095+.51*brass)+highlight*(.105+.16*lens));
    glint*=1.-.79*passage;
    c+=litTime*glint*max(vec3(0.),1.-c*.68);
  }
  // Compress only the highlights, retaining the warm shoulder of daylight.
  vec3 excess=max(c-.76,vec3(0.));
  c = min(c,vec3(.76))+.24*(1.-exp(-4.16*excess));
  float depth = abs(v.z-focalDistance);
  // Hold both objectives, the neck and the shoulders in the same focal band.
  float coc = .25*smoothstep(1.68,3.98,depth);
  // Once the lens fills the frame, the reflected disc is our focal plane.
  float outer = smoothstep(discRadius,discRadius+.33,length(p.xy)/.389);
  float blur = (m>4.1 && m<4.5) ? outer : 1.;
  coc = mix(coc,blur,passage)*(1.-daylight);
  gl_FragColor = vec4(c,1.);
  lensData = vec4(coc, (m>3.5 && m<4.1) ? 1.-lensExtent : 0., 0.,1.);
}
`;
