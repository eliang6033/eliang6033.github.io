// B · projection room. The spill reaches the shell, but the film in the glass
// and the Earth have their own exposure.
export const projectionRoom = `
float poolAt(vec2 p, vec2 origin, vec2 radius) {
  vec2 delta=(p-origin)/radius;
  return exp(-dot(delta,delta));
}
float outOfFocus(vec2 p, float x, float y, float r, float feather) {
  float d=length(p-vec2(x,y))/r;
  return (1.-smoothstep(1.-feather,1.+feather,d))*(.84+.15*d)+.34*exp(-.69*d*d);
}

// One unit is the reel radius. Move the whole projector above the shoulder
// on narrow screens so the reel keeps its perspective and the lamps stay round.
vec3 backProjector(vec2 p) {
  float portrait=1.-smoothstep(.64,1.42,aspect);
  vec2 centre=mix(vec2(.885,.695),vec2(.815,.791),portrait);
  vec2 q=(p-centre)*vec2(aspect,1.)/(.127*min(1.,aspect*1.12));
  if (abs(q.x)>2.6 || abs(q.y+.64)>2.1) return vec3(0.);

  // A tilted front plate, a second darker flange and five soft apertures.
  // Fold the symmetry across the spindle to avoid per-pixel angular math.
  vec2 face=vec2((q.x-.16*q.y)/.73,q.y);
  float r=length(face);
  vec2 side=vec2(abs(face.x),face.y);
  float hole=min(length(side-vec2(0.,.614)),min(length(side-vec2(.584,.190)),length(side-vec2(.361,-.497))));
  float metal=(1.-smoothstep(.85,1.14,r))*smoothstep(.145,.427,hole)*smoothstep(.018,.204,r);
  float graze=poolAt(face,vec2(.71,.54),vec2(1.11,1.22));
  float rim=bellCurve((length(face-vec2(.256,.02))-.97)*7.4);
  float bronze=metal*(.035+.312*graze)+rim*.026;

  // Only the edge of the casing and the light scattered by its lamps resolve.
  float casing=poolAt(q,vec2(.82,-.88),vec2(.12,.47))
    +poolAt(q,vec2(-.18,-1.19-.08*q.x),vec2(1.04,.126));
  float bulbs=.54*outOfFocus(q,.23,-1.75,.137,.43)
    +.172*outOfFocus(q,.75,-1.73,.09,.52)
    +.063*outOfFocus(q,-.41,-1.78,.172,.81);
  float glow=.052*poolAt(q,vec2(.24,-1.75),vec2(1.02,.37));
  return vec3(1.,.635,.345)*(bronze+.021*casing)+vec3(1.,.68,.367)*(bulbs+glow);
}

float projectorDust(vec2 p, float cells, float power) {
  vec2 q=p*vec2(aspect,1.)*cells;
  vec2 cell=floor(q);
  vec2 pos=.5+.85*vec2(noiseAt(cell),noiseAt(cell+95.7));
  vec2 d=fract(q)-pos;
  float draw=smoothstep(.411,.5,noiseAt(cell-8.25));
  return exp(-power*dot(d,d))*draw;
}

vec4 projectionRoom(vec2 p, vec4 subject) {
  const vec3 amber=vec3(1.,.697,.389);
  const vec3 ivory=vec3(1.,.883,.708);
  // Keep the shaft on the upper left in both landscape and portrait.
  vec2 d=p-vec2(-.028,1.066);
  float angle=atan(-d.y,1.6*d.x);
  float light=exp(-dot(d*vec2(1.4,1.),d)*2.55);
  float beam=.67*bellCurve((angle-.495)*6.3)+.25*bellCurve((angle-.38)*17.)+.14*bellCurve((angle-.665)*27.);
  vec3 fill=ivory*(.08*light*(beam+.24));
  vec3 foreground=subject.rgb+fill*subject.a;
  if (subject.a>=1.) return vec4(foreground,1.);

  vec3 room=vec3(.018,.022,.024);
  float striae=.86+.082*sin(angle*37.)+.044*sin(angle*80.)+.04*sin(angle*174.);
  float specks=projectorDust(p,42.,190.)+.52*projectorDust(p,22.,121.);
  room+=ivory*(.46*beam*striae+.16+.5*specks)*light*(1.-.64*lightPass());
  room+=amber*(.043+.078*specks)*poolAt(p,vec2(.095,.57),vec2(.23,.51));
  room+=vec3(.024,.043,.054)*poolAt(p,vec2(.84,.51),vec2(.33,.43));
  room+=backProjector(p);
  room*=1.-.35*.99*dot(p-.5,p-.5);
  room+=.014*noiseAt(gl_FragCoord.xy);
  return vec4(foreground+room*(1.-subject.a),1.);
}
`;
