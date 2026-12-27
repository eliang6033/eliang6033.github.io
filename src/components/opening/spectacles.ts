import * as T from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

// Local coordinates of the right lens in the design drawing. Mirror the part
// around the optical centre, not the screen, so the two hinges face out.
const unit = 1 / 240;
const path = (commands: number[][]) => {
  const line = new T.Path();
  const [[x,y], ...curves] = commands;
  line.moveTo(x*unit,y*unit);
  for (const [a,b,c,d,e,f] of curves)
    line.bezierCurveTo(a*unit,b*unit,c*unit,d*unit,e*unit,f*unit);
  return line;
};

const opening = path([
  [-100,22],
  [-99,75,-63,94,-6,96],
  [61,99,102,82,102,23],
  [102,-15,93,-70,73,-88],
  [60,-100,35,-103,-2,-103],
  [-38,-103,-63,-99,-75,-84],
  [-91,-64,-101,-10,-100,22],
]);

const outside = path([
  [-121,65],
  [-106,92,-64,112,-5,113],
  [54,115,91,104,135,91],
  [140,89,141,86,141,80],
  [141,76,141,72,139,70],
  [128,66,125,57,122,38],
  [117,-2,108,-69,83,-95],
  [67,-111,40,-114,-2,-114],
  [-43,-114,-71,-111,-84,-93],
  [-103,-69,-111,-6,-119,46],
  [-120,52,-124,60,-121,65],
]);

export function spectacleContours() {
  return { rim: outside.getPoints(36), glass: opening.getPoints(36) };
}

function acetate() {
  const rim = new T.Shape(outside.getPoints(24));
  rim.holes.push(opening);
  const block = new T.ExtrudeGeometry(rim, {
    steps: 1, depth: .106, curveSegments: 28,
    bevelThickness: .013, bevelSize: .009, bevelSegments: 6,
  });
  block.deleteAttribute('normal');
  block.deleteAttribute('uv');
  const polished = mergeVertices(block, .00001);
  block.dispose();
  polished.computeVertexNormals();
  return polished;
}

// A recessed seat just inside the chamfer. Its sharply rolled inner edge
// catches a thin glint even when the bezel is in extreme close-up.
function eyewire() {
  const points = opening.getSpacedPoints(224);
  points.pop();
  const xyz: number[] = [], idx: number[] = [];
  const n = points.length;
  for (const [scale,z] of [[1,.75],[.992,.763],[.981,.769],[.973,.77],
    [.965,.769],[.959,.766],[.955,.758],[.953,.74]]) {
    const start = xyz.length/3;
    points.forEach(({x,y},i)=>{
      xyz.push(scale*x,scale*y,z);
      const a = start+i, b = start+(i+1)%n;
      if (start) idx.push(a-n,b-n,b,a-n,b,a);
    });
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  mesh.setIndex(idx);
  mesh.computeVertexNormals();
  return mesh;
}

// The inner part has the exact curvature of the original camera objective:
// z=.847-.113*(r/.389)^2. Only the outer shoulder blends into the eyewire.
// uv.x measures position from optical centre to *this* glass outline.
function element() {
  const rim = opening.getSpacedPoints(216);
  rim.pop();
  const positions: number[] = [0,0,.847], uv: number[] = [0,0], idx: number[] = [];
  const count = rim.length, steps = 42;
  for (let k=1; k<=steps; k++) {
    const u = k/steps;
    for (let i=0; i<count; i++) {
      const x = u*rim[i].x, y = u*rim[i].y;
      const r = Math.hypot(x,y);
      const z = .847 - .113*(Math.min(r,.313)/.389)**2
        - .025*(1-Math.exp(-18.7*Math.max(0,r-.313)));
      const a = positions.length/3, b = a-i+(i+1)%count;
      positions.push(x,y,z);
      uv.push(u,0);
      if (k===1) idx.push(0,b,a);
      else idx.push(a-count,b-count,b,a-count,b,a);
    }
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  mesh.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  mesh.setIndex(idx);
  mesh.computeVertexNormals();
  return mesh;
}

type Attach = (parent:T.Object3D, geometry:T.BufferGeometry, finish:number, x?:number, y?:number, z?:number) => T.Mesh;

export function mountSpectacles(head:T.Group, eyes:T.Group[], part:Attach, frame=acetate()) {
  const lens = element(), lip = eyewire();
  eyes.forEach((eye,i)=>{
    const side = i ? 1 : -1;
    part(eye, frame, 9, 0,0,.663).scale.x = side;
    part(eye, lip, 12).scale.x = side;
    // Each pane uses a different exposure. Keep independent material IDs.
    part(eye, i ? lens : lens.clone(), i ? 4 : 4.25).scale.x = side;
    for(const x of [109, 125]){
      part(eye,new T.SphereGeometry(.017,24,16),10,side*x*unit,(80-(x-109)*.09)*unit,.781).scale.z=.47;
    }
  });
  // The bridge sits almost level. Only its short end pieces turn down
  // and tuck behind the inside corners of the acetate.
  const shoulder = [
    new T.Vector3(.092,.340,.763),
    new T.Vector3(.125,.337,.758),
    new T.Vector3(.143,.328,.751),
    new T.Vector3(.149,.308,.741),
    new T.Vector3(.157,.273,.724),
  ];
  const bridge = new T.CatmullRomCurve3([
    ...shoulder.map(({x,y,z}) => new T.Vector3(-x,y,z)).reverse(),
    new T.Vector3(0,.342,.765),
    ...shoulder,
  ]);
  part(head,new T.TubeGeometry(bridge,64,.018,20),11);
}
