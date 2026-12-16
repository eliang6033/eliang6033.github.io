import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderer } from "three";
import { daylight, loadAtlas, photograph, texture, type Plate } from "./earthAtlas";
import { flightOrigin, paintAirTrails } from "./airTrails";
import { globeRadiusRatio, type TravelView } from "../travelDots";
import city from "../../assets/journey/haikou.webp";
import strait from "../../assets/journey/qiongzhou.webp";
import island from "../../assets/journey/hainan-viirs.webp";
import asia from "../../assets/journey/south-china-sea.webp";

const getIsland = photograph(island);
const getAsia = photograph(asia);
const getCity = photograph(city);
const getStrait = photograph(strait);
let nearby: { city: Plate; strait: Plate } | undefined;

export async function loadPhotographs() {
  const core = Promise.all([loadAtlas(), getIsland(), getAsia()]);
  // The close-up is optional: never delay the island view for sharper tiles.
  if (!nearby) {
    void Promise.all([getCity(), getStrait()]).then(([city, strait]) => {
      nearby = { city, strait };
    }).catch(() => {});
  }
  const [atlas, hainan, region] = await core;
  return { atlas, hainan, region };
}

// All scales share the same geographic ray. Feather the overlapping map
// tiles in world coordinates so the coastline doesn't slide during the zoom.
const shader = daylight + `
  uniform vec2 center, viewport, angles;
  uniform float radius, aperture;
  uniform bool detail;
  uniform sampler2D city, strait, island, asia;
  varying vec2 screen;
  float feather(vec2 p) {
    vec2 edge = min(p,1.-p);
    vec2 weight=smoothstep(vec2(0.),vec2(.20),edge);
    return weight.x*weight.y;
  }
  vec3 fromOrbit(vec2 ll, vec3 n, vec2 delta){
    float km=6371.*min(viewport.x,viewport.y)/radius;
    vec3 color = earthLight(ll,n);
    if(km<12700.){
      vec2 q=(ll-vec2(68.,-12.))/vec2(84.,60.);
      vec3 region=texture2D(asia,q).rgb;
      float sea=smoothstep(.035,.18,region.b-region.r);
      region=mix(region*vec3(1.23,1.23,1.19),region*vec3(.23,.57,.52)+vec3(.012,.077,.055),sea);
      color=mix(color,region,feather(q)*(1.-smoothstep(2400.,10400.,km)));
    }
    if(km<750.){
      vec2 q=(ll-vec2(106.,15.6))/vec2(7.6);
      vec3 relief=texture2D(island,q).rgb;
      relief=(relief-vec3(.06,.093,.11))*vec3(1.65,1.48,1.4)+vec3(.016,.055,.07);
      color=mix(color,relief,feather(q)*(1.-smoothstep(330.,730.,km)));
    }
    if(detail && km<197.){
      vec2 q=(ll-vec2(109.13,19.13))/vec2(2.4,1.8);
      vec3 bay=texture2D(strait,q).rgb;
      if(km<52.){
        vec2 cityUV=(ll-vec2(110.03,19.83))/vec2(.60,.40);
        float fine=feather(cityUV)*(1.-smoothstep(23.,52.,km));
        bay=mix(bay,texture2D(city,cityUV).rgb,fine);
      }
      bay=bay*vec3(1.07,1.08,1.08)+vec3(.012,.026,.043);
      color=mix(color,bay,feather(q)*(1.-smoothstep(84.,197.,km)));
    }
    // High clouds become visible as we rise through the atmosphere.
    vec2 wind=delta/max(viewport.x,viewport.y);
    vec2 uv=vec2(.51,.59)+vec2(.021,.042)*wind*min(9.,pow(km*.45,.58));
    float w=texture2D(weather,uv).r;
    float mist=smoothstep(20.,170.,km)*(1.-smoothstep(500.,2400.,km));
    return mix(color,vec3(.86,.926,.98),mist*(.045+.40*w*w));
  }
  void main(){
    vec2 d=(screen-.5)*viewport;
    vec2 p=(screen*viewport-center)/radius;
    float rho=length(p);
    float cut=1.-smoothstep(1.-1./radius,1.+1./radius,rho);
    float sky=exp(-max(0.,rho-1.)*47.)*.31;
    if(rho>1.15) discard;
    float mask=1.-smoothstep(aperture-2.,aperture+2.,length(d));
    vec3 n=normalize(vec3(p,sqrt(max(0.,1.-rho*rho))));
    float c=cos(angles.y), s=sin(angles.y);
    vec2 ll=degrees(vec2(angles.x+atan(n.x,n.z*c-n.y*s),asin(clamp(n.z*s+n.y*c,-1.,1.))));
    if(ll.x>180.)ll.x-=360.;
    vec3 color=fromOrbit(ll,n,d);
    gl_FragColor=vec4(mix(vec3(.43,.729,.81),color,cut),mask*(cut+sky*(1.-cut)));
  }
`;

