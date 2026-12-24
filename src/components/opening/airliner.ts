import * as T from "three";

type Point = [number, number, number];
type Ring = [x: number, radius: number, lift?: number];
type Section = [span: number, rise: number, leading: number, trailing: number, thickness: number];

// Nose +X, dorsal +Y. All parts with the same finish share one indexed mesh.
export function makeAirliner(): T.Group {
  const jet = new T.Group();
  const paint = {
    pearl: 0xfffcf1, alloy: 0xb7c7ca, pine: 0x0c514b, brass: 0xe8b467,
    glass: 0x132630, graphite: 0x172125,
  };
  type Finish = keyof typeof paint;
  const parts = new Map<Finish, { vertices: number[]; indices: number[] }>();

  // Join successive cross-sections. Separate surfaces retain a sharp crease
  // where the leading-edge metal, engine lips and painted skin meet.
  function loft(finish: Finish, rows: Point[][], reverse = false, closed = true) {
    const mesh = parts.get(finish) ?? { vertices: [], indices: [] };
    parts.set(finish, mesh);
    const n = rows[0].length;
    for (const [i, row] of rows.entries()) {
      const start = mesh.vertices.length / 3;
      for (const vertex of row) mesh.vertices.push(...vertex);
      if (!i) continue;
      for (let j = 0; j < n - (closed ? 0 : 1); j++) {
        const a = start - n + j, b = start - n + (j + 1) % n;
        if (reverse) mesh.indices.push(a, a+n, b, b, a+n, b+n);
        else mesh.indices.push(a, b, a+n, b, b+n, a+n);
      }
    }
  }
  function hull(finish: Finish, profile: Ring[], z = 0, steps = 28) {
    loft(finish, profile.map(([x, r, y = 0]) =>
      Array.from({ length: steps }, (_, i): Point => {
        const a = i * Math.PI * 2 / steps;
        return [x, y + r * Math.cos(a), z + r * Math.sin(a)];
      })));
  }
  hull("pearl", [
    [-5,.002,.23],[-4.92,.068,.22],[-4.5,.143,.175],[-3.84,.279,.105],
    [-3.18,.401,.03],[-2.62,.449],[-2.1,.46],[3.55,.46],[3.93,.445],
    [4.21,.405,-.018],[4.5,.361,-.042],[4.78,.268,-.04],
    [4.92,.184,-.045],[4.985,.086,-.05],[5,.002,-.05],
  ]);

  // Swept airfoils, with a rounded nose, cambered top and thin trailing edge.
  function foil(finish: Finish, side: number, stations: Section[]) {
    loft(finish, stations.map(([span, y, front, back, thickness]) =>
      Array.from({ length: 16 }, (_, i): Point => {
        const a = Math.PI * i / 8;
        const u = (1 - Math.cos(a)) / 2;
        const x = front + (back - front) * u;
        const h = thickness * (1 - u * .78) * Math.sin(a);
        return side ? [x, y + h + thickness * .5 * u * (1-u), side * span] : [x, span, h];
      })), side <= 0);
  }
  foil("pine", 0, [[.12,0,-2.74,-4.77,.118],[.48,0,-3.37,-4.8,.095],[1.48,0,-4.26,-4.95,.042]]);
  foil("brass", 0, [[1.48,0,-4.26,-4.95,.042],[1.55,0,-4.34,-4.94,.031]]);
  foil("pine", 0, [[1.55,0,-4.34,-4.94,.031],[1.69,0,-4.52,-4.92,.012]]);
  for (const side of [-1, 1]) {
    foil("pearl", side, [
      [.25,-.17,1.36,-1.81,.194],[.7,-.16,1.11,-1.68,.15],
      [1.8,-.08,.46,-1.08,.125],[2.8,.01,-.17,-1.23,.105],[3.82,.15,-.92,-1.59,.067],
      [4.48,.276,-1.41,-1.92,.047],[4.59,.345,-1.54,-1.99,.035],
    ]);
    // A brushed edge over the leading spar; broad enough to catch the
    // sunrise, but narrow enough to read as part of the airfoil.
    foil("alloy", side, [
      [.62,-.166,1.166,.88,.103],[1.8,-.079,.478,.239,.084],
      [3.82,.116,-.913,-1.07,.047],[4.49,.224,-1.401,-1.5,.029],
    ]);
    foil("pine", side, [[4.59,.345,-1.54,-1.99,.035],[4.72,.51,-1.66,-2.08,.027],[4.83,.67,-1.91,-2.18,.015],[4.87,.699,-2.06,-2.17,.006]]);
    foil("pearl", side, [[.04,.146,-3.01,-4.7,.089],[.49,.18,-3.36,-4.64,.073],[1.79,.35,-4.53,-4.92,.026]]);

    // Engines hang ahead of the wing. Hollow intake, rolled lip, exhaust cone.
    const z = side * 1.68;
    hull("alloy", [[-.16,.009,-.26],[.02,.121,-.26],[.83,.116,-.275],[1.17,.012,-.315]], z, 12);
    const pod = (finish: Finish, rings: number[][]) =>
      hull(finish, rings.map(([x,r]) => [x,r,-.578]), z, 20);
    pod("graphite", [[-.17,.001],[.14,.175],[.54,.195]]);
    pod("alloy", [[.017,.166],[.24,.214],[.42,.222]]);
    pod("pearl", [[.284,.236],[.49,.319],[.95,.35],[1.37,.335]]);
    pod("alloy", [[1.37,.335],[1.443,.312],[1.46,.287],[1.434,.26]]);
    pod("graphite", [[1.434,.26],[1.31,.241],[1.309,.01]]);
    pod("alloy", [[1.31,.054],[1.41,.002]]);

    // The windshield follows the narrowing nose. Map both halves separately
    // to leave a pearl-coloured bridge down the middle of the flight deck.
    const windscreen: Point[][] = [
      [[4.27,.362,.018],[4.27,.308,.209],[4.20,.236,.335],[3.99,.202,.405]],
      [[4.555,.249,.018],[4.528,.201,.183],[4.29,.124,.375],[4.06,.097,.436]],
    ];
    loft("glass", windscreen.map(row => row.map(([x,y,d]) => [x,y,d*side])), side < 0, false);
    for (let i = 0; i < 27; i++) {
      if (i === 5 || i === 22) continue;
      const x = 3.5 - i * .234;
      const window = (dx: number): Point[] => [[x+dx,.18,.432*side],[x+dx,.061,.465*side]];
      loft("glass", [window(-.054),window(.054)], side < 0, false);
    }
  }
  for (const [finish, {vertices,indices}] of parts) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    if (finish === "pearl") {
      // The near wing sits in the lee of the fuselage at this grazing
      // angle. Its underside picks up cooler colour from the water.
      const colors = [];
      for (let i=0; i<vertices.length; i+=3) {
        const z=vertices[i+2];
        const span=Math.abs(z);
        const wing = T.MathUtils.smoothstep(span,.45,.72);
        const root = 1-T.MathUtils.smoothstep(span,.6,3.4);
        const shade = wing*(z>0 ? .35+.32*root : .08+.18*root);
        colors.push(1-shade,1-.76*shade,1-.46*shade);
      }
      geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    }
    const metal = finish === "alloy" || finish === "brass";
    const material = new T.MeshStandardMaterial({
      vertexColors: finish === "pearl", color: paint[finish], roughness: metal ? .3 : .4, metalness: metal ? .43 : .055,
    });
    jet.add(new T.Mesh(geometry, material));
  }
  return jet;
}
