import * as T from "three";
import { cellsPerRadius, lensPixelStart } from "./pixelGrid";
import { createStock, filmShader } from "./travelFilm";
import { filmPosition, frameCrop, projectorMs } from "./filmPosition";

// Let the browser composite the robot over the photograph at native screen
// density. Keep the lens blur separate from antialiased silhouette coverage.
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
  void main(){
    if (runningTime < ${(projectorMs/1000).toFixed(2)}) {
      gl_FragColor=vec4(transport(coord),1.);
      return;
    }
    vec4 base=texture2D(photograph,coord);
    if(base.a<.001){gl_FragColor=vec4(0.);return;}
    float coc=texture2D(focusMap,coord).r/base.a;
    vec3 c=base.rgb/base.a;
    // An actual exposure has a little light spill across silhouettes.
    // Look up the plate behind the edge, not a constant rim colour.
    if (travel < 1. && framing.x > 0.) {
      vec2 dx=vec2(texel.x,0.), dy=vec2(0.,texel.y);
      float air = 1.-.25*(texture2D(photograph,coord+dx).a+texture2D(photograph,coord-dx).a
        +texture2D(photograph,coord+dy).a+texture2D(photograph,coord-dy).a);
      if (air > .002) {
        vec3 nearby=textureLod(valley,coord*framing.xy+framing.zw,3.25).rgb;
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
      vec2 offset = cell - floor(cell + .5);
      float dotInk = 1. - smoothstep(.32, .43, length(offset));
      vec3 pigment = texture2D(photograph,coord-offset*grid.zw).rgb;
      vec3 paper = mix(vec3(.12,.235,.195), vec3(.91,.94,.90), rise);
      c=mix(c,mix(paper,pigment,dotInk),sampleMix*iris);
    }
    gl_FragColor=vec4(c*base.a,base.a);
  }
`;

export function studioLens(renderer:T.WebGLRenderer, scene:T.Scene, valley:T.Texture, framing:T.Vector4, negatives:HTMLImageElement[]) {
  const stock = createStock(negatives,renderer.capabilities.maxTextureSize);
  const crops = negatives.map(() => new T.Vector4());
  const image = new T.WebGLRenderTarget(1,1,{ samples:4, count:2 });
  image.textures[1].format = T.RedFormat;
  const quad = new T.PlaneGeometry(2,2);
  const film = new T.Scene();
  const texel = new T.Vector2(), viewport = new T.Vector2();
  const optics = new T.ShaderMaterial({
    vertexShader:fullscreen, fragmentShader:lens, depthWrite:false,depthTest:false,
    uniforms:{
      photograph:{value:image.texture},focusMap:{value:image.textures[1]},
      stock:{value:stock}, runningTime:{value:0}, screenAspect:{value:1},
      stockPosition:{value:0}, stockCrop:{value:crops},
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
    negatives.forEach((photo, i) => {
      const { x, y, span } = frameCrop(i, w/h);
      crops[i].set(x, 1-y, span, photo.naturalWidth / (photo.naturalHeight || 1));
    });
    const span = Math.min(5.8,h*.0058);
    texel.set(span/w,span/h);
    const size=renderer.getDrawingBufferSize(new T.Vector2());
    image.setSize(size.x,size.y);
    plateReady=false;
  }
  function shoot(camera:T.Camera,t:number,x:number,y:number,radius:number,elapsed:number){
    const pitch = radius / cellsPerRadius;
    const {width, height} = renderer.getSize(viewport);
    optics.uniforms.runningTime.value=stock ? elapsed : 5;
    optics.uniforms.stockPosition.value=filmPosition(elapsed);
    optics.uniforms.screenAspect.value=width/height;
    optics.uniforms.grid.value.set(x/width,1-y/height,pitch/width,pitch/height);
    optics.uniforms.sampleMix.value=T.MathUtils.smoothstep(t,lensPixelStart,.646);
    optics.uniforms.travel.value=1.-T.MathUtils.smootherstep(t,-.697,-.468)+T.MathUtils.smoothstep(t,.096,.393);
    optics.uniforms.rise.value=T.MathUtils.smoothstep(t,.56,.73);
    // Warm up both passes under black, then leave the covered robot idle.
    if (!stock || !plateReady || elapsed > 1.38) {
      renderer.setRenderTarget(image);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      plateReady=true;
    }
    renderer.render(film,camera);
  }
  function dispose(){
    stock?.dispose();quad.dispose();optics.dispose();image.dispose();
  }
  return {resize,shoot,dispose};
}
