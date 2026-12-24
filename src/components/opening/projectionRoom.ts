// B · projection room. The spill reaches the shell, but the film in the glass
// and the Earth have their own exposure.
export const projectionRoom = `
float poolAt(vec2 p, vec2 origin, vec2 radius) {
  vec2 delta=(p-origin)/radius;
  return exp(-dot(delta,delta));
}
float outOfFocus(vec2 p, float x, float y, float r, float feather) {
  float d=length((p-vec2(x,y))*vec2(aspect,1.))/r;
  return (1.-smoothstep(1.-feather,1.+feather,d))*(.84+.15*d)+.34*exp(-.69*d*d);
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
  room+=amber*(.28*outOfFocus(p,.902,.47,.017,.38)+.13*outOfFocus(p,.939,.473,.011,.38)+.051*outOfFocus(p,.856,.467,.021,.64));
  room+=amber*.051*poolAt(p,vec2(.927,.47),vec2(.09,.067));
  room*=1.-.35*.99*dot(p-.5,p-.5);
  room+=.014*noiseAt(gl_FragCoord.xy);
  return vec4(foreground+room*(1.-subject.a),1.);
}
`;
