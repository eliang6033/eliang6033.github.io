import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type HardwareKit = {
  head: T.Group;
  pivot: T.Group;
  shell: T.Group;
  eyes: T.Group[];
  part: (parent: T.Object3D, shape: T.BufferGeometry, finish: number, x?: number, y?: number, z?: number) => T.Mesh;
  rings: (profile: number[][], flat?: number, segments?: number) => T.BufferGeometry;
  spindle: (parent: T.Object3D, radius: number, depth: number, x: number, y: number, z: number,
    finish: number, axis?: string, bevel?: number) => T.Mesh;
};

// Bake each rigid assembly in its own coordinates. All pieces share the
// observer shader, so a whole set of machined details costs one draw call.
function assembly(parent: T.Group, make: (parts: T.Group) => void) {
  const parts = new T.Group();
  make(parts);
  const pieces = parts.children as T.Mesh[];
  const geometry = mergeGeometries(pieces.map(piece => {
    piece.updateMatrix();
    return piece.geometry.applyMatrix4(piece.matrix);
  }));
  parent.add(new T.Mesh(geometry, pieces[0].material));
}

export function addHardware({ head, pivot, shell, eyes, part, rings, spindle }: HardwareKit) {
  const brass = 2, graphite = 3, steel = 8;
  const sides = [-1, 1];
  const forward = new T.Vector3(0, 0, 1);

  // Counterbored fasteners: dark seat, chamfered rim and hexagonal socket.
  function socket(parts: T.Group, x: number, y: number, z: number, radius: number, axis: number | T.Vector3 = 0) {
    const cut = (profile: number[][], finish: number, facets = 20) => {
      const piece = part(parts, rings(profile, 0, facets), finish, x, y, z);
      piece.scale.setScalar(radius);
      if (typeof axis === "number") piece.rotation.y = axis;
      else piece.quaternion.setFromUnitVectors(forward, axis);
    };
    cut([[-.2,.99],[.09,1],[.09,0]], graphite);
    cut([[.06,.82],[.21,.81],[.3,.69],[.3,.39],[.25,.31]], brass);
    cut([[.26,.43],[.32,.38],[.32,0]], graphite, 6);
  }

  eyes.forEach(eye => assembly(eye, parts => {
    // Axial knurling on the focusing collar catches the light as the head turns.
    const segments = 288;
    const collar = rings([[.696,.511],[.701,.518],[.733,.518],[.738,.509]], 0, segments);
    const vertices = collar.getAttribute("position");
    for (let i = segments; i < 3 * segments; i += 3) {
      vertices.setXY(i, vertices.getX(i) * .992, vertices.getY(i) * .992);
    }
    collar.computeVertexNormals();
    part(parts, collar, steel);
    part(parts, rings([[.761,.427],[.769,.431],[.774,.437],[.774,.444]]), steel);
    for (let i = 0; i < 3; i++) {
      const angle = Math.PI * (.5 + i * 2 / 3);
      socket(parts, .48 * Math.cos(angle), .48 * Math.sin(angle), .785, .014);
    }
  }));

  assembly(head, parts => {
    // The enclosure split follows the capsule, just ahead of the ear joints.
    part(parts, rings([[.293,.91],[.296,.913],[.308,.909],[.311,.904]], .724), steel);
    part(parts, rings([[.648,.684],[.653,.681],[.666,.689],[.667,.694]], .724), graphite);
    for (const side of sides) {
      const yaw = side * Math.PI / 2;
      part(parts, rings([[0,.268],[.005,.276],[.005,.286],[0,.29]], 0, 64),
        graphite, side * 1.756, -.06, -.07).rotation.y = yaw;
      for (let i = 0; i < 3; i++) {
        const angle = i * 2 * Math.PI / 3;
        socket(parts, side * 1.776, -.06 + .213 * Math.sin(angle), -.07 + .213 * Math.cos(angle), .019, yaw);
      }
      // Staggered air intakes sit tangent to the tapered sides of the housing.
      for (let row = 0; row < 2; row++) {
        const z = .383 + row * .046;
        const slope = .052 / .18;
        const r = .912 - (z - .29) * slope;
        for (let i = 0; i < 7 - row; i++) {
          const a = (i + row * .5 - 3) * .058 - .06;
          const dx = side * Math.cos(a), dy = Math.sin(a);
          const vent = part(parts, rings([[-.003,.013],[.002,.013],[.001,0]], 0, 12),
            graphite, side * .724 + r * dx, r * dy, z);
          vent.quaternion.setFromUnitVectors(forward, new T.Vector3(dx, dy, slope).normalize());
        }
      }
    }
  });

  assembly(pivot, parts => {
    spindle(parts, .232, .143, 0, -.26, 0, steel, "x");
    for (const side of sides) spindle(parts, .229, .015, side * .097, -.26, 0, graphite, "x");
  });

  assembly(shell, parts => {
    spindle(parts, .415, .022, 0, -1.365, 0, steel);
    spindle(parts, .6, .018, 0, -1.525, 0, brass);
    spindle(parts, .614, .038, 0, -1.557, 0, graphite);

    // The upper chest is the tapered part of the torso capsule. Sink both
    // sides of the gasket into it and align the two seats to its normals.
    const slope = (.922 - .775) / (1.79 - 1.64);
    const chest = (depth: number) => .775 + slope * (depth - 1.64);
    const joint = [[1.75,-.008],[1.754,.003],[1.762,.003],[1.766,-.008]];
    part(parts, rings(joint.map(([d, inset]) => [-d, chest(d) + inset]), .33, 160), graphite)
      .rotation.x = -Math.PI / 2;
    for (const side of sides) {
      const dx = side * Math.sin(Math.PI / 8), dz = Math.cos(Math.PI / 8);
      const r = chest(1.695);
      socket(parts, side * .33 + dx * r, -1.695, dz * r, .021,
        new T.Vector3(dx, slope, dz).normalize());

      // Follow the tilted ellipsoid of each shoulder cap rather than fitting
      // a circular torus, which would float above the front of the shell.
      const arc = [[.025,-.008],[.029,.004],[.04,.004],[.044,-.008]];
      const cap = rings(arc.map(([x, inset]) =>
        [x, Math.sqrt(1 - (x / .585) ** 2) + inset]), 0, 96);
      cap.scale(.696, .744, 1).rotateY(side * Math.PI / 2)
        .translate(side * .35, -.02, 0).rotateZ(side * .25);
      part(parts, cap, steel, side * 1.13, -2.375);

      socket(parts, side * .29, -1.077, 0, .069, side * Math.PI / 2);
      // Insulating collars around the shoulder bearings and the upper arms.
      const bearing = spindle(parts, .682, .067, side * 1.21, -2.355, 0, graphite, "x");
      bearing.rotateOnWorldAxis(new T.Vector3(0, 0, 1), side * .25);
      spindle(parts, .484, .072, side * 1.57, -3.059, 0, steel);
      spindle(parts, .48, .018, side * 1.57, -3.024, 0, brass);
    }
  });
}
