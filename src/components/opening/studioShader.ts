import { earthShader } from "./earthShader";

// The valley and the satellite texture are sampled in display space. Use the
// same response curve for the glass, anodised rings and satin ceramic.
export const studioShader = `
varying vec3 n,v,p,world;
varying float materialIndex;
layout(location=1) out highp vec4 lensData;
uniform float focalDistance;
uniform vec3 headCentre, headAxis;
uniform float alive,focus,longitude,softness,roomLight,passage,discRadius,daylight;
uniform sampler2D earth,studio;
uniform vec3 plate;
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
  vec3 valley = texture2D(studio,reflectionUV(uv),lod).rgb;
  return mix(vec3(.37,.48,.53),valley,roomLight);
}
vec3 skylight(vec3 r,float spread){
  float cloud=bell(r,vec3(-.62,.63,.25),8.-15.*spread);
  float ridge=bell(r,vec3(.89,.42,-.14),17.-40.*spread);
  return vec3(.94,.979,1.)*(cloud+.52*ridge);
}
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

// Curved front element, moving diaphragm and a second smaller reflection
// from the rear element. The Earth lives behind both reflections.
vec3 objective(vec3 R,vec3 V,float rim,bool primary){
  vec2 uv = p.xy/.389;
  float r = length(uv);
  float theta = atan(uv.y,uv.x);
  float wake = alive*(.78+.22*focus);
  float visible = primary?focus:0.;
  float through = primary?passage:0.;
  vec3 jade = vec3(.205,.755,.587);
  vec2 centre = V.xy*.116*(1.-visible);
  vec2 aperture = uv-centre;
  float a = atan(aperture.y,aperture.x);
  float radius = length(aperture);
  float stepAngle = 6.283185/11.;
  float twist = a+.63*wake-1.23*visible+.42*radius;
  float blade = fract(twist/stepAngle);
  float pupil = radius*cos((blade-.5)*stepAngle);
  float stop = .20+.185*wake+.415*visible;
  float iris = smoothstep(stop-.009,stop+.005,pupil)*(1.-smoothstep(.715,.85,r));
  float feather = smoothstep(.0,.045,blade)*(1.-smoothstep(.965,1.,blade));
  float facing = .52-.4*sin(a+.38);
  float ridges = .5+.5*cos(310.*radius+5.*blade);
  vec3 c = vec3(.009,.022,.027) + jade*.018*wake;
  c += iris*(vec3(.014,.023,.024)+vec3(.24,.43,.395)*(.29+.36*wake)*facing*
    (feather*(.57+.36*blade+.08*ridges)+.22*band(blade,.067,.005,.016)));
  c += jade*(.13+.23*wake)*facing*band(pupil,stop+.014,.002,.017);
  float diffusion = 1.-smoothstep(.5,.97,r);
  c += jade*(.04+.09*wake)*diffusion*facing;
  float optic = band(r,.864,.003,.008)+.5*band(r,.915,.006,.012)+band(r,.953,.002,.005);
  c += jade*(.122*optic+.135*band(r,.713,.008,.035))*(.73-.47*uv.y);
  c += vec3(.88,.69,.38)*.38*band(r,.794,.001,.006)*smoothstep(-.2,.9,uv.y-uv.x);
  c += vec3(.27,.56,.54)*(.8+.2*sin(182.*theta))*.069*band(r,.9,.055,.01);
  c *= 1.-.90*smoothstep(.93,1.,r);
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
    c += visible*(.16+.84*dawn)*vec3(.48,.89,.79)*(.43*band(d,1.,.002,haze)+.13*band(d,1.,.01,.18));
  }

  float gloss = (1.-.79*visible)*(1.-through);
  // The same ridgeline in both eyes. As the iris opens, refract the
  // reflected cloud band into the limb, then let the day map take over.
  float bend = smoothstep(.0,.78,visible);
  vec2 sight = mix(R.xy,uv,.52+.48*bend);
  vec2 valleyUV = vec2(.5,.51)+sight*vec2(.545,.351);
  valleyUV.y += (.048+.26*bend)*dot(sight,sight);
  vec3 env = texture2D(studio,reflectionUV(clamp(valleyUV,.001,.999))).rgb*roomLight;
  float coat = smoothstep(.065,.93,r);
  vec3 reflected = env*env*mix(vec3(.83,.92,.86),vec3(.52,.97,1.),coat)*(.56+.11*coat);
  reflected += skylight(R,0.)*vec3(.05,.08,.08);
  vec3 pin = normalize(vec3(-.43,.33,.925));
  reflected += vec3(1.,.927,.731)*(2.*bell(R,pin,1540.)+.44*bell(R,pin,175.)+.16*bell(R,pin,28.));
  reflected += jade*.57*bell(R,vec3(.3,-.255,.92),380.);
  reflected += .29*landscape(normalize(vec3(-R.xy*1.6,R.z)),.5)*jade*(1.-diffusion*.7);
  c += gloss*(reflected*(1.-.85*smoothstep(.78,1.,r))+rim*fill);
  return primary && daylight>0. ? daylightTransfer(c,uv/discRadius) : c;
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

void main(){
  vec3 N=normalize(n), V=normalize(v);
  if(dot(N,V)<0.) N=-N;
  vec3 R=reflect(-V,N);
  float rim=pow(1.-clamp(dot(N,V),0.,1.),2.7);
  vec3 light=normalize(vec3(-.68,.94,.45));
  float shadow=world.y < -.85 ? headShade(light)*(1.-smoothstep(-1.25,-.85,world.y)) : 0.;
  float key=max(0.,dot(N,light))*(1.-.84*shadow);
  float back=max(0.,dot(N,normalize(vec3(-.91,.42,-.49))));
  float sky=dot(N,vec3(.0,.8,.29))*.5+.5;
  float m=materialIndex;
  vec3 c;
  // Object-space grain: stays attached to the surface as the head tilts.
  float grainValue = grain(floor((p.xy+p.z*vec2(.531,.85))*935.));
  float glint=bell(R,vec3(-.84,.39,-.33),28.);
  float floorBounce=pow(max(-R.y,0.),4.);
  if (m<.5) {
    // Pearl powder coat: broad sky fill, warm key, and a soft reflection
    // of the same ridge as the front glass. Keep detail below white clipping.
    vec3 ceramic=vec3(.943,.945,.923);
    // Sample broad patches of this photograph, not a fixed studio palette.
    // Upward-facing planes catch blue sky, the underside catches the meadow.
    vec3 dome=textureLod(studio,reflectionUV(vec2(.5+.37*N.x,.82)),6.).rgb;
    vec3 meadow=textureLod(studio,reflectionUV(vec2(.5+.38*N.x,.139)),6.).rgb;
    vec3 spruce=textureLod(studio,vec2(.5+.43*N.x,.21),5.).rgb;
    vec3 ambient=mix(vec3(.136,.144,.118)+.36*meadow+.27*spruce+vec3(.021,.012,.022),vec3(.38,.388,.373)+.262*dome,sky);
    vec3 direct=vec3(1.,.963,.872)*(.48*key+.145*back);
    vec3 soft=landscape(R,3.7);
    vec3 coat=landscape(R,1.65);
    float grazing=pow(1.-max(dot(N,V),0.),2.);
    float strip=bell(R,vec3(-.64,.79,.16),22.);
    c=ceramic*(ambient+direct+soft*.155);
    c+=coat*(.069+grazing*.22)+skylight(R,.12)*.057;
    // The rolled edges pick up local sky, rocks or foliage behind them.
    vec2 uv=(gl_FragCoord.xy/screenSize+.045*N.xy)*plate.xy+vec2(plate.z,0.);
    vec3 bounce=textureLod(studio,uv,4.).rgb;
    c=mix(c,bounce,roomLight*(.37*grazing+.065*(1.-sky)));
    c+=sun*(.38*glint+.16*strip+.105*pow(key,20.)+.12*pow(back,6.));
    c+=vec3(.79,.884,.92)*grazing*(.052+.12*sky);
    // Vary finish in object space. Filter the tiny flecks during motion.
    vec2 surface=p.xy+vec2(.51,.83)*p.z;
    float tooth=weatherNoise(surface*145.);
    float fleck=grain(floor(surface*450.));
    float resolved=1.-smoothstep(.002,.006,length(fwidth(surface)));
    c+=(.029*tooth+.044*fleck*resolved)*(.68+.52*sky);
    if (world.y < -1.5) {
      float collar=length(world.xz);
      float contact=1.-smoothstep(.54,.89,collar);
      // The torso and shoulder caps rotate together, so use local coordinates
      // for their opposing contact shadows rather than a fixed screen mask.
      float socket=0.;
      if (p.z < -1.54) {
        vec3 toJoint=vec3(abs(p.x)-1.475,(p.z+2.305)*.89,p.y);
        socket=1.-smoothstep(.67,.98,length(toJoint));
      } else if (world.y > -3.09) {
        socket=smoothstep(.06,.58,-sign(world.x)*p.x);
      }
      c*=1.-.44*contact-.47*socket;
      c*=1.-.206*shadow;
      c+=.08*meadow*(1.-sky);
      float seat=length(vec2(max(0.,abs(p.x)-.478),p.z+2.64));
      c*=1.-.34*(1.-smoothstep(.185,.26,seat))*smoothstep(.75,1.1,-p.y);
      c*=.73+.27*smoothstep(-2.87,-1.61,world.y);
    } else {
      float rimDistance=length(vec2(max(abs(p.x)-.724,0.),p.y));
      if(p.z>.57) c*=.50+.50*smoothstep(.66,.733,rimDistance);
      // A fine change in roughness at the joint seats the steel gasket.
      c*=1.-.18*band(p.z,.301,.004,.021);
    }
  } else if(m<1.5){
    float d=length(vec2(abs(p.x)-.647,p.y));
    float border=.68-length(vec2(max(abs(p.x)-.724,0.),p.y));
    c=vec3(.061,.075,.071)*(.43+sky*.52+key*.49);
    c+=landscape(R,4.)*.073+skylight(R,.12)*.033+grainValue*.025;
    c*=.29+.71*smoothstep(.49,.584,d);
    c*=.52+.48*smoothstep(.0,.103,border);
    c+=vec3(.22,.136,.077)*band(d,.526,.001,.014);
  } else if(m<2.5 || m>6.5) {
    float radius=length(p.xy);
    float brush=grain(vec2(floor(radius*1800.),floor(atan(p.y,p.x)*56.)));
    vec3 metal = m>7.5 ? vec3(.35,.397,.397) : (m>6.5 ? vec3(.72,.45,.24) : vec3(1.,.804,.552));
    vec3 env=landscape(R,1.5);
    vec3 lobe = .064+.073*sky+.12*key+.042*brush+.018*grainValue+env*(.73*env+.28);
    lobe += .69*skylight(R,.045)+.52*sun*floorBounce+vec3(.21)*rim;
    lobe += .55*bell(R,vec3(.7,.62,-.23),16.)+1.8*glint;
    c = metal*lobe+vec3(.41,.376,.30)*bell(R,vec3(-.55,.45,.65),105.);
    if (world.y < -1.0) {
      c*=(.71+.29*smoothstep(.18,.67,length(world.xz)))*(1.-.26*shadow);
      if (world.y < -1.61) c*=1.-.44*smoothstep(.91,1.22,abs(world.x));
    }
  } else if(m<3.5){
    c=vec3(.019,.024,.022)+.046*key+.037*sky+.095*rim+.039*skylight(R,.07)+.016*grainValue;
  } else if(m<4.5) {
    c=objective(R,V,rim,m>4.1);
  } else if(m<5.5){
    c=mix(vec3(.35,.181,.085),vec3(1.6,1.16,.51),alive);
  } else {
    vec2 slots=p.xy*22.;
    slots.x+=.5*mod(floor(slots.y),2.);
    float perforation=smoothstep(.22,.37,length(fract(slots)-.5));
    c=vec3(.031,.044,.042)+vec3(.119,.125,.113)*perforation*(.82+.32*key);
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
  lensData = vec4(coc,0.,0.,1.);
}
`;
