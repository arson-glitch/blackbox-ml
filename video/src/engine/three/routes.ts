import * as THREE from "three";
import { heightAt, ROUTE_Z } from "./heightfield";

/**
 * A route over the terrain. `xAt(t)` gives the lateral offset for t in 0..1
 * (0 = Chicago, 1 = NJ). Heights use an upper envelope then a moving average
 * so the path clears ridges without kinks.
 */
export const terrainRoute = (xAt: (t: number) => number, lift = 0.45, zStart: number = ROUTE_Z.start, zEnd: number = ROUTE_Z.end) => {
  const n = 240;
  const samples = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const z = zStart + (zEnd - zStart) * t;
    const x = xAt(t);
    return { x, z, h: heightAt(x, z) };
  });
  const env = samples.map((_, i) => Math.max(...samples.slice(Math.max(0, i - 6), i + 7).map((s) => s.h)));
  const k = 14;
  const smooth = env.map((_, i) => {
    const w = env.slice(Math.max(0, i - k), i + k + 1);
    return w.reduce((a, b) => a + b, 0) / w.length;
  });
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i += 6) pts.push(new THREE.Vector3(samples[i].x, smooth[i] + lift, samples[i].z));
  return new THREE.CatmullRomCurve3(pts, false, "centripetal");
};

export const straightRoute = () => terrainRoute(() => 0);

/** Meandering "rail line" route: several bends, clearly longer than straight. */
export const windingRoute = () =>
  terrainRoute((t) => Math.sin(t * Math.PI * 3.2) * 7 + Math.sin(t * Math.PI * 7.5 + 1) * 2.5 + Math.sin(t * Math.PI) * 6);