const blend = (a: number, b: number, k: number) => a + (b - a) * k;
function smooth(a: number, b: number, t: number) {
  const u = Math.max(0,Math.min(1,(t-a)/(b-a)));
  return u*u*(3-2*u);
}

const departAt = 2.8;
const alignAt = 6.4;
const finishAt = departAt + 4.6;

// Hermite tangents in log-scale space maintain one continuous zoom velocity
// across transitions covering the bay, the island and the full globe.
function altitude(t: number, aspect: number, fit: number) {
  const stops = [
    [.50, 232*aspect, 0], [1.40, 163*aspect, -.76], [departAt, 23, -1.51],
    [3.72, 5.80, -1.37], [4.84, 1.50, -1.09], [5.79, .60, -.84], [alignAt, fit, 0],
  ];
  if (t<=stops[0][0]) return stops[0][1];
  for (let i=1;i<stops.length;i++) {
    const [end,r1,m1]=stops[i];
    if (t>end) continue;
    const [start,r0,m0]=stops[i-1];
    const dt=end-start, u=(t-start)/dt;
    const curve=u*(1-u)*dt*(m0*(1-u)-m1*u);
    return Math.exp(blend(Math.log(r0),Math.log(r1),u*u*(3-2*u))+curve);
  }
  return fit;
}
export function createAscent(canvas: HTMLCanvasElement, routes: HTMLCanvasElement,
    photos: Awaited<ReturnType<typeof loadPhotographs>>, destination: TravelView) {
  const {atlas, hainan, region} = photos;
  const islandOnly = !nearby;
  const renderer = new WebGLRenderer({canvas, alpha:true, powerPreference:"low-power"});
  const scene = new Scene();
  const camera = new OrthographicCamera(-1,1,1,-1,0,2);
  const viewport=new Vector2(), center=new Vector2(), angles=new Vector2();
  const island=texture(hainan);
  const city=nearby ? texture(nearby.city) : island;
  const strait=nearby ? texture(nearby.strait) : island;
  const asia=texture(region);
  const maps={city,strait,island,asia,surface:texture(atlas.surface,true),weather:texture(atlas.weather,true)};
  const uniforms={
    ...Object.fromEntries(Object.entries(maps).map(([key,value])=>[key,{value}])),
    viewport:{value:viewport}, center:{value:center}, angles:{value:angles},
    detail:{value:!islandOnly}, aperture:{value:0}, radius:{value:1},
  };
  const film = new ShaderMaterial({
    vertexShader:`varying vec2 screen;
      void main(){ screen=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:shader, uniforms, depthTest:false, depthWrite:false,
    transparent:true,
  });
  const quad=new Mesh(new PlaneGeometry(2,2),film);
  quad.frustumCulled=false;
  scene.add(quad);
  const ink=routes.getContext("2d");
  function resize(width:number,height:number){
    viewport.set(width,height);
    const density=Math.min(devicePixelRatio||1,2,Math.sqrt(2300000/(width*height)));
    renderer.setPixelRatio(density);
    renderer.setSize(width,height,false);
    routes.width=canvas.width; routes.height=canvas.height;
    ink?.setTransform(density,0,0,density,0,0);
  }
  function paint(t:number, destinationBox:DOMRect, pushRadius:number) {
    const {x:w,y:h}=viewport, short=Math.min(w,h);
    const finalRadius=Math.min(destinationBox.width,destinationBox.height)*globeRadiusRatio;
    const arrive=smooth(4.68,alignAt,t);
    const radius=altitude(t, Math.max(w,h)/short,finalRadius/short)*short;
    const x=blend(w/2,destinationBox.left+destinationBox.width/2,arrive);
    const y=blend(h/2,destinationBox.top+destinationBox.height/2,arrive);
    const island=smooth(1.90,3.03,t);
    const world=smooth(3.15,alignAt,t);
    const lat=blend(blend(flightOrigin.lat,19.2,island),destination.lat,world);
    const lng=blend(blend(flightOrigin.lng,109.73,island),destination.lng,world);
    center.set(x,h-y);
    angles.set(lng*Math.PI/180,lat*Math.PI/180);
    // The opening circle expands independently of the geographic scale.
    uniforms.aperture.value=pushRadius;
    uniforms.radius.value=radius;
    renderer.render(scene,camera);
    if (ink && t>departAt) {
      ink.clearRect(0,0,w,h);
      paintAirTrails(ink,{x,y,radius,lat,lng},(t-departAt)/(finishAt-departAt));
    }
  }
  function dispose() {
    quad.geometry.dispose();
    film.dispose();
    for(const map of new Set(Object.values(maps))) map.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  // Compile off the first paint and amortize texture transfers over the
  // dot globe's approach. The interactive scene always has priority.
  function prepare() {
    const pending = [...new Set(Object.values(maps))];
    const compile = renderer.compileAsync(scene,camera);
    return {compile, upload() {
      const next=pending.shift();
      if(next) renderer.initTexture(next);
      return pending.length===0;
    }};
  }
  return { paint, resize, dispose, islandOnly, prepare, alignAt, finishAt };
}
