import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { FeatureCollection } from "geojson";
import type { MapLayer } from "@blackbox/schema";
import { cacheDir } from "../paths";
import { download } from "./http";

const BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson";

const FILES: Record<MapLayer, string> = {
  land: "ne_10m_land",
  lakes: "ne_10m_lakes",
  coast: "ne_10m_coastline",
  rivers: "ne_10m_rivers_lake_centerlines",
  states: "ne_10m_admin_1_states_provinces_lines",
  urban: "ne_10m_urban_areas",
  railroads: "ne_10m_railroads",
  roads: "ne_10m_roads",
};

const loaded = new Map<MapLayer, FeatureCollection>();

/** Natural Earth layer, downloaded once into cache/naturalearth (shared by all episodes). */
export const naturalEarth = async (layer: MapLayer): Promise<FeatureCollection> => {
  const hit = loaded.get(layer);
  if (hit) return hit;
  const file = join(cacheDir, "naturalearth", `${FILES[layer]}.geojson`);
  if (!existsSync(file)) {
    console.log(`  ↓ Natural Earth ${FILES[layer]} (one-time)`);
    await download(`${BASE}/${FILES[layer]}.geojson`, file);
  }
  const fc = JSON.parse(readFileSync(file, "utf8")) as FeatureCollection;
  loaded.set(layer, fc);
  return fc;
};

export const NATURAL_EARTH_CREDIT = "Map data: Natural Earth (public domain)";
