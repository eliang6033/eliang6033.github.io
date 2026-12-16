import extents from "../../../scripts/terrain-extents.json";
import { loadCountryFeatures, type CountryFeature } from "../../data/countryGeometry";
import { getTravelMapTier, travelLocationByIsoCode } from "../../data/travel";
import { loadTravelPoints } from "../travelDots";
import type { ChinaOutlineDocument } from "../../types/chinaRegion";
import { loadChinaMapData } from "./china/loadChinaMap";
import type { DotLayer } from "./dotAtlas";

export const islandCenter = { lat: 19.13, lng: 109.78 };
const rad = Math.PI / 180;

// Stamp the same geographic source as the interactive map at finer scales.
// The existing regional outline keeps Hainan's bays, even when its global
// country polygon has only nine vertices. Never request a raster basemap.
function geography(countries: CountryFeature[], outline?: ChinaOutlineDocument) {
  const paths = [new Path2D(), new Path2D(), new Path2D()];
  for (const { properties, geometry } of countries) {
    if (properties.name === "Antarctica") continue; // Beyond the northern camera's horizon.
    if (properties.isoA3 === "CHN" && outline?.terrainFrame) {
      const [x, y, width, height] = outline.terrainFrame;
      const [west, south, east, north] = extents.china;
      const dx = (east - west) / width, dy = (south - north) / height;
      const transform = new DOMMatrix([dx, 0, 0, dy, west - x * dx, north - y * dy]);
      for (const path of outline.paths) paths[1].addPath(new Path2D(path), transform);
      continue;
    }
    const place = travelLocationByIsoCode.get(properties.isoA3 ?? "");
    const path = paths[place ? getTravelMapTier(place) === "chapter" ? 1 : 2 : 0];
    const polygons = geometry.type === "MultiPolygon" ? geometry.coordinates
      : geometry.type === "Polygon" ? [geometry.coordinates] : [];
    for (const polygon of polygons) {
      for (const ring of polygon) {
        // Unwrap the dateline before drawing. A 179° to −179° segment
        // otherwise paints a spurious stripe across the entire Pacific.
        let previous = islandCenter.lng;
        for (let i = 0; i < ring.length; ++i) {
          const [lon, lat] = ring[i];
          previous = lon + 360 * Math.round((previous - lon) / 360);
          if (i === 0) path.moveTo(previous, lat);
          else path.lineTo(previous, lat);
        }
        path.closePath();
      }
    }
  }
  return paths;
}

function refine(paths: Path2D[], level: number): DotLayer {
  const side = 400;
  const raster = document.createElement("canvas");
  raster.width = raster.height = side;
  const ctx = raster.getContext("2d", { willReadFrequently: true })!;
  // The base globe uses 190 staggered rows from pole to pole.
  const dy = 180 / (190 * 2 ** level);
  const dx = dy / Math.cos(islandCenter.lat * rad);
  const west = islandCenter.lng - side / 2 * dx;
  const north = islandCenter.lat + side / 2 * dy;
  ctx.setTransform(1 / dx, 0, 0, -1 / dy, -west / dx, north / dy);
  paths.forEach((path, tier) => {
    ctx.fillStyle = ["#000", "#f00", "#00f"][tier];
    ctx.fill(path, "evenodd");
  });
  const data = ctx.getImageData(0, 0, side, side).data;
  const coords = new Float32Array(side * side * 3);
  const inks = new Uint8Array(side * side);
  let count = 0;
  for (let i = 0; i < side; ++i) {
    const lat = (north - (i + .5) * dy) * rad;
    if (Math.abs(lat) >= Math.PI / 2) continue;
    const horizontal = Math.cos(lat), y = Math.sin(lat);
    // Equal surface spacing prevents dots merging into bands near the poles.
    const stride = dy / (horizontal * dx);
    for (let j = (i % 2 ? .75 : .25) * stride; j < side; j += stride) {
      const k = (i * side + Math.floor(j)) * 4;
      if (data[k + 3] < 128) continue;
      const lon = (west + j * dx) * rad;
      coords[3 * count] = horizontal * Math.sin(lon);
      coords[3 * count + 1] = y;
      coords[3 * count + 2] = horizontal * Math.cos(lon);
      inks[count++] = data[k] > 127 ? 1 : data[k + 2] > 127 ? 2 : 0;
    }
  }
  return { coords: coords.slice(0, 3 * count), inks: inks.slice(0, count) };
}

let pending: Promise<DotLayer[]> | undefined;

export function loadDotLayers() {
  pending ??= Promise.all([loadTravelPoints(), loadCountryFeatures(), loadChinaMapData().catch(() => null)])
    .then(([world, countries, china]) => {
      const paths = geography(countries, china?.outline);
      return [world, ...[1, 2, 3, 4, 5].map(level => refine(paths, level))];
    }).catch(error => {
      pending = undefined;
      throw error;
    });
  return pending;
}
