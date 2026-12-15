// Original articulated binocular model. The optical centres are projected every frame.
import * as T from "three";
export type LensTarget = { x: number; y: number; radius: number };
export function buildObserver(canvas: HTMLCanvasElement) {
 const context=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'low-power'});
 if(!context)return null;
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true,premultipliedAlpha:true});
 renderer.setClearColor(0,0);
 const scene=new T.Scene(), cam=new T.PerspectiveCamera(30,1,.05,50);
 cam.position.z=10;
 const group=(parent: T.Object3D,x=0,y=0,z=0)=>{const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g};
 const shell=group(scene),pivot=group(shell,0,-.82,0),head=group(pivot,0,.82,0);
 const surface = new T.Texture();
 surface.wrapS = T.RepeatWrapping;
 const uniforms={dark:{value:0},alive:{value:0},sweep:{value:0},
   earth:{value:surface},focus:{value:0},longitude:{value:0},softness:{value:0}};
 const shader=new T.ShaderMaterial({
   side:T.DoubleSide, uniforms, vertexShader:`
   varying vec3 n,v,p; attribute float finish; varying float materialIndex;
   void main(){
    vec4 pos=modelViewMatrix*vec4(position,1.);v=-pos.xyz;
    n=normalize(normalMatrix*normal);p=position;materialIndex=finish;
    gl_Position=projectionMatrix*pos;
   }`,
   fragmentShader:`
   varying vec3 n,v,p; varying float materialIndex; uniform float dark,alive,sweep;
   uniform sampler2D earth;
   uniform float focus,longitude,softness;
   float grain(vec2 q){vec3 a=fract(q.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z)-.5;}
   float bell(vec3 r,vec3 d,float k){return pow(max(dot(r,normalize(d)),0.),k);}
   float band(float x,float a,float radius,float edge){return 1.-smoothstep(radius,radius+edge,abs(x-a));}
   // Orthographic Earth inside the objective, under its moving reflections.
   // Rotate the visible hemisphere 23 degrees north, then turn east.
   vec3 globe(vec2 xy) {
     vec3 normal=vec3(xy,sqrt(max(0.,1.-dot(xy,xy))));
     vec2 yz=mat2(.921,-.391,.391,.921)*normal.yz;
     vec2 angles=vec2(atan(normal.x,yz.y)+longitude,asin(clamp(yz.x,-1.,1.)));
     vec3 map=texture2D(earth,.5+angles/vec2(6.283185,3.141593),softness*5.).rgb;
     float land=smoothstep(.055,.165+.23*softness,map.g);
     vec3 sea=vec3(.036,.20,.16);
     vec3 terrain=mix(vec3(.30,.60,.47),vec3(.91,.83,.58),map.r);
     vec3 pigment=mix(sea,terrain*(.78+.22*map.g),land);
     float day=max(0.,dot(normal,normalize(vec3(-.57,.58,.85))));
     float air=pow(1.-normal.z,2.);
     return pigment*(.38+.66*day)+vec3(.47,.79,.67)*air*(.38+.47*day);
   }
   void main(){
    vec3 N=normalize(n),V=normalize(v); if(dot(N,V)<0.)N=-N;
    vec3 R=reflect(-V,N);
    float rim=pow(1.-clamp(dot(N,V),0.,1.),2.7);
    float key=max(0.,dot(N,normalize(vec3(-.73,.88,.55))));
    float secondary=max(dot(N,normalize(vec3(.7,.28,-.6))),0.);
    float sky=dot(N,vec3(.0,.83,.32))*.5+.5;
    float metal=materialIndex;vec3 c;
    vec3 tint=mix(vec3(1.,.81,.616),vec3(.56,.84,1.),dark);
    vec3 foil=mix(vec3(.945,.69,.44),vec3(.74,.808,.857),dark);
    float noise=grain(gl_FragCoord.xy);
    float bounce=bell(R,vec3(-.81,.61,-.32),8.);
    float toplight=bell(R,vec3(.65,.82,.1),8.);
    float panel=band(R.x,-.68,.135,.068)*band(R.y,.34,.372,.098);
    float line=band(R.y,.68,.078,.12);
    if(metal<.5){
     // Pearlescent ceramic shell with a warm lower bounce.
     vec3 base=mix(vec3(.983,.944,.856),vec3(.76,.826,.892),dark);
     c=base*(.48+.28*sky+.28*key+.025*noise);
     c*=1.-.54*dark;
     c+=vec3(1.,.97,.88)*(.14*bounce+.1*toplight+.125*key*key+.09*pow(key,7.));
     c+=tint*(.2*secondary+.24*rim+.1*pow(1.-sky,3.));
     c+=vec3(.38,.35,.32)*(.15*panel+.09*line);
     c+=dark*vec3(.5,.61,.75)*(.39*sky*sky+.44*secondary+.13*line);
     if(p.y<-.78)c*=1.-.29*smoothstep(.78,.95,-p.y);
     vec3 excess=max(c-.725,vec3(0.));
     c=mix(min(c,vec3(.725))+.257*(1.-exp(-3.78*excess)),c,dark);
    }else if(metal<1.5){
     // Soft matte optical surround. Recessed shadows follow both lens seats.
     float d=length(vec2(abs(p.x)-.647,p.y));
     c=mix(vec3(.148,.117,.096),vec3(.041,.074,.097),dark)*(.64+sky*.42+key*.42);
     c+=.04*noise+.07*rim+.035*bounce;c*=.35+.65*smoothstep(.493,.58,d);
     c*=.69+.31*smoothstep(.0,.073,.683-length(vec2(max(abs(p.x)-.705,0.),p.y)));
    }else if(metal<2.5||metal>=7.5){
     float brush=grain(vec2(atan(p.y,p.x)*182.,length(p.xy)*1900.));
     float lobe=.16+.28*sky+.12*key+.25*pow(abs(R.y),4.)+.29*bounce+.35*toplight;
     lobe+=.24*line+.43*panel+.3*band(R.x,.91,.05,.09);
     lobe+=.25*band(R.y,-.65,.10,.125)+.039*brush;
     lobe-=.20*band(R.y,-.07,.09,.22);
     c=foil*lobe+.22*rim*tint+vec3(.31)*pow(key,26.);
     if(metal>7.5)c*=.30;
    }else if(metal<3.5){
     c=vec3(.032,.027,.027)+vec3(.038*key+.042*sky+.15*rim+.052*line+.052*panel+.021*noise);
    }else if(metal<4.5){
     // Convex objective, layered aperture, annular interference and a moving catchlight.
     vec2 uv=p.xy/.389;float r=length(uv),theta=atan(uv.y,uv.x);
     float ring=band(r,.818,.015,.014)+band(r,.882,.005,.013)+band(r,.654,.007,.009);
     float a=alive;
     vec3 iris=mix(vec3(.10,.50,.37),vec3(.08,.53,.89),dark);
     float pupil=smoothstep(.29+.16*(1.-a),.55+.05*(1.-a),r);
     c=vec3(.014,.029,.037)+iris*(.098+.47*a)*pupil*(.71-.44*uv.y);
     c+=iris*(.10*ring+.075*noise+.052*sin(154.*theta)*pupil);
     c*=1.-.84*smoothstep(.69,1.045,r);
     c+=iris*.30*band(r,.606,.002,.01)*(.5-.5*uv.y);
     float visible=metal>4.1?focus:0.;
     if(visible>0.){
       // Stay within the same iris from the first reflection to the rack focus.
       float size=.79;
       float edge=.012+.18*softness;
       float disc=1.-smoothstep(size-edge,size+.008,r);
       vec3 diffusion=vec3(.42,.54,.47)+.12*(uv.y-uv.x);
       vec3 planet=mix(globe(uv/size),diffusion,.96*softness);
       c=mix(c,planet,visible*disc);
       c+=vec3(.59,.82,.65)*band(r,size,.002,.019)*visible*visible*.34;
     }
     float windowLight=band(R.x,-.37+sweep,.24,.1)*band(R.y,.45,.17,.05);
     float strip=band(R.x,.5+sweep,.08,.028)*band(R.y,.22,.27,.065);
     float gloss=1.-.82*visible;
     c+=gloss*(vec3(.50,.79,.75)*windowLight*(.29+.29*a)+vec3(.65,.92,.80)*strip*.36);
     c+=gloss*vec3(.48,.80,.70)*.25*smoothstep(.21,.24,R.y+.18*R.x)*(1.-smoothstep(.30,.96,r));
     c+=gloss*vec3(.91,.99,1.)*1.27*bell(R,vec3(-.29+sweep,.42,1.),470.)*(.11+.89*a);
     c+=gloss*vec3(.34,.75,.67)*.5*bell(R,vec3(-.29+sweep,.42,1.),52.);
     c+=iris*.20*band(r,.966,.006,.01);
    }else if(metal<5.5){
     c=mix(vec3(.38,.14,.055),mix(vec3(1.,.5,.129),vec3(.55,.91,1.),dark),alive);
    }else if(metal<6.5){
     c=mix(vec3(.85,.748,.63),vec3(.21,.28,.35),dark)*(.4+.43*key+.25*sky+.07*noise+.023*sin(p.y*720.));
    }else{
     c=vec3(.51,.349,.259)*(.6+.51*sky+.03*noise);
    }
    gl_FragColor=vec4(c,1.);
   }`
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
 part(head,rings(outer,.724),0);
 part(head,rings([[.598,.687],[.621,.686],[.626,.675],[.63,.632],[.637,.5],[.64,.2],[.64,0]],.724),1);
 const eyes: T.Group[]=[];
 for(const sign of [-1,1]){
  const o=group(head,.647*sign,0,0);eyes.push(o);
  spindle(o,.52,.070,0,0,.65,3,'z');
  part(o,rings([[.657,.49],[.665,.505],[.679,.512],[.699,.513],[.754,.51],[.774,.506],[.781,.498],[.785,.493],[.785,.469],[.782,.45],[.762,.429],[.752,.425],[.710,.422]]),2);
  part(o,rings([[.642,.427],[.74,.426],[.754,.424],[.761,.418],[.761,.405],[.742,.390],[.715,.388],[.713,0]]),3);
  for(let k=0;k<3;k++)part(o,new T.TorusGeometry(.392+.009*k,.003,6,96),8,0,0,.745+.004*k);
  const glass=[];
  for(let k=0;k<=26;k++){const r=.389*(1-k/26);glass.push([.734+.113*(1-(r/.39)**2),r])}
  part(o,rings(glass),sign<0?4.25:4);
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
 const torso=part(shell,rings([[-9.7,1.12],[-2.46,1.16],[-2.19,1.125],[-1.99,1.042],[-1.79,.922],[-1.64,.775],[-1.57,.66],[-1.55,.5],[-1.55,0]],.33),0);
 torso.rotation.x=-Math.PI/2;
 const chest=part(shell,rings([[-9.9,.548],[-2.75,.56],[-2.45,.5],[-2.22,.41],[-2.076,.23],[-2.05,0]],.453),6,0,0,.626);chest.rotation.x=-Math.PI/2;
 for(const sign of [-1,1]){
  const ax=group(shell,sign*1.13,-2.375,0);ax.rotation.z=sign*.25;
  spindle(ax,.675,.37,0,0,0,2,'x');
  const shoulder=part(ax,new T.SphereGeometry(1,48,32),0,sign*.35,-.02,0);
  shoulder.scale.set(.585,.744,.696);
  spindle(shell,.46,5.3,sign*1.57,-5.41,0,8);
  spindle(shell,.49,4.82,sign*1.57,-5.528,0,0,'y',.13);
 }
 let w=1, h=1, scale=1;
 function resize(width: number,height: number){
  w=width;h=height;const density=Math.min(devicePixelRatio||1,1.65,Math.sqrt(2300000/(w*h)));
  renderer.setPixelRatio(density); renderer.setSize(w,h,false);
  scale=Math.min(w*.238,h*.278);
  cam.aspect=w/h;
  uniforms.dark.value=0;
 }
 const project=(o:T.Object3D,x:number,y:number,z:number)=>{const v=o.localToWorld(new T.Vector3(x,y,z)).project(cam);return [(1+v.x)*w/2,(1-v.y)*h/2]};
 function setSurface(image:HTMLImageElement) {
  surface.image=image;
  surface.needsUpdate=true;
 }
 function frame(raise:number,tilt:number,zoom:number,glow:number,focus:number,longitude:number,softness:number,target:LensTarget){
  // Track the optical centre independently of magnification, right up to the portrait.
  pivot.rotation.order='YXZ';pivot.rotation.x=.285-.323*raise+.039*tilt;
  pivot.rotation.y=.34*(1-raise)+.113*tilt; pivot.rotation.z=-.03+.16*tilt;
  shell.rotation.y=.027*(1-raise);
  uniforms.alive.value=glow;uniforms.sweep.value=(raise-.66)*.20-.12*tilt;
  uniforms.focus.value=surface.image?focus:0;
  uniforms.longitude.value=longitude;
  uniforms.softness.value=softness;
  const k=T.MathUtils.lerp(scale,target.radius / (.389*.79*10/(10-.77)),zoom);
  cam.fov=2*Math.atan(h/(20*k))*180/Math.PI;cam.clearViewOffset();cam.updateProjectionMatrix();cam.updateMatrixWorld();scene.updateMatrixWorld(true);
  const [x,y]=project(eyes[0],0,0,.769);
  const cx=w*.5+(x-w*.5)*scale/k;
  const cy=h*(w/h<.85?.425:.405)+(y-h*.5)*scale/k;
  cam.setViewOffset(w,h,x-T.MathUtils.lerp(cx,target.x,zoom),y-T.MathUtils.lerp(cy,target.y,zoom),w,h);
  renderer.render(scene,cam);
  return eyes.map(o=>{const [x,y]=project(o,0,0,.753),r=project(o,.382,0,.753),t=project(o,0,.382,.753);
   return {x,y,rx:Math.hypot(r[0]-x,r[1]-y),ry:Math.hypot(t[0]-x,t[1]-y),rot:Math.atan2(r[1]-y,r[0]-x)}});
 }
 function dispose(){
  scene.traverse(object=>{if(object instanceof T.Mesh)object.geometry.dispose()});
  surface.dispose();shader.dispose();renderer.dispose();renderer.forceContextLoss();scene.clear();
 }
 return {resize,frame,setSurface,dispose};
}
