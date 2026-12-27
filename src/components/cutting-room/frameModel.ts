import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mountSpectacles, spectacleContours } from "../opening/spectacles";

// Sample the two original outlines on the same radial lines. That keeps a
// bevel together with its own strip of frame, including around the hinges.
function wire(){
  const {rim,glass}=spectacleContours();
  function radius(path:T.Vector2[], x:number,y:number){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      const u=x*a.y-y*a.x, v=x*b.y-y*b.x;
      if(u*v>0 || u===v) continue;
      const t=u/(u-v);
      const r=x*(a.x+(b.x-a.x)*t)+y*(a.y+(b.y-a.y)*t);
      if(r>0) return r;
    }
    return .42;
  }
  const xyz:number[]=[],idx:number[]=[];
  const count=480;
  for(let i=0;i<count;i++){
    const a=(i/count-.5)*Math.PI*2;
    const x=Math.cos(a),y=Math.sin(a);
    const l=radius(glass,x,y),r=radius(rim,x,y);
    const profile=[
      [l-.006,.096],[l-.005,.106],[l,.114],[l+.007,.119],
      [l+.011,.120],[r-.011,.12],[r-.006,.119],[r+.001,.116],
      [r+.006,.11],[r+.009,.102],[r+.01,.091],[r+.010,.018],
      [r+.009,.009],[r+.004,0],[r-.003,-.006],[l+.003,-.006],
      [l-.004,-.002],[l-.006,.007],
    ];
    const n=profile.length;
    profile.forEach(([d,z],j)=>{
      xyz.push(x*d,y*d,z);
      const m=i*n,k=(i+1)%count*n, next=(j+1)%n;
      idx.push(m+j,m+next,k+j,k+j,m+next,k+next);
    });
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// In the optical illusion, each patch is at a fixed depth: broad wedges
// of glass and narrower strips of acetate.
const stops = [[.22, -.11, .115, .31, -.16], [.105, .31, -.085, .215, -.125]];
const lenses = [[-.081, .02, -.124, .26, .14, -.16], [.16, -.12, .082, -.145, .31, .05]];
const rims = [
  [.12,-.1,-.02,.01,-.13,.13,.27,.22,-.1,.07,.315,.02],
  [.11,.25,-.055,-.14,.01,.21,-.12,0,.18,-.165,.255,-.1],
];
function fragmentDepth(p: T.Vector3, finish: number) {
  const left = p.x < 0;
  if (finish === 11 && Math.abs(p.x) < .18) return .254; // bridge
  if (finish === 7) {
    return stops[Number(left)][Math.min(4, Math.floor(Math.abs(p.z)*2.1))];
  }
  if (finish >= 10 && finish !== 12) return left ? .12 : .22;
  if (finish === 8) return left ? -.088 : .22;
  const angle = Math.atan2(p.y / .81, Math.abs(p.x) - .576) / (2*Math.PI) + .5;
  if (finish < 5) {
    const sector = (angle + (left ? .057 : .103)) % 1;
    return lenses[Number(left)][Math.floor(sector * 6)];
  }
  return rims[Number(left)][Math.min(11, Math.floor(angle*12))];
}

export function makeFrame(metal: T.Material, crystal: T.Material) {
  const face = new T.Group();
  const eyes = [-1, 1].map(side => {
    const eye = new T.Group();
    eye.position.x = side * .576;
    face.add(eye);
    return eye;
  });
  function add(parent: T.Object3D, shape: T.BufferGeometry, finish: number, x=0, y=0, z=0) {
    const mesh = new T.Mesh(shape, finish < 5 ? crystal : metal);
    mesh.userData.finish = finish;
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  // Use the very same Bézier dies as the prologue, in a slimmer optical mount.
  mountSpectacles(face, eyes, add, wire());
  face.scale.set(1,.81,.53);
  face.position.z = -.388;
  const assembly = new T.Group();
  assembly.add(face);
  for (const s of [-1,1]) {
    const hinge = new T.Group();
    hinge.scale.x = s;
    assembly.add(hinge);
    const box = (w:number,h:number,d:number, r:number) => new RoundedBoxGeometry(w,h,d,3,r);
    add(hinge,box(.055,.082,.092,.009),10,1.116,.26,-.07);
    add(hinge,new T.CylinderGeometry(.019,.019,.097,20),11,1.146,.26,-.095);
    add(hinge,box(.065,.088,.125,.013),8,1.122,.26,-.164);
    add(hinge,box(.064,.09,.011,.004),11,1.122,.26,-.213);
    const arc = new T.CatmullRomCurve3([
      [1.122,.26,-.215],[1.122,.25,-.43],[1.115,.231,-.82],[1.087,.192,-1.35],
      [1.065,.16,-1.61],[1.04,.095,-1.79],[.994,-.065,-2.065],[.967,-.104,-2.19],
    ].map(([x,y,z])=>new T.Vector3(x,y,z)));
    // Vary the cross-section from the hinge to the curved earpiece.
    const tube = new T.TubeGeometry(arc,100,.025,18);
    const verts = tube.attributes.position;
    const pos = new T.Vector3();
    for (let j=0; j<=100; j++) {
      const u = j/100, center = arc.getPointAt(u);
      for (let i=0; i<19; i++) {
        const k = 19*j+i;
        pos.fromBufferAttribute(verts,k).sub(center);
        pos.y *= 1 + .76*Math.exp(-7*u) + .72*Math.exp(-60*(u-.89)**2);
        pos.x *= .9;
        pos.add(center);
        verts.setXYZ(k,pos.x,pos.y,pos.z);
      }
    }
    tube.computeVertexNormals();
    add(hinge,tube,7);
    add(hinge,new T.SphereGeometry(.025,20,16),7,.967,-.104,-2.19).scale.set(.92,1.35,1);
    add(hinge,new T.TubeGeometry(new T.CatmullRomCurve3([
      new T.Vector3(.161,.07,-.017),new T.Vector3(.125,.05,-.075),
      new T.Vector3(.125,-.022,-.12),new T.Vector3(.155,-.02,-.13),
    ]),18,.007,10),11);
    const pad = add(hinge,new T.SphereGeometry(1,24,16),13,.154,-.05,-.133);
    pad.scale.set(.021,.074,.043);
    pad.rotation.z = .31;
    add(hinge,new T.SphereGeometry(.017,18,12),11,.154,-.043,-.118);
  }
  // Bake locally so a change of viewpoint cannot change the depth of a fragment.
  assembly.updateMatrixWorld(true);
  const batch = [metal,crystal].map(material=>({
    material, xyz:[] as number[], normal:[] as number[], surface:[] as number[], offset:[] as number[],
  }));
  const p = new T.Vector3(), q = new T.Vector3(), n = new T.Vector3();
  const used = new Set<T.BufferGeometry>();
  assembly.traverse(part=>{
    if (!(part instanceof T.Mesh)) return;
    const shape = part.geometry as T.BufferGeometry;
    used.add(shape);
    const data = batch[part.material===metal?0:1], m = part.matrixWorld;
    const inverse = new T.Matrix3().getNormalMatrix(m);
    const flip = m.determinant() < 0;
    const {position, normal} = shape.attributes;
    const vertex = (i:number)=>shape.index?.getX(i) ?? i;
    for(let i=0; i<(shape.index?.count ?? position.count); i+=3) {
      p.set(0,0,0);
      for(let k=0;k<3;k++) p.add(q.fromBufferAttribute(position,vertex(i+k)));
      const offset=fragmentDepth(p.multiplyScalar(1/3).applyMatrix4(m),part.userData.finish);
      for(let k=0;k<3;k++) {
        const a = vertex(i+(flip?2-k:k));
        q.fromBufferAttribute(position,a).applyMatrix4(m);
        n.fromBufferAttribute(normal,a).applyMatrix3(inverse).normalize();
        data.xyz.push(q.x,q.y,q.z);
        data.normal.push(n.x,n.y,n.z);
        data.surface.push(part.userData.finish);
        data.offset.push(offset);
      }
    }
  });
  used.forEach(g=>g.dispose());
  return batch.map(({xyz,normal,surface,offset,material})=>{
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute("normal", new T.Float32BufferAttribute(normal,3));
    geometry.setAttribute("finish", new T.Float32BufferAttribute(surface,1));
    geometry.setAttribute("offset", new T.Float32BufferAttribute(offset,1));
    const mesh = new T.Mesh(geometry,material);
    mesh.frustumCulled=false;
    return mesh;
  });
}
