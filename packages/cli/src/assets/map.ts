import { geoInterpolate, geoMercator, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, LineString } from "geojson";
import type { MapMedia, ResolvedMap } from "@blackbox/schema";
import { NATURAL_EARTH_CREDIT, naturalEarth } from "./naturalearth";

const W = 1080;
const H = 1920;
/** Points are fitted into the focal zone, clear of the right-hand button rail. */
const FIT: [[number, number], [number, number]] = [
  [230, H * 0.33],
  [W - 330, H * 0.53],
];
/** Paths are kept a little beyond the frame so Ken Burns moves never reveal edges. */
const CLIP: [[number, number], [number, number]] = [
  [-360, -360],
  [W + 360, H + 360],
];

/** Dense great-circle polyline through the given lon/lat stops. */
const greatCircle = (stops: [number, number][]): LineString => {
  const coords: [number, number][] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const f = geoInterpolate(stops[i], stops[i + 1]);
    for (let k = 0; k <= 64; k++) coords.push(f(k / 64) as [number, number]);
  }
  return { type: "LineString", coordinates: coords };
};

/** Projects a map spec to frame-pixel SVG paths (Mercator, fitted to the focal zone). */
export const buildMap = async (spec: MapMedia): Promise<ResolvedMap> => {
  const fitTarget: Feature = spec.bbox
    ? {
        type: "Feature",
        properties: {},
        geometry: {
          type: "Polygon",
          // Clockwise (W,S → W,N → E,N → E,S): d3-geo reads a counter-clockwise ring as "the globe minus this box".
          coordinates: [[[spec.bbox[0], spec.bbox[1]], [spec.bbox[0], spec.bbox[3]], [spec.bbox[2], spec.bbox[3]], [spec.bbox[2], spec.bbox[1]], [spec.bbox[0], spec.bbox[1]]]],
        },
      }
    : { type: "Feature", properties: {}, geometry: { type: "MultiPoint", coordinates: spec.points.map((p) => [p.lon, p.lat]) } };

  const projection = geoMercator().fitExtent(FIT, fitTarget).clipExtent(CLIP);
  const path = geoPath(projection).digits(0);

  const layers: ResolvedMap["layers"] = {};
  for (const layer of spec.layers) {
    const fc: FeatureCollection = await naturalEarth(layer);
    layers[layer] = path(fc) ?? "";
  }

  const byId = new Map(spec.points.map((p) => [p.id, p]));
  const px = (lon: number, lat: number) => {
    const xy = projection([lon, lat])!;
    return [Math.round(xy[0] * 10) / 10, Math.round(xy[1] * 10) / 10] as [number, number];
  };
  const routes = spec.routes.map((r) => {
    const a = byId.get(r.from);
    const b = byId.get(r.to);
    if (!a || !b) throw new Error(`route ${r.id}: unknown point ${!a ? r.from : r.to}`);
    const stops: [number, number][] = [[a.lon, a.lat], ...r.via.map((v) => [v.lon, v.lat] as [number, number]), [b.lon, b.lat]];
    const line = greatCircle(stops);
    const pts = line.coordinates.map(([lon, lat]) => px(lon, lat));
    return { id: r.id, d: path(line) ?? "", from: px(a.lon, a.lat), to: px(b.lon, b.lat), pts };
  });
  const points = spec.points.map((p) => ({ id: p.id, name: p.name, ...Object.fromEntries([["x", px(p.lon, p.lat)[0]], ["y", px(p.lon, p.lat)[1]]]) })) as ResolvedMap["points"];
  const center: [number, number] = [points.reduce((s, p) => s + p.x, 0) / points.length, points.reduce((s, p) => s + p.y, 0) / points.length];

  return { type: "map", width: W, height: H, layers, points, routes, center, credit: NATURAL_EARTH_CREDIT };
};
