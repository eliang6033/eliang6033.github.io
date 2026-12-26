import { burstFrame, changes, rolls, slotCount } from "./newExposures";
import { layout } from "./contactField";
import * as T from "three";
import { cellsPerRadius, pixelSpread } from "./pixelGrid";
import { earthPixelProgress } from "./firstLight";
import { projectionRoom } from "./projectionRoom";
import { filmShader } from "./travelFilm";
import { cameraStartMs, filmScale, viewfinder, nextRollAvailable, rollingAvailable, pullbackAvailable, burstAtlas } from "./filmPosition";

// Keep the lens blur separate from antialiased silhouette coverage.
const fullscreen = `
  varying vec2 coord;
  void main() {
    coord = position.xy*.5+.5;
    gl_Position = vec4(position.xy,1.,1.);
  }
`;

const lens = `
  varying vec2 coord;
  uniform sampler2D photograph, focusMap, valley;
  uniform vec4 framing;
  uniform vec2 texel;
  uniform float travel, rise, sampleMix;
  uniform vec4 grid;
  ${filmShader}
  ${projectionRoom}
  vec4 spectator(){
    vec4 base=texture2D(photograph,coord);
    if(base.a<.001) return vec4(0.);
    float coc=texture2D(focusMap,coord).r/base.a;
    vec3 c=base.rgb/base.a;
    // An actual exposure has a little light spill across silhouettes.
    // Look up the plate behind the edge, not a constant rim colour.
    if (travel < 1. && framing.x > 0.) {
      vec2 dx=vec2(texel.x,0.), dy=vec2(0.,texel.y);
      float air = 1.-.25*(texture2D(photograph,coord+dx).a+texture2D(photograph,coord-dx).a
        +texture2D(photograph,coord+dy).a+texture2D(photograph,coord-dy).a);
      if (air > .002) {
        vec3 nearby=textureLod(valley,coord*framing.xy+framing.zw,6.).rgb;
        float lum=dot(nearby,vec3(.22,.71,.07));
        c=mix(c,nearby,(.17+.48*lum)*air*(1.-travel));
      }
    }
    // Fermat spiral, avoiding a second blur over the iris or map.
    if(coc>.049) {
      vec2 sampleDir=vec2(0.,1.);
      float sum=1.;
      for(int i=0;i<13;i++){
        sampleDir=mat2(-.73737,.67549,-.67549,-.73737)*sampleDir;
        vec2 offset=sampleDir*sqrt((float(i)+.48)/13.)*coc;
        vec4 tap=texture2D(photograph,coord+texel*offset);
        float amount=texture2D(focusMap,coord+texel*offset).r/max(tap.a,.001);
        float weight=.16+.87*smoothstep(-.21,.02,amount-coc);
        c+=tap.rgb*weight;
        sum+=tap.a*weight;
      }
      c/=sum;
    }
    // Diffuse daylight from the open sky; no artificial indoor flare.
    float sky=smoothstep(.36,1.,coord.y);
    vec2 d=coord-vec2(.13,.91);
    vec3 veil=vec3(.034,.036,.038)/(1.+dot(d,d)*7.);
    c+=(vec3(.006,.011,.015)*sky+veil)*(1.-travel);
    vec3 over=max(c-.84,vec3(0.));
    c=mix(min(c,.84)+.16*(1.-exp(-over*6.25)),c,travel);
    c*=1.-.315*dot(coord-.5,coord-.5)*(1.-rise);
    // Resolve the reflection into the same sensor grid as the portrait.
    // The grid follows the eye, not the screen, through the camera move.
    if (sampleMix > 0.) {
      vec2 cell = (coord - grid.xy) / grid.zw;
      float iris = 1. - smoothstep(.92, 1.035, length(cell) / ${cellsPerRadius.toFixed(1)});
      vec2 site = floor(cell + .5);
      vec2 offset = cell - site;
      // Centre the soft falloff on the sunrise. Stagger whole sensor sites,
      // never individual fragments or frames, so the grain stays still.
      float reach = .5 * distance(site / ${cellsPerRadius.toFixed(1)}, sunriseAxis);
      float delay = ${pixelSpread} * clamp(reach + .22 * noiseAt(site), 0., 1.);
      float exposure = smoothstep(delay, delay + 1. - ${pixelSpread}, sampleMix);
      float dotInk = 1. - smoothstep(.32, .43, length(offset));
      vec3 pigment = texture2D(photograph,coord-offset*grid.zw).rgb;
      vec3 paper = mix(vec3(.12,.235,.195), vec3(.91,.94,.90), rise);
      c=mix(c,mix(paper,pigment,dotInk),exposure*iris);
    }
    return vec4(c*base.a,base.a);
  }
  // Register the moving ray to the projected pupils, not to a fixed corner.
  // Glass catches the core. Across the matte bridge only scattering remains.
  vec3 transmission(vec2 uv,vec3 color) {
    if (runningTime<3.08 || runningTime>7.73) return color;
    float k=acrossBridge();
    float capture=smoothstep(4.22,5.2,runningTime)*(1.-smoothstep(.38,.79,filmTrack.z/aspect));
    vec2 unit=vec2(aspect,1.);
    vec2 glass=filmTrack.xy+sunriseAxis*filmTrack.z*.83/unit;
    vec2 printPos=mix(vec2(.20,.758),vec2(.291,.695),smoothstep(3.08,4.91,runningTime));
    // On tall screens the projected rim can still be outside the scene.
    // Let the ray follow the negative until that side of the rim is in shot.
    vec2 onFilm=filmTrack.xy+filmTrack.w*(printPos-.5);
    vec2 from=mix(onFilm,glass,capture);
    vec2 to=grid.xy+sunriseAxis*grid.zw*${cellsPerRadius.toFixed(1)};
    vec2 focal=mix(from,to,k);
    float radius=mix(mix(.26*min(1.,aspect),filmTrack.z,capture),grid.w*${cellsPerRadius.toFixed(1)},k);
    focal.y+=.185*radius*sin(3.141593*k);
    vec2 v=(uv-focal)*unit;
    vec2 origin=vec2(-.08,1.118);
    vec2 axis=normalize((focal-origin)*unit);
    float z=dot(v,axis), x=dot(v,vec2(axis.y,-axis.x));
    float spread=.011+.120*radius+.071*max(-z,0.);
    float ray=falloff(x/spread)+.42*falloff((x+.82*spread)/(.29*spread));
    float haze=falloff(z/(.17+.16*radius))*(1.-smoothstep(.01,.06+.11*radius,z));
    float glassHit=1.-smoothstep(.025,.23,min(k,1.-k));
    float r=length(v)/max(.034,radius);
    float energy=smoothstep(3.08,5.21,runningTime)*(1.-smoothstep(6.98,7.71,runningTime));
    vec3 light=lampGold*(.105*ray*haze+.10*falloff(r*1.44));
    light+=glassHit*(lampGold*.43*falloff(r*3.92)+lampCore*.97*falloff(r*15.1));
    return color+(1.-color)*(1.-exp(-energy*light));
  }
  void main(){
    vec4 frame=runningTime<pullStart ? vec4(develop(coord,vec2(0.),0.),1.)
      : filmInGlass(coord,projectionRoom(coord,spectator()));
    gl_FragColor=vec4(transmission(coord,frame.rgb),frame.a);
  }
`;

