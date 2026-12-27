import * as T from "three";
import { makeFrame } from "./frameModel";

// Projective sculpture: move each piece along a ray from the front lens.
// Only the *camera* moves during the reveal.
const vertex = `
  attribute float finish, offset;
  uniform float illusion, side;
  varying vec3 p, n, v;
  varying float surface;
  void main() {
    p = position;
    surface = finish;
    float depth = illusion * offset;
    vec3 q = p + (p - vec3(0., 0., 5.)) * depth;
    vec4 pos = modelViewMatrix * vec4(q, 1.);
    v = -pos.xyz;
    n = normalMatrix * normal;
    gl_Position = projectionMatrix * pos;
    // Preserve the front view's occlusion order through the tinted glass
    // until the camera starts to move.
    if (illusion > 0. && side < .07) {
      vec4 orig = projectionMatrix * modelViewMatrix * vec4(p,1.);
      gl_Position.z = mix(orig.z / orig.w * gl_Position.w, gl_Position.z,
                         smoothstep(0.,.07,side));
    }
  }
`;

// A small virtual studio: two strip lights, one large window and a warm
// kicker. Keeping it analytic avoids an HDR download for a single object.
const fragment = `
  uniform float side;
  varying vec3 p, n, v;
  varying float surface;
  float hash(vec3 u) {
    u = fract(u * .1031);
    u += dot(u,u.yzx + 33.33);
    return fract((u.x + u.y)*u.z);
  }
  float grain(vec3 s) {
    vec3 i=floor(s),f=fract(s); f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                   mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                   mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float spec(vec3 d, vec3 a, float e) { return pow(max(dot(d,normalize(a)),0.),e); }
  void main() {
    vec3 N=normalize(n), V=normalize(v);
    if(!gl_FrontFacing) N=-N;
    vec3 R=reflect(-V,N);
    float edge=pow(1.-clamp(dot(V,N),0.,1.),3.);
    float key=clamp(dot(N,normalize(vec3(-.48,.96,.46))),0.,1.);
    float upper=spec(R,vec3(-.63,.71,.45),13.);
    float rim=spec(R,vec3(.9,.58,-.61),12.);
    float horiz=R.y+.16*R.x;
    float light=exp(-pow(abs(horiz-.55)*18.,2.)) * (.3+.7*smoothstep(.12,.88,R.z));
    float trim=exp(-pow(abs(horiz+.38)*44.,2.));
    vec3 bounce=vec3(.73,.88,1.)*(.6*upper+.75*light+.55*trim)
      +vec3(1.,.85,.64)*(rim*.99+spec(R,vec3(.8,.27,.57),73.));
    vec3 color;
    float alpha=1.;
    if (surface < 5.) {
      float top=smoothstep(-.3,.45,p.y);
      float wall=smoothstep(.09,.12,horiz)*(1.-smoothstep(.43,.45,horiz))*smoothstep(.1,.7,-R.x);
      vec3 reflection=bounce-vec3(.73,.88,1.)*.55*trim;
      color=mix(vec3(.02,.11,.086),vec3(.07,.37,.31),top)+reflection*.54+edge*.42+wall*.11;
      vec3 shine=vec3(.7,1.,.88)*side*smoothstep(.0,.66,N.y+.42*R.x+.25);
      color+=shine*.51;
      alpha=.32+.17*top+length(reflection)*.25+edge*.52+wall*.13;
    } else if (surface == 10. || surface == 11. || surface == 13.) {
      vec3 alloy=surface==10. ? vec3(.88,.87,.79) : vec3(.97,.69,.33);
      color=alloy*(.24+.46*key+.27*sin(horiz*13.+.5)+bounce)+bounce*.65+edge*.53;
      if(surface==13.) color=mix(color,vec3(.76,.62,.42),.4);
    } else {
      vec3 u = p * vec3(11.,16.,15.);
      float fleck=grain(u + .57*grain(u*2.3))+.14*grain(4.*u);
      float amber=smoothstep(.665,.945,fleck);
      vec3 shell=mix(vec3(.056,.035,.025),vec3(.49,.19,.046),amber);
      color=shell*(.8+.61*key)+bounce*(.53+edge*.5)+edge*vec3(.62,.57,.48)
        +vec3(.135,.12,.11)*key*key+.22*spec(R,vec3(-.58,.09,1.),14.);
      if(surface==12.) color=bounce*.39 + .11;
    }
    gl_FragColor=vec4(color,clamp(alpha,0.,1.));
  }
`;

const screenVertex = `
  varying vec2 screen;
  void main() { screen=uv; gl_Position=vec4(position.xy,0.,1.); }
`;

// A backlit, grainy cyclorama, without a ground plane in the illusion.
const studio = `
  varying vec2 screen;
  void main() {
    vec2 p = screen*2. - 1.;
    vec2 d = p * vec2(1.4,1.7);
    float halo = exp(-dot(d,d));
    vec3 rgb = mix(vec3(.025,.056,.054),vec3(.56,.68,.61),halo);
    rgb += vec3(.12,.092,.046)*exp(-9.*abs(p.y-.25*p.x+.44))*halo;
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    gl_FragColor = vec4(rgb+.023*(grain-.5),1.);
  }
`;

export const sideView = { yaw: 1.01, pitch: .18 };

export function createOptics(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, powerPreference:"low-power"});
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(29,1,.05,30);
  const uniforms={illusion:{value:1}, side:{value:0}};
  const material = new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide});
  const glass = new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
  const parts = makeFrame(material,glass);
  const glasses = new T.Group();
  glasses.add(...parts);

  const plane = new T.PlaneGeometry(2,2);
  const backdrop = new T.Mesh(plane, new T.ShaderMaterial({
    depthTest:false,depthWrite:false,vertexShader:screenVertex,fragmentShader:studio,
  }));
  backdrop.frustumCulled=false;
  backdrop.renderOrder=-10;
  scene.add(glasses,backdrop);

  let width=0, height=0;
  const {smoothstep} = T.MathUtils;
  function lens(aspect:number,extent:number) {
    camera.aspect=aspect;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(extent));
    camera.updateProjectionMatrix();
  }
  function draw(shot:number, orbit: typeof sideView) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w || !h) return;
    if (w!==width || h!==height) {
      width=w; height=h;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(3000000/(w*h))));
      renderer.setSize(w,h,false);
    }
    const reveal = smoothstep(shot,0,1);
    const yaw = orbit.yaw * reveal, pitch = orbit.pitch * reveal;
    uniforms.side.value = Math.min(1, Math.hypot(yaw,pitch));

    // Orbit the scattered pieces, not the front rim. At zero this puts the
    // lens exactly at (0,0,5), the projection point used by the vertex shader.
    const centerZ = -1.72, radius = 5 - centerZ;
    const flat = radius * Math.cos(pitch);
    camera.position.set(flat*Math.sin(yaw),radius*Math.sin(pitch),centerZ+flat*Math.cos(yaw));
    camera.lookAt(0,0,centerZ);

    // Keep the framing steady through a full turn. Allow more vertical
    // room when tilting above or below the long temples.
    const horizontal = .309 + .171*smoothstep(Math.max(reveal,Math.abs(yaw)),0,.5);
    const vertical = Math.min(.48, .132 + .60*(Math.hypot(.06,Math.sin(pitch))-.06));
    lens(w/h, Math.max(vertical, horizontal*h/w));
    renderer.render(scene,camera);
  }
  return {draw,dispose(){
    parts.forEach(part=>part.geometry.dispose());
    material.dispose();glass.dispose();
    plane.dispose();backdrop.material.dispose();
    renderer.dispose();
  }};
}
