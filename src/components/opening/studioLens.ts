import * as T from "three";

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
  uniform sampler2D photograph, focusMap;
  uniform vec2 texel;
  uniform float travel, rise;
  void main(){
    vec4 base=texture2D(photograph,coord);
    if(base.a<.001){gl_FragColor=vec4(0.);return;}
    float coc=texture2D(focusMap,coord).r/base.a;
    vec3 c=base.rgb/base.a;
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
    vec3 veil=vec3(.129,.122,.094)/(1.+dot(d,d)*7.);
    c+=(vec3(.027,.038,.049)*sky+veil)*(1.-travel);
    vec3 over=max(c-.84,vec3(0.));
    c=mix(min(c,.84)+.16*(1.-exp(-over*6.25)),c,travel);
    c*=1.-.315*dot(coord-.5,coord-.5)*(1.-rise);
    gl_FragColor=vec4(c*base.a,base.a);
  }
`;

export function studioLens(renderer:T.WebGLRenderer, scene:T.Scene) {
  const image = new T.WebGLRenderTarget(1,1,{ samples:4, count:2 });
  image.textures[1].format = T.RedFormat;
  const quad = new T.PlaneGeometry(2,2);
  const film = new T.Scene();
  const texel = new T.Vector2();
  const optics = new T.ShaderMaterial({
    vertexShader:fullscreen, fragmentShader:lens, depthWrite:false,depthTest:false,
    uniforms:{
      photograph:{value:image.texture},focusMap:{value:image.textures[1]},
      texel:{value:texel},travel:{value:0},rise:{value:0},
    },
  });
  const screen = new T.Mesh(quad,optics);
  screen.frustumCulled = false;
  film.add(screen);

  function resize(w:number,h:number){
    const span = Math.min(5.8,h*.0058);
    texel.set(span/w,span/h);
    const size=renderer.getDrawingBufferSize(new T.Vector2());
    image.setSize(size.x,size.y);
  }
  function shoot(camera:T.Camera,t:number){
    optics.uniforms.travel.value=T.MathUtils.smoothstep(t,.096,.393);
    optics.uniforms.rise.value=T.MathUtils.smoothstep(t,.56,.73);
    renderer.setRenderTarget(image);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(film,camera);
  }
  function dispose(){
    quad.dispose();optics.dispose();image.dispose();
  }
  return {resize,shoot,dispose};
}
