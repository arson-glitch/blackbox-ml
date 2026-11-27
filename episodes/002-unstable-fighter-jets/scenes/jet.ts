import { useMemo } from "react";
import * as THREE from "three";
import { useVideoConfig } from "remotion";

/** Shared helpers for Episode 002 scenes (lowercase file → not registered as a scene). */
export type JetVariant = "f16" | "x29";
export type V3 = [number, number, number];

/**
 * Procedural wireframe fighter as line segments. Nose points +x, wings span z,
 * up is +y — so pitch is a rotation about z.
 *   f16: blended delta-ish wing with strakes, single fin, all-moving tailplanes
 *   x29: forward-swept wing, canards, strake flaps
 */
export const jetGeometry = (v: JetVariant) => {
  const P: number[] = [];
  const seg = (a: V3, b: V3) => P.push(...a, ...b);
  const loop = (pts: V3[], mirrorZ = true) => {
    for (const s of mirrorZ ? [1, -1] : [1]) {
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        seg([a[0], a[1], a[2] * s], [b[0], b[1], b[2] * s]);
      }
    }
  };

  // Fuselage: cross-section rings along x, joined by longerons.
  const profile: [number, number][] =
    v === "f16"
      ? [[2.6, 0.16], [1.9, 0.3], [1.0, 0.42], [0, 0.46], [-1.2, 0.45], [-2.3, 0.4], [-3.2, 0.3]]
      : [[2.8, 0.14], [2.0, 0.28], [1.1, 0.4], [0, 0.44], [-1.2, 0.42], [-2.3, 0.34], [-3.0, 0.28]];
  const nose: V3 = v === "f16" ? [3.3, 0, 0] : [3.5, 0, 0];
  const n = 10;
  const ring = (x: number, r: number) => Array.from({ length: n }, (_, k) => [x, Math.sin((k / n) * Math.PI * 2) * r * 0.85, Math.cos((k / n) * Math.PI * 2) * r] as V3);
  const rings = profile.map(([x, r]) => ring(x, r));
  rings.forEach((rg) => loop(rg, false));
  for (let k = 0; k < n; k++) {
    seg(nose, rings[0][k]);
    for (let i = 0; i < rings.length - 1; i++) seg(rings[i][k], rings[i + 1][k]);
  }
  // Canopy bubble.
  const canopyX = v === "f16" ? [2.1, 0.9] : [2.2, 1.1];
  const canopy: V3[] = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return [canopyX[0] + (canopyX[1] - canopyX[0]) * t, 0.3 + Math.sin(t * Math.PI) * 0.32, 0];
  });
  for (let i = 0; i < canopy.length - 1; i++) seg(canopy[i], canopy[i + 1]);

  if (v === "f16") {
    loop([[2.3, 0, 0.3], [0.9, 0, 0.6], [-1.3, 0, 3.0], [-1.9, 0, 3.0], [-1.9, 0, 0.45]]); // strake + wing
    loop([[-2.5, 0, 0.38], [-3.1, 0, 1.75], [-3.55, 0, 1.75], [-3.45, 0, 0.38]]); // tailplanes
    loop([[-1.8, 0.4, 0], [-3.0, 2.0, 0], [-3.45, 2.0, 0], [-3.35, 0.32, 0]], false); // fin
  } else {
    loop([[-0.3, 0, 0.42], [0.8, 0, 3.2], [0.3, 0, 3.25], [-1.7, 0, 0.42]]); // forward-swept wing
    loop([[2.0, 0, 0.36], [1.35, 0, 1.35], [1.0, 0, 1.35], [1.2, 0, 0.36]]); // canards
    loop([[-2.4, 0, 0.36], [-3.0, 0, 0.85], [-3.15, 0, 0.36]]); // strake flaps
    loop([[-1.7, 0.4, 0], [-2.7, 1.8, 0], [-3.15, 1.8, 0], [-3.05, 0.3, 0]], false); // fin
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  return g;
};

/** Attachment points (local coords) for telemetry vectors. */
export const anchors = (v: JetVariant): V3[] =>
  v === "f16"
    ? [[-1.6, 0, 2.95], [-1.6, 0, -2.95], [-3.3, 0, 1.7], [-3.3, 0, -1.7], [-3.2, 2.0, 0]]
    : [[0.55, 0, 3.2], [0.55, 0, -3.2], [1.2, 0, 1.35], [1.2, 0, -1.35], [-2.9, 1.8, 0]];

export const useJet = (v: JetVariant) => useMemo(() => jetGeometry(v), [v]);

/** Screen-space projection for 2D overlays that must sit on 3D points. */
export const useProjector = (pos: V3, look: V3, fov: number) => {
  const { width, height } = useVideoConfig();
  return useMemo(() => {
    const cam = new THREE.PerspectiveCamera(fov, width / height, 0.1, 500);
    cam.position.set(...pos);
    cam.lookAt(...look);
    cam.updateMatrixWorld();
    return (p: THREE.Vector3) => {
      const v = p.clone().project(cam);
      return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
    };
  }, [width, height, fov, ...pos, ...look]); // eslint-disable-line react-hooks/exhaustive-deps
};

/** Deterministic smooth wobble in [-1, 1]. */
export const wobble = (f: number, a: number, b: number, c: number) => (Math.sin(f * a + c) + 0.6 * Math.sin(f * b + c * 2.3)) / 1.6;
