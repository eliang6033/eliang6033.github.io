import { readFile } from "node:fs/promises";

// Only three-globe's static country caps need this cache. In particular the
// spherical triangulation of the two large rings crossing ±180° can take
// several frames each. Use the installed renderer itself, not a second map.
export function globeCaps() {
  const id = "\0travel:country-caps";
  return {
    name: "travel-country-caps",
    apply: "build",
    enforce: "pre",
    resolveId(source, importer) {
      if (source === "three-conic-polygon-geometry" && importer?.includes("/three-globe/")) return id;
    },
    async load(moduleId) {
      if (moduleId !== id) return;
      const data = JSON.parse(await readFile(new URL("../public/data/countries.geojson", import.meta.url), "utf8"));
      // The module checks window.THREE once on import, even in Node.
      const needsWindow = !("window" in globalThis);
      if (needsWindow) globalThis.window = {};
      let Geometry;
      try {
        Geometry = (await import("three-conic-polygon-geometry")).default;
      } finally {
        if (needsWindow) delete globalThis.window;
      }
      const cache = {};
      const encode = ({ array }) =>
        Buffer.from(array.buffer, array.byteOffset, array.byteLength).toString("base64");
      for (const { geometry } of data.features) {
        const rings = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
        for (const coords of rings) {
          const outer = coords[0];
          if (outer.length < 300 || !outer.some(([lng], i) => i && Math.abs(lng - outer[i - 1][0]) > 180)) continue;
          const cap = new Geometry(coords, 0, 100, false, true, false, 5);
          // Leave any future high-resolution 32-bit meshes to the renderer.
          if (!(cap.index?.array instanceof Uint16Array)) continue;
          cache[JSON.stringify(coords)] = {
            position: encode(cap.attributes.position), uv: encode(cap.attributes.uv), index: encode(cap.index),
          };
        }
      }
      return `import { cachedCaps } from "/src/components/journey/countryCaps.ts";
              export default cachedCaps(${JSON.stringify(cache)});`;
    },
  };
}
