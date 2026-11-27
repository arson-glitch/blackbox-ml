import { fbm } from "../fx/rng";

/** World extents of the shared terrain (x across, z from Chicago (+) to NJ (−)). */
export const TERRAIN = { width: 90, depth: 180, centerZ: -10, segX: 180, segZ: 360 } as const;
export const ROUTE_Z = { start: 58, end: -90 } as const;
/** World z of the ridge band (the Alleghenies on the Chicago → NJ route). */
export const RIDGE_Z = -15;

/** Height field in world coordinates: rolling plains with a ridge band mid-route. */
export const heightAt = (x: number, z: number) => {
  const ridge = Math.exp(-(((z - RIDGE_Z) / 22) ** 2)) * 5.5;
  const n = fbm(x * 0.06 + 10, (z + 10) * 0.06 + 3, 5, 7);
  return (n - 0.45) * 3 + ridge * fbm(x * 0.12, (z + 10) * 0.12, 4, 11);
};
