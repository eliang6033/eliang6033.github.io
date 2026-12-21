// Original articulated binocular model. The optical centres are projected every frame.
import * as T from "three";
import { studioLens } from "./studioLens";
import { addHardware } from "./hardware";
import { studioShader } from "./studioShader";

export type LensTarget = { x: number; y: number; radius: number };
export function buildObserver(canvas: HTMLCanvasElement, room: HTMLImageElement, negatives: HTMLImageElement[]) {
 const context=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'low-power'});
 if(!context)return null;
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true,premultipliedAlpha:true});
 renderer.setClearColor(0,0);
 const scene=new T.Scene(), cam=new T.PerspectiveCamera(30,1,.05,50);
 cam.position.z=10;
 const group=(parent: T.Object3D,x=0,y=0,z=0)=>{const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g};
 const shell=group(scene),pivot=group(shell,0,-.82,0),head=group(pivot,0,.82,0);
 const surface = new T.Texture();
 surface.wrapS = T.RepeatWrapping;
 // One texture for both the full-frame valley and the reflected valley.
 const reflection = document.createElement("canvas");
 const studio = new T.Texture();
 const plate = new T.Vector3();
 const screen = new T.Vector2();
 let w=1, h=1, scale=1;
 function framePlate() {
  // Same bottom-aligned cover as .opening-backdrop, in bottom-left UVs.
  const aspect=room.naturalWidth / (room.naturalHeight || 1) || 1;
  const cover=Math.max(w/aspect,h);
  const u=w/(aspect*cover);
  plate.set(u,h/cover,(1-u)*(w/h<=.75?.39:.5));
 }
 function updateRoom() {
  const ctx = reflection.getContext("2d");
  if (!ctx || !room.naturalWidth) return;
  const aspect = room.naturalWidth / room.naturalHeight;
  reflection.height = Math.min(1840,Math.floor(renderer.capabilities.maxTextureSize/Math.max(1,aspect)));
  reflection.width = Math.round(room.naturalWidth / room.naturalHeight * reflection.height);
  ctx.drawImage(room, 0, 0, reflection.width, reflection.height);
  framePlate();
  studio.image = reflection;
  studio.needsUpdate = true;
 }
 updateRoom();
 room.addEventListener("load", updateRoom);
 const framing = new T.Vector4();
 const lens=studioLens(renderer,scene,studio,framing,negatives);
 const uniforms={
   openingView:{value:0},vista:{value:0},glassMix:{value:0},warp:{value:0},planetIn:{value:0},
   focalDistance:{value:0},framing:{value:framing},plate:{value:plate},screenSize:{value:screen},
   headCentre:{value:new T.Vector3()},headAxis:{value:new T.Vector3()},
   studio:{value:studio},roomLight:{value:0},alive:{value:0},
   earth:{value:surface},focus:{value:0},longitude:{value:0},softness:{value:0},
   daylight:{value:0},passage:{value:0},discRadius:{value:.79},
 };
 const shader=new T.ShaderMaterial({
   side:T.DoubleSide, uniforms, vertexShader:`
   varying vec3 n,v,p,world; attribute float finish; varying float materialIndex;
   void main(){
    vec4 pos=modelViewMatrix*vec4(position,1.);v=-pos.xyz;
    n=normalize(normalMatrix*normal);p=position;materialIndex=finish;
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*pos;
   }`,
   fragmentShader:studioShader
 });
 // Capsule rings are closed across the rear. Extra samples at each bevel preserve specular bands.
 function rings(profile: number[][],flat=0,n=96){
  const positions: number[] = [], idx: number[] = []; let j = 0;
  const L=flat?n+2:n;
  for(const [z,r] of profile){
   for(let k=0;k<L;k++){
    const right=k<=n/2,angle=(k-(right||!flat?0:1))*2*Math.PI/n-Math.PI/2;
    positions.push((right?flat:-flat)+r*Math.cos(angle),r*Math.sin(angle),z);
    if(j){const a=(j-1)*L+k,b=(j-1)*L+(k+1)%L;idx.push(a,b,b+L,a,b+L,a+L)}
   }j++
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 function part(parent: T.Object3D, g: T.BufferGeometry, id: number,x=0,y=0,z=0){
  g.setAttribute('finish',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(id),1));
  const m=new T.Mesh(g,shader);m.position.set(x,y,z);parent.add(m);return m
 }
 function spindle(parent: T.Object3D, r: number, h: number, x: number, y: number, z: number, id: number,axis='y',bevel=.012){
  const b=Math.min(bevel,h*.25,r*.33),d=h*.5;
  const ob=part(parent,rings([[-d,0],[-d,r-b],[-d+.3*b,r-.3*b],[-d+b,r],[d-b,r],[d-.25*b,r-.25*b],[d,r-b],[d,0]],0,64),id,x,y,z);
  if(axis==='x')ob.rotation.y=Math.PI/2;
  if(axis==='y')ob.rotation.x=-Math.PI/2;
  return ob
 }
 const outer=[[-.93,0],[-.93,.08],[-.91,.26],[-.87,.42],[-.8,.56],[-.72,.68],[-.6,.78],[-.43,.87],[-.25,.925],[-.045,.945],[.12,.941],[.29,.912],[.47,.86],[.575,.812],[.633,.779],[.671,.742],[.68,.72],[.678,.706],[.666,.692],[.647,.683],[.606,.68],[.59,.664],[.59,0]];
 part(head,rings(outer,.724,192),0);
 part(head,rings([[.598,.687],[.621,.686],[.626,.675],[.63,.632],[.637,.5],[.64,.2],[.64,0]],.724,160),1);
 const eyes: T.Group[]=[];
 for(const sign of [-1,1]){
  const o=group(head,.647*sign,0,0);eyes.push(o);
  spindle(o,.52,.070,0,0,.65,3,'z');
  part(o,rings([[.657,.49],[.665,.505],[.679,.512],[.699,.513],[.754,.51],[.774,.506],[.781,.498],[.785,.493],[.785,.469],[.782,.45],[.762,.429],[.752,.425],[.710,.422]],0,192),2);
  part(o,rings([[.642,.427],[.74,.426],[.754,.424],[.761,.418],[.761,.405],[.742,.390],[.715,.388],[.713,0]],0,160),3);
  for(let k=0;k<3;k++)part(o,new T.TorusGeometry(.392+.009*k,.003,6,96),8,0,0,.745+.004*k);
  const glass=[];
  for(let k=0;k<=26;k++){const r=.389*(1-k/26);glass.push([.734+.113*(1-(r/.39)**2),r])}
  part(o,rings(glass,0,192),sign<0?4.25:4);
  spindle(head,.346,.10,1.648*sign,-.06,-.07,8,'x');
  spindle(head,.32,.105,1.705*sign,-.06,-.07,2,'x',.022);
  spindle(head,.272,.032,1.76*sign,-.06,-.07,0,'x');
  const light=part(head,rings([[-.01,.025],[.012,.025],[.015,.022],[.015,0]],.052,24),5,1.776*sign,-.06,-.07);
  light.rotation.y=sign*Math.PI/2;light.rotation.x=.05;
 }
 // The upper gimbal moves with the face, the horizontal axle stays in its cradle.
 spindle(pivot,.245,.275,0,-.115,.0,8);
 spindle(pivot,.225,.44,0,-.26,0,2,'x');
 for(const s of [-1,1]){
  spindle(shell,.146,.093,s*.22,-1.077,0,8,'x');
  spindle(shell,.118,.1,s*.241,-1.077,0,2,'x');
  const cheek=spindle(shell,.104,.32,s*.21,-1.22,0,2);
  cheek.scale.z=1.6;
 }
 spindle(shell,.40,.13,0,-1.392,0,8);
 spindle(shell,.435,.099,0,-1.465,0,2);
 spindle(shell,.597,.08,0,-1.518,0,8);
 const torso=part(shell,rings([[-3.68,1.16],[-2.46,1.16],[-2.19,1.125],[-1.99,1.042],[-1.79,.922],[-1.64,.775],[-1.57,.66],[-1.55,.5],[-1.55,0]],.33,160),0);
 torso.rotation.x=-Math.PI/2;
 // Inset acoustic grille with a rolled lip. The lower assembly is mostly
 // visible on taller phones, where the shoulders stay in the opening shot.
 part(shell,rings([[.97,.181],[1.162,.197],[1.181,.182],[1.19,.167],[1.187,.146]],.478,48),8,0,-2.64);
 part(shell,rings([[1.18,.15],[1.191,.145],[1.191,.135]],.478,48),2,0,-2.64);
 part(shell,rings([[1.187,.14],[1.187,0]],.478,48),6,0,-2.64);
 for(const y of [-3.25,-3.58]){
  const seam=part(shell,rings([[0,1.141],[.024,1.17],[.068,1.17],[.082,1.145]],.33),8,0,y);
  seam.rotation.x=-Math.PI/2;
 }
 for(const sign of [-1,1]){
  const ax=group(shell,sign*1.13,-2.375,0);ax.rotation.z=sign*.25;
  spindle(ax,.675,.37,0,0,0,2,'x');
  const shoulder=part(ax,new T.SphereGeometry(1,96,64),0,sign*.35,-.02,0);
  shoulder.scale.set(.585,.744,.696);
 }
 addHardware({head,pivot,shell,eyes,part,rings,spindle});
 function resize(width: number,height: number){
  // Only the geometry pass needs MSAA; the last pass is a full-screen quad.
  // Prioritize native density on phones while bounding render-target memory.
  w=width;h=height;
  const density=Math.min(devicePixelRatio||1,2.5,Math.sqrt(4800000/(w*h)));
  renderer.setPixelRatio(density); renderer.setSize(w,h,false);
  renderer.getDrawingBufferSize(screen);
  framePlate();
  scale=Math.min(w*.274,h*.262);
  cam.aspect=w/h;
  lens.resize(w,h);
 }
 const project=(o:T.Object3D,x:number,y:number,z:number)=>{const v=o.localToWorld(new T.Vector3(x,y,z)).project(cam);return [(1+v.x)*w/2,(1-v.y)*h/2]};
 function setSurface(image:HTMLImageElement) {
  surface.image=image;
  surface.needsUpdate=true;
 }
 function frame(seconds:number, t:number, zoom:number, focus:number, longitude:number, softness:number, target:LensTarget, elapsed:number) {
  const {smoothstep,lerp} = T.MathUtils;
  const s=seconds, E=(a:number,b:number)=>T.MathUtils.smootherstep(s,a,b);
  // One continuous move: the camera leaves the right glass, travels
  // laterally across the bridge at the widest point and enters the left.
  const pull=E(.21,3.78);
  const fromGlass=E(.42,2.03);
  const bridge=E(1.58,5.04);
  const rack=.84+.16*bridge;
  const bgScale=1.51-.18*pull+.02*E(3.6,5.66);
  const bgX=.028-.035*E(.3,3.6)+.027*bridge;
  const bgY=-.087+.04*pull;
  const inv = 1/bgScale;
  room.style.transform="translate("+bgX*100+"%,"+(.45*(bgScale-1)+bgY)*100+"%) scale("+bgScale+")";
  framing.set(plate.x*inv,plate.y*inv,plate.z+.5*plate.x*(1-inv)-plate.x*bgX*inv,
    plate.y*(.5*(1-inv)+bgY*inv));
  room.style.filter="blur("+(rack*h*.0044)+"px)";
  // A gentle pullback in the landscape, flowing into the glass.
  uniforms.openingView.value=1-smoothstep(s,-3.8,.63);
  uniforms.vista.value=(1-.24*fromGlass)*(1-E(2.68,4.99));
  uniforms.glassMix.value=E(.26,1.53);
  // The coating can catch light before the reflected terrain starts to bend.
  uniforms.warp.value=E(.34,1.68);
  // Let the iris open and camera start moving before the coastlines resolve.
  uniforms.planetIn.value=surface.image ? smoothstep(t,.164,.443) : 0;
  const pan = smoothstep(t,.016,.338);
  const pass = smoothstep(t,.453,.708);
  const land = smoothstep(t,.525,.816);
  const dolly = smoothstep(t,.09,.631);
  const wake = smoothstep(t,.033,.229);
  pivot.rotation.order='YXZ';
  // Let the gaze follow the dolly by a few degrees. The bearings stay
  // level and the shoulders never reverse as the lens changes direction.
  const follow=1-E(1.73,4.99);
  pivot.rotation.set(.012*follow,.052*follow,-.009*follow,"YXZ");
  shell.rotation.set(0,0,0);
  // The front barrel moves forward a fraction as focus comes in.
  eyes[0].position.z=.046*focus;
  eyes[1].position.z=.023*wake;
  uniforms.alive.value=wake;
  uniforms.roomLight.value=studio.image?1:0;
  uniforms.focus.value=surface.image?focus:0;
  uniforms.longitude.value=longitude;
  uniforms.softness.value=softness;
  uniforms.passage.value=smoothstep(t,.466,.653);
  uniforms.daylight.value=smoothstep(t,.478,.792);

  cam.position.set(.647-1.294*bridge,.055*(1-bridge),
    5.42+2.73*pull-4.58*dolly-1.31*pass);
  scene.updateMatrixWorld(true);
  uniforms.headCentre.value.setFromMatrixPosition(head.matrixWorld);
  uniforms.headAxis.value.setFromMatrixColumn(head.matrixWorld,0);
  const eye=eyes[0];
  const centre=eye.localToWorld(new T.Vector3(0,0,.847));
  const distance=cam.position.z-centre.z;
  // Keep the reflected planet on its own, deeper focal plane. As the camera
  // crosses the outer ring it sweeps out of frame, but Earth is still in focus.
  // Keep the base of the model below the frame on tall phones.
  const opening=Math.max(scale,h*.205)*(1+.094*pan);
  const heroRadius=Math.min(w*.359,h*.302);
  const planet=lerp(lerp(opening*.307,heroRadius,zoom),target.radius,land);
  const barrel=lerp(planet/.79,Math.hypot(w,h)*1.04,pass);
  const fraction=planet/barrel;
  const closeFocal=barrel*(distance+.113*fraction*fraction)/.389;
  const otherEye=eyes[1].localToWorld(new T.Vector3(0,0,.847));
  const rearLens=cam.position.z-otherEye.z;
  const arcDepth=lerp(rearLens,distance,bridge);
  // Fill ultrawide corners at the start, and fit both lenses on portrait screens.
  const startRadius=Math.max(h*1.098,Math.hypot(w,h)*.538);
  const wideRadius=Math.max(h*.063,Math.min(h*1.098*Math.exp(-2.39),w*.137));
  const revealFocal=startRadius*Math.pow(wideRadius/startRadius,pull)*(arcDepth+.112)/.389;
  const focal=lerp(revealFocal,closeFocal,E(3.01,4.54));
  uniforms.discRadius.value=fraction;

  cam.fov=2*Math.atan(h/(2*focal))*180/Math.PI;
  cam.clearViewOffset();cam.updateProjectionMatrix();cam.updateMatrixWorld();
  const [x,y]=project(eye,0,0,.847);
  const [otherX,otherY]=project(eyes[1],0,0,.847);
  // Frame by optical centres, not by the body. This removes the secondary
  // sideways pan that previously interrupted the reflection handoff.
  const anchorX=w*(.50-.008*bridge);
  const portrait=1-smoothstep(w/h,.5,.84);
  const anchorY=h*(.50-(.081-.072*portrait)*E(1.48,3.54)+.047*E(3.35,5.63));
  const cx=lerp(anchorX+(x-otherX)*(1-bridge),target.x,land);
  const cy=lerp(anchorY+(y-otherY)*(1-bridge),target.y,land);
  cam.setViewOffset(w,h,x-cx,y-cy,w,h);
  uniforms.focalDistance.value=arcDepth+.05;
  lens.shoot(cam,t,cx,cy,planet,elapsed);
  return {x:cx,y:cy,rx:planet/.8};
 }
 function dispose(){
  room.style.removeProperty("transform");
  room.style.removeProperty("filter");

  lens.dispose();
  scene.traverse(object=>{if(object instanceof T.Mesh)object.geometry.dispose()});
  room.removeEventListener("load",updateRoom);
  studio.dispose();surface.dispose();shader.dispose();renderer.dispose();renderer.forceContextLoss();scene.clear();
 }
 return {resize,frame,setSurface,dispose};
}