export function studioLens(renderer:T.WebGLRenderer, scene:T.Scene, valley:T.Texture, framing:T.Vector4, captions:T.Texture, nextPrint:T.Texture, rollPlate:T.Texture, phone=false) {
  const image = new T.WebGLRenderTarget(1,1,{ samples:4, count:2 });
  // Red = focus, green = distance inside the moving photo lens.
  image.textures[1].format = T.RGFormat;
  const quad = new T.PlaneGeometry(2,2);
  const film = new T.Scene();
  const finalPlate = new T.Texture(pullbackAvailable() ? burstAtlas : null);
  finalPlate.needsUpdate = pullbackAvailable();
  const texel = new T.Vector2(), viewport = new T.Vector2();
  const optics = new T.ShaderMaterial({
    defines: phone ? { PHONE_PRINT: 1 } : {},
    vertexShader:fullscreen, fragmentShader:lens, depthWrite:false,depthTest:false,
    uniforms:{
      rollPlate:{value:rollPlate},nextPrint:{value:nextPrint},albumTime:{value:0},
      gates:{value:Array.from({length:slotCount},()=>new T.Vector4(0,1,99,99))},
      timings:{value:Array.from({length:slotCount},()=>new T.Vector4(1,0,1,0))},
      negatives:{value:Array.from({length:slotCount},()=>new T.Vector2(-1,-1))},
      finalPlate:{value:finalPlate},
      photograph:{value:image.texture},focusMap:{value:image.textures[1]},
      gateView:{value:new T.Vector3()},filmTrack:{value:new T.Vector4()},coating:{value:new T.Vector2()},
      runningTime:{value:0},captions:{value:captions},aspect:{value:1},
      valley:{value:valley},framing:{value:framing},
      texel:{value:texel},travel:{value:0},rise:{value:0},
      grid:{value:new T.Vector4()},sampleMix:{value:0},
    },
  });
  const screen = new T.Mesh(quad,optics);
  screen.frustumCulled = false;
  film.add(screen);
  let plateReady=false;

  function resize(w:number,h:number){
    for(const {id,frame} of layout(w/h,phone)){
      const roll=rollingAvailable()?rolls[id]:undefined;
      const cut=nextRollAvailable()?changes[id]:undefined;
      optics.uniforms.gates.value[id].set(1-frame[1]-frame[3],frame[3],cut?.at??99,roll?.at??99);
      optics.uniforms.timings.value[id].set(roll ? roll.length*(roll.first?-1:1) : 1,frame[0],frame[2],0);
    }
    const span = Math.min(5.8,h*.0058);
    texel.set(span/w,span/h);
    const size=renderer.getDrawingBufferSize(new T.Vector2());
    image.setSize(size.x,size.y);
    plateReady=false;
  }
  function registerFilm(cx:number,cy:number,r:number,initial:number,glass:number,release:number){
    const {width,height}=renderer.getSize(viewport);
    const scale=filmScale(r/initial,width/height);
    optics.uniforms.filmTrack.value.set(cx/width,1-cy/height,r/height,scale);
    optics.uniforms.coating.value.set(glass,release);
  }
  function shoot(camera:T.Camera,t:number,x:number,y:number,radius:number,elapsed:number,album:number){
    const pitch = radius / cellsPerRadius;
    const {width, height} = renderer.getSize(viewport);
    optics.uniforms.runningTime.value=elapsed;
    optics.uniforms.albumTime.value=album;
    if (pullbackAvailable() && album >= 5.89 && elapsed < 8) {
      for (let id=0;id<slotCount;id++) {
        const frame=burstFrame(id,album);
        if (!frame) continue;
        optics.uniforms.negatives.value[id].set(frame.from,frame.to);
        optics.uniforms.timings.value[id].w=frame.mix;
      }
    }
    optics.uniforms.aspect.value=width/height;
    const view=viewfinder(elapsed,phone);
    optics.uniforms.gateView.value.set(view.x,view.y,view.size);
    optics.uniforms.grid.value.set(x/width,1-y/height,pitch/width,pitch/height);
    optics.uniforms.sampleMix.value=earthPixelProgress(elapsed);
    optics.uniforms.travel.value=1.-T.MathUtils.smootherstep(t,-.697,-.468)+T.MathUtils.smoothstep(t,.096,.393);
    optics.uniforms.rise.value=T.MathUtils.smoothstep(t,.56,.73);
    // Warm up both passes under black, then leave the covered robot idle.
    if (!plateReady || elapsed > cameraStartMs/1000-.06) {
      renderer.setRenderTarget(image);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      plateReady=true;
    }
    renderer.render(film,camera);
  }
  function dispose(){
    finalPlate.dispose();quad.dispose();optics.dispose();image.dispose();
  }
  return {resize,registerFilm,shoot,dispose};
}
