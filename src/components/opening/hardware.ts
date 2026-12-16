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
  function socket(parts: T.Group, x: number, y: number, z: number, radius: number,
    axis: number | T.Vector3 = 0, finish = brass) {
    const cut = (profile: number[][], finish: number, facets = 20) => {
      const piece = part(parts, rings(profile, 0, facets), finish, x, y, z);
      piece.scale.setScalar(radius);
      if (typeof axis === "number") piece.rotation.y = axis;
      else piece.quaternion.setFromUnitVectors(forward, axis);
    };
    cut([[-.2,.99],[.09,1],[.09,0]], graphite);
    cut([[.06,.82],[.21,.81],[.3,.69],[.3,.39],[.25,.31]], finish);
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
    // Short, mirrored index scales on the flat brass land of the lens rim.
    const outward = eye.position.x < 0 ? Math.PI : 0;
    for (let i = -4; i <= 4; i++) {
      const a = outward + .075 * i;
      const major = i % 4 === 0;
      const mark = rings([[.783,.004],[.787,.004],[.787,0]], major ? .006 : .002, 6);
      part(parts, mark, graphite, .481 * Math.cos(a), .481 * Math.sin(a)).rotation.z = a;
    }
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
      // The mounting flange reaches under the curved housing, including
      // the rear edge where the housing falls away from the axle.
      const ear = (profile: number[][], finish: number) => {
        part(parts, rings(profile, 0, 64), finish, 0, -.06, -.07).rotation.y = yaw;
      };
      ear([[1.48,.368],[1.628,.368],[1.643,.36],[1.647,.34]], graphite);
      ear([[1.633,.354],[1.64,.359],[1.659,.359],[1.666,.353],[1.666,.34]], steel);
      ear([[1.686,.34],[1.69,.35],[1.7,.349],[1.703,.339],[1.703,.316]], graphite);
      ear([[1.754,.268],[1.761,.276],[1.761,.286],[1.756,.29]], graphite);
      // Recess the existing amber indicator within a stepped, weatherproof hub.
      ear([[1.77,.165],[1.778,.166],[1.783,.16],[1.783,0]], graphite);
      ear([[1.781,.151],[1.788,.146],[1.789,.128],[1.783,.122]], steel);
      ear([[1.782,.119],[1.786,.116],[1.786,.105],[1.782,.1]], brass);
      for (let i = 0; i < 3; i++) {
        const angle = i * 2 * Math.PI / 3;
        socket(parts, side * 1.776, -.06 + .213 * Math.sin(angle), -.07 + .213 * Math.cos(angle), .019, yaw);
        // Three short radial ports between adjacent mounting screws.
        for (const j of [-1, 0, 1]) {
          const a = angle + Math.PI / 3 + j * .154;
          const slot = rings([[-.003,.008],[.002,.008],[.003,0]], j ? .012 : .021, 8);
          slot.rotateZ(-side * a).rotateY(yaw);
          part(parts, slot, graphite, side * 1.776, -.06 + .213 * Math.sin(a), -.07 + .213 * Math.cos(a));
        }
      }
      // The fixed lens seat overlaps the moving barrel even at full extension.
      const mount = [[.614,.545],[.636,.551],[.645,.548],[.654,.535],[.663,.532],[.666,.518],[.662,.499]];
      part(parts, rings(mount, 0, 96), graphite, side * .647);
      part(parts, rings([[.646,.545],[.648,.547],[.652,.545],[.654,.532]], 0, 96), steel, side * .647);
      // Flush, blackened fittings on the faceplate, clear of the moving lenses.
      for (const y of [-.45, .45]) socket(parts, side * .27, y, .6375, .021, 0, steel);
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
    for (const side of sides) {
      spindle(parts, .229, .015, side * .097, -.26, 0, graphite, "x");
      part(parts, rings([[.044,.229],[.048,.235],[.058,.235],[.062,.229]], 0, 48),
        brass, 0, -.26).rotation.y = side * Math.PI / 2;
    }
  });

  assembly(shell, parts => {
    spindle(parts, .415, .022, 0, -1.365, 0, steel);
    spindle(parts, .6, .018, 0, -1.525, 0, brass);
    spindle(parts, .614, .038, 0, -1.557, 0, graphite);
    // Bellows seal on the stationary collar, below the rotating yoke.
    const folds = [[-1.419,.398],[-1.412,.429],[-1.404,.434],[-1.395,.43],[-1.383,.405],
      [-1.362,.406],[-1.351,.429],[-1.341,.433],[-1.334,.429],[-1.323,.392],[-1.323,.346],[-1.33,.342]];
    part(parts, rings(folds, 0, 64), graphite).rotation.x = -Math.PI / 2;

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
      // Sealed cable glands. The free end of each service loop disappears
      // into the housing above the gimbal, clear of the horizontal pivot.
      const x = side * .222;
      const ferrule = [[-1.339,.055],[-1.303,.055],[-1.297,.045],[-1.261,.045],[-1.254,.033]];
      part(parts, rings(ferrule, 0, 16), steel, x, 0, .225).rotation.x = -Math.PI / 2;
      part(parts, rings([[-1.29,.044],[-1.286,.048],[-1.274,.048],[-1.27,.044]], 0, 16),
        brass, x, 0, .225).rotation.x = -Math.PI / 2;
      const loom = new T.CubicBezierCurve3(
        new T.Vector3(x,-1.28,.225), new T.Vector3(x,-1.13,.225),
        new T.Vector3(side * .44,-1.19,.27), new T.Vector3(side * .335,-.74,.21));
      const sheath = new T.TubeGeometry(loom, 12, .032, 10);
      sheath.deleteAttribute("uv"); // Match the attributes of the merged lathed parts.
      part(parts, sheath, graphite);

      // The arm itself moves independently; only the bearing stays here.
      const bearing = spindle(parts, .682, .067, side * 1.21, -2.355, 0, graphite, "x");
      bearing.rotateOnWorldAxis(new T.Vector3(0, 0, 1), side * .25);
    }
  });
}
