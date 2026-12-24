// Parallel strips keep both the photographs and their captions level.
// Separate their planes with light, focus and small changes of scale.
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

// x,y in the plate; z = position across the strip, w = lamp intensity.
vec4 locateStrip(vec2 uv, out vec2 xRange, out float focus, out float side) {
  float t=runningTime;
  float count=filmCount();
  float pitch=.88/count;
  float mainRow=floor((count-1.)*.5);
  float tall=step(4.5,count);
  float pull=smoothstep(.94,3.28,t);
  float move=1.-pull;
  float spread=mix(.979,.508+.248*tall,move);
  float origin=.048+pitch*(mainRow+.5);
  vec2 ray=(vec2(uv.x,1.-uv.y)-.5)*spread;
  float down=mix(.496,origin,move)+ray.y;
  float row=clamp(floor((down-.048)/pitch),0.,count-1.);
  float centre=.048+(row+.5)*pitch;
  side=row-mainRow;
  float outer=min(1.,abs(side));
  // The same scale on both axes preserves the aspect of each exposure.
  float scale=mix(.988,.935-.066*move,outer);
  float travel=1.-smoothstep(.52,4.9,t);
  float base=.5+(.012-.054*tall)*move+.018*side*(1.-.45*tall)+.012*travel*side;
  float x=base+ray.x/scale;
  float crossFilm=(down-centre)/(pitch*scale);
  xRange=base+vec2(-.5,.5)*spread/scale;
  float depth=abs(side)+.16*abs(x-.47);
  float stopped=smoothstep(1.44,2.97,t-.12*abs(side));
  focus=(1.-stopped)*smoothstep(.18,.96,depth);
  // Follow focus with the lamp: start on the two central negatives,
  // raise the outlying strips, then let the gate fall back into shadow.
  float stopDown=min(.33,.18*abs(side))*(1.-.70*smoothstep(3.05,3.76,t));
  float lamp=mix(1.,.18+.82*stopped,outer)*(1.-stopDown);
  return vec4(x,1.-centre-crossFilm*pitch,crossFilm,lamp);
}

// Light through the acetate is only visible near the moving highlight.
// The rebate itself is a narrow warm black, not a line of lit perforations.
vec3 develop(vec2 uv) {
  float t=runningTime;
  float focus,side;
  vec2 gate;
  vec4 film=locateStrip(uv,gate,focus,side);
  vec2 st=film.xy;
  vec2 p=uv-.5;
  float edge=abs(film.z);
  float r2=dot(p,p);
  float initial=smoothstep(.34,1.05,t);
  float track=-.12+1.36*smoothstep(.35,4.6,t);
  float offset=st.x+.23*(st.y-.5)-track;
  float pool=bellCurve(offset*3.75);
  float stripe=bellCurve(offset*14.);
  float caustic=bellCurve((offset+.04)*35.);
  float border=1.-smoothstep(.49,.505,edge);
  // Only the unexposed ends of the base extend beyond the final frame.
  float leader=max(0.,abs(st.x-.5)-.442);
  float edgeX=.442+abs(mod(leader+.05,.10)-.05);
  vec2 stockUV=vec2(leader>0. ? .5+sign(st.x-.5)*edgeX : st.x,st.y);
  vec3 imageColor=texture2D(valley,stockUV,3.8*focus+2.6*(1.-initial)).rgb;
  imageColor*=1.-.64*smoothstep(.021,.15,leader);
  float transmission=(.135+.865*initial)*film.w*(1.-.14*focus);
  vec3 stock=imageColor*(.951+.106*pool)*vec3(1.024,1.,.972);
  float lip=smoothstep(.437,.447,edge);
  float frame=smoothstep(.011,.033,abs(edge-.443));
  float glint=.55+.45*cos(7.*st.x+3.7*side-1.23*t);
  float reflectance=(.05+.22*stripe+.12*caustic)*glint;
  stock+=tungsten*lip*reflectance*(.22+1.12*imageColor.r);
  stock*=.72+.28*frame;
  float seam=bellCurve((edge-.493)*300.);
  stock+=tungsten*(.035+.47*reflectance)*seam;
  float spill=.4*bellCurve((edge-.505)*26.);
  vec3 background=vec3(.014,.012,.01)+tungsten*(.063*pool+.026)*spill;
  vec3 lit=mix(background,stock,border);
  lit*=transmission*(1.-.60*r2);
  lit+=tungsten*.15*glint*bellCurve((edge-.486)*95.)*border*transmission;
  // The outside strips become legible as the aperture stops down.
  vec4 text=texture2D(captions,clamp(st,0.,1.));
  vec2 bounds=text.gb/max(.001,text.r);
  float fits=smoothstep(.014,.043,min(bounds.x-gate.x,gate.y-bounds.y));
  float releaseTime=abs(side)>.5 ? 3.94 : 3.58;
  float letters=smoothstep(1.05,1.48,t)*(1.-smoothstep(releaseTime,releaseTime+.48,t));
  letters*=(1.-focus)*(.26+.74*film.w);
  float baseline=p.y+(film.z-.392)*.88/filmCount();
  float atEdge=1.-smoothstep(.439,.472,abs(baseline));
  if (side>0. && bounds.y>.66 && filmCount()>3.5) atEdge*=smoothstep(2.66,3.05,t);
  lit=mix(lit,vec3(1.,.984,.927),text.r*letters*fits*atEdge*border);
  // Gentle veil on the surface of the positive, not over the projection.
  lit+=tungsten*(.055*pool+.029*stripe+.012*caustic)*(.27+.73*initial)*(1.-lit);
  lit+=tungsten*.138*exp(-14.*dot(p-vec2(-.44,.45),p-vec2(-.44,.45)));
  // The light grazes from off screen and catches fine dust above the
  // emulsion. Move the pool, not the viewer's horizon or the letters.
  vec2 lamp=vec2(-.16,1.24);
  vec2 shaft=uv-lamp;
  float theta=atan(shaft.y,shaft.x)+1.10-.46*smoothstep(.62,4.42,t);
  float air=bellCurve(theta*3.55)*exp(-1.41*length(shaft));
  float rays=.62+.13*cos(46.*theta)+.21*cos(theta*16.+.1*t)+.04*cos(theta*97.);
  vec2 motes=uv*vec2(aspect,1.)*18.+t*vec2(.12,-.085);
  vec2 cell=floor(motes);
  float grain=noiseAt(cell);
  vec2 spot=fract(motes)-.50-.59*vec2(noiseAt(cell+47.),noiseAt(cell-19.));
  float dust=bellCurve(length(spot)*33.)*smoothstep(.32,.5,grain);
  lit+=tungsten*air*(.42*rays+.57*dust)*(1.-lit);
  return lit+.017*noiseAt(gl_FragCoord.xy);
}
`;
