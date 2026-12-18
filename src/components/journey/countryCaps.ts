import { BufferAttribute, BufferGeometry } from "three";
import Geometry from "three-conic-polygon-geometry";

type Cap = { position: string; uv: string; index: string };
const decode = (base64: string) => Uint8Array.from(atob(base64), c => c.charCodeAt(0)).buffer;

// Keep the original API and exact mesh attributes. A changed GeoJSON file,
// different layer, radius or resolution automatically uses normal tessellation.
export function cachedCaps(cache: Record<string, Cap>) {
  return function CountryCap(...args: ConstructorParameters<typeof Geometry>) {
    const [coords, bottom, top, base, cap, sides, resolution] = args;
    const hit = coords[0]?.length >= 300 && bottom === 0 && top === 100 && base === false &&
      cap === true && sides === false && resolution === 5 && cache[JSON.stringify(coords)];
    if (!hit) return new Geometry(...args);
    const mesh = new BufferGeometry();
    const indices = new Uint16Array(decode(hit.index));
    mesh.setIndex(new BufferAttribute(indices, 1));
    mesh.setAttribute("position", new BufferAttribute(new Float32Array(decode(hit.position)), 3));
    mesh.setAttribute("uv", new BufferAttribute(new Float32Array(decode(hit.uv)), 2));
    mesh.addGroup(0, indices.length, 0);
    mesh.computeVertexNormals();
    return Object.assign(mesh, { parameters: {
      polygonGeoJson: coords, bottomHeight: bottom, topHeight: top, closedBottom: base,
      closedTop: cap, includeSides: sides, curvatureResolution: resolution,
    } });
  };
}
