import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WHEELS } from "./tank";

/**
 * 3D M4 Sherman built on the same side profile as the 2D dummy in tank.ts (so b08's
 * deflate is the same tank). Units: 1 = 100 profile px (≈ 1 m); ground at y = 0, gun along +x.
 *   rubber: puffy bevels (read as glued seams), fat barrel with a slight sag
 *   steel:  crisp edges, lower stance, longer straight barrel with a muzzle collar
 * The mesh is a dark occluder; `edges` are the glowing wireframe lines.
 */
export type TankKind = "rubber" | "steel";
type P = [number, number][];

const S = 1 / 100;
/** Profile x of the visual centre (hull + barrel), mapped to x = 0. */
const CX = 320;
const X = (x: number) => (x - CX) * S;

/** Track loop, wide: outer face at |z| = TRACK_OUT. */
const TRACK_OUT = 1.3;
const TRACK_W = 0.46;
const TRACK_Z = TRACK_OUT - TRACK_W / 2;
const HULL_W = 2.5;
const LOWER_W = 1.66;

const UPPER: P = [
  [20, 92],
  [12, 160],
  [28, 176],
  [395, 176],
  [530, 96],
  [530, 92],
];
const LOWER: P = [
  [60, 28],
  [470, 28],
  [520, 40],
  [548, 68],
  [548, 96],
  [60, 96],
];
const MANTLET: P = [
  [350, 188],
  [380, 192],
  [384, 209],
  [380, 226],
  [350, 230],
];
const IDLER = { x: 45, y: 50, r: 44 };
const SPROCKET = { x: 500, y: 52, r: 46 };
const BOGIES = [0, 2, 4].map((i) => (WHEELS[i] + WHEELS[i + 1]) / 2);

const toShape = (pts: P) => {
  const s = new THREE.Shape();
  pts.forEach(([x, h], i) => (i ? s.lineTo(X(x), h * S) : s.moveTo(X(x), h * S)));
  s.closePath();
  return s;
};

/** Track loop as a band (outer run with the inside cut out), so the bogies show through. */
const trackShape = () => {
  const o = new THREE.Shape();
  o.moveTo(X(85), 0);
  o.lineTo(X(455), 0);
  o.lineTo(X(500), 6 * S);
  o.absarc(X(SPROCKET.x), SPROCKET.y * S, SPROCKET.r * S, -Math.PI / 2, Math.PI / 2, false);
  o.lineTo(X(IDLER.x), 94 * S);
  o.absarc(X(IDLER.x), IDLER.y * S, IDLER.r * S, Math.PI / 2, (3 * Math.PI) / 2, false);
  o.closePath();
  const h = new THREE.Path();
  h.moveTo(X(90), 10 * S);
  h.lineTo(X(452), 10 * S);
  h.lineTo(X(498), 16 * S);
  h.absarc(X(SPROCKET.x), SPROCKET.y * S, 36 * S, -Math.PI / 2, Math.PI / 2, false);
  h.lineTo(X(IDLER.x), 84 * S);
  h.absarc(X(IDLER.x), IDLER.y * S, 34 * S, Math.PI / 2, (3 * Math.PI) / 2, false);
  h.closePath();
  o.holes.push(h);
  return o;
};

const bevelFor = (kind: TankKind, size: number) =>
  kind === "rubber" ? { bevelThickness: 0.16 * size, bevelSize: 0.11 * size, bevelSegments: 3 } : { bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 1 };

const extrude = (shape: THREE.Shape, depth: number, kind: TankKind, z = 0, size = 1) => {
  const b = bevelFor(kind, size);
  const d = Math.max(0.02, depth - 2 * b.bevelThickness);
  const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, curveSegments: 10, ...b });
  g.translate(0, 0, z - d / 2);
  return g;
};

const clean = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (!["position", "normal", "uv"].includes(k)) n.deleteAttribute(k);
  n.clearGroups();
  return n;
};

/** Line-segment helpers for round parts (EdgesGeometry can't draw a smooth silhouette). */
const lines = (segs: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
  return g;
};
/** Circle in the x/y plane at depth z. */
const circleXY = (cx: number, cy: number, z: number, r: number, n = 28) => {
  const s: number[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    s.push(cx + r * Math.cos(a0), cy + r * Math.sin(a0), z, cx + r * Math.cos(a1), cy + r * Math.sin(a1), z);
  }
  return s;
};

/** A road wheel: occluding disc + rim/hub rings on both faces. */
const wheel = (x: number, y: number, z: number, r: number, t: number, mesh: THREE.BufferGeometry[], edge: number[]) => {
  const w = new THREE.CylinderGeometry(r, r, t, 24);
  w.rotateX(Math.PI / 2);
  w.translate(x, y, z);
  mesh.push(w);
  for (const f of [-1, 1]) {
    edge.push(...circleXY(x, y, z + (f * t) / 2, r, 24));
    edge.push(...circleXY(x, y, z + (f * t) / 2, r * 0.45, 14));
  }
};

/** Rounded cast turret: vertical skirt + squashed dome, with latitude rings and meridians. */
const TURRET = { x: 262, base: 176, skirt: 18, dome: 66, rx: 0.96, rz: 0.9 };
const turret = (kind: TankKind, mesh: THREE.BufferGeometry[], edge: number[]) => {
  const cx = X(TURRET.x);
  const y0 = TURRET.base * S;
  const y1 = y0 + TURRET.skirt * S;
  const dh = TURRET.dome * S;
  const skirt = new THREE.CylinderGeometry(1, 1, y1 - y0 + 0.01, 32, 1, false);
  skirt.scale(TURRET.rx, 1, TURRET.rz);
  skirt.translate(cx, (y0 + y1) / 2, 0);
  const dome = new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(TURRET.rx, dh, TURRET.rz);
  dome.translate(cx, y1, 0);
  mesh.push(skirt, dome);
  const at = (u: number, lat: number) => {
    const c = Math.cos(lat);
    return [cx + TURRET.rx * c * Math.cos(u), y1 + dh * Math.sin(lat), TURRET.rz * c * Math.sin(u)];
  };
  const n = 40;
  const lats = kind === "rubber" ? [0.35, 0.75, 1.1] : [0.5, 1.05];
  // Base ring, skirt top, then latitude rings up the dome.
  for (const y of [y0, y1]) for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    edge.push(cx + TURRET.rx * Math.cos(a0), y, TURRET.rz * Math.sin(a0), cx + TURRET.rx * Math.cos(a1), y, TURRET.rz * Math.sin(a1));
  }
  for (const lat of lats) for (let i = 0; i < n; i++) edge.push(...at((i / n) * Math.PI * 2, lat), ...at(((i + 1) / n) * Math.PI * 2, lat));
  for (let m = 0; m < 8; m++) {
    const u = (m / 8) * Math.PI * 2 + Math.PI / 8;
    edge.push(cx + TURRET.rx * Math.cos(u), y0, TURRET.rz * Math.sin(u), ...at(u, 0));
    for (let k = 0; k < 8; k++) edge.push(...at(u, (k / 8) * 1.45), ...at(u, ((k + 1) / 8) * 1.45));
  }
  // Commander's cupola, rear left of the dome.
  const cu = { x: X(215), z: 0.34, y: 2.46, r: 0.2, h: 0.17 };
  const c = new THREE.CylinderGeometry(cu.r, cu.r * 1.05, cu.h, 20);
  c.translate(cu.x, cu.y + cu.h / 2, cu.z);
  mesh.push(c);
  for (const y of [cu.y, cu.y + cu.h]) for (let i = 0; i < 20; i++) {
    const a0 = (i / 20) * Math.PI * 2;
    const a1 = ((i + 1) / 20) * Math.PI * 2;
    edge.push(cu.x + cu.r * Math.cos(a0), y, cu.z + cu.r * Math.sin(a0), cu.x + cu.r * Math.cos(a1), y, cu.z + cu.r * Math.sin(a1));
  }
};

/** Barrel: rubber is fat and sags a little; steel is longer, straight, with a muzzle collar. */
const GUN_Y = 208;
const barrel = (kind: TankKind, mesh: THREE.BufferGeometry[], edge: number[]) => {
  const x0 = X(378);
  const x1 = X(kind === "rubber" ? 650 : 725);
  const r = kind === "rubber" ? 0.085 : 0.06;
  const sag = kind === "rubber" ? 0.15 : 0;
  const y = GUN_Y * S;
  const pts = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return new THREE.Vector3(x0 + (x1 - x0) * t, y - sag * t * t, 0);
  });
  const curve = new THREE.CatmullRomCurve3(pts);
  mesh.push(new THREE.TubeGeometry(curve, 24, r, 12, false));
  // Four longitudinal lines + rings at the root, middle and muzzle.
  for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2])
    for (let i = 0; i < pts.length - 1; i++)
      edge.push(pts[i].x, pts[i].y + r * Math.cos(a), r * Math.sin(a), pts[i + 1].x, pts[i + 1].y + r * Math.cos(a), r * Math.sin(a));
  const ring = (p: THREE.Vector3, rr: number) => {
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * Math.PI * 2;
      const a1 = ((i + 1) / 16) * Math.PI * 2;
      edge.push(p.x, p.y + rr * Math.cos(a0), rr * Math.sin(a0), p.x, p.y + rr * Math.cos(a1), rr * Math.sin(a1));
    }
  };
  ring(pts[0], r);
  ring(pts[12], r);
  if (kind === "rubber") ring(pts[6], r * 1.05);
  else {
    const collar = new THREE.CylinderGeometry(r * 1.45, r * 1.45, 0.28, 14);
    collar.rotateZ(Math.PI / 2);
    collar.translate(x1 - 0.14, y, 0);
    mesh.push(collar);
    for (const dx of [-0.28, 0]) ring(new THREE.Vector3(x1 + dx, y, 0), r * 1.45);
  }
};

export const tankGeometry = (kind: TankKind) => {
  const flat: THREE.BufferGeometry[] = []; // faceted parts: edges come from EdgesGeometry
  const round: THREE.BufferGeometry[] = []; // round parts: edges drawn by hand
  const edge: number[] = [];

  for (const side of [-1, 1]) flat.push(extrude(trackShape(), TRACK_W, kind, side * TRACK_Z, 0.6));
  flat.push(extrude(toShape(UPPER), HULL_W, kind), extrude(toShape(LOWER), LOWER_W, kind), extrude(toShape(MANTLET), 0.84, kind, 0, 0.5));
  // Bogie brackets (the VVSS signature) between each wheel pair.
  for (const bx of BOGIES)
    for (const side of [-1, 1]) {
      const b = new THREE.BoxGeometry(0.62, 0.24, 0.12);
      b.translate(X(bx), 0.5, side * (TRACK_OUT - 0.02));
      flat.push(b);
    }
  for (const side of [-1, 1]) {
    const z = side * TRACK_Z;
    for (const wx of WHEELS) wheel(X(wx), 0.3, z, 0.24, 0.3, round, edge);
    for (const bx of BOGIES) wheel(X(bx), 0.8, z, 0.09, 0.2, round, edge);
    wheel(X(SPROCKET.x), SPROCKET.y * S, z, 0.36, 0.32, round, edge);
    wheel(X(IDLER.x), IDLER.y * S, z, 0.33, 0.32, round, edge);
  }
  turret(kind, round, edge);
  barrel(kind, round, edge);

  const mesh = mergeGeometries([...flat, ...round].map(clean))!;
  const flatEdges = new THREE.EdgesGeometry(mergeGeometries(flat.map(clean))!, kind === "rubber" ? 16 : 26);
  const edges = mergeGeometries([flatEdges, lines(edge)])!;
  // Heavier stance for the real thing: everything above the tracks sits a little lower.
  if (kind === "steel")
    for (const g of [mesh, edges]) {
      const a = g.attributes.position.array as Float32Array;
      for (let i = 1; i < a.length; i += 3) if (a[i] > 0.98) a[i] -= 0.06;
    }
  return { mesh, edges };
};

/**
 * Inflation: 0 = crumpled flat sheet on the ground (a little wider than the tank),
 * 1 = full; values > 1 overshoot (springy rubber). `seed` animates the wrinkles.
 */
export const deform = (src: Float32Array, out: Float32Array, fill: number, seed: number, wobble = 0) => {
  const f = Math.max(0, fill);
  const slack = Math.pow(Math.max(0, 1 - Math.min(1, f)), 1.4);
  const lift = Math.min(1, f * 3 + 0.15);
  for (let i = 0; i < src.length; i += 3) {
    const x = src[i];
    const y = src[i + 1];
    const z = src[i + 2];
    // Crumples: big folds + fine creases, strongest when flat, gone when full.
    const folds = Math.sin(x * 2.2 + z * 1.7 + seed * 0.15) + 0.7 * Math.sin(x * 5.9 - z * 4.3 - seed * 0.11) + 0.4 * Math.sin(z * 9.1 + x * 1.3);
    const wr = slack * (0.12 + 0.1 * lift) * folds;
    // Wobble: squash/stretch, plus the barrel tip bouncing more than the body.
    const tip = x > 0.6 && y > 1.9 ? (x - 0.6) * 0.5 : 0;
    out[i] = x * (1 + 0.14 * slack) * (1 + wobble);
    out[i + 1] = Math.max(0.01, y * f * (1 - wobble * 1.5) - tip * wobble * 4 + (y > 0.02 ? Math.abs(wr) + 0.04 * slack : 0));
    out[i + 2] = z * (1 + 0.4 * slack) * (1 + wobble);
  }
};

/** Geometry that can be re-deformed every frame (fresh attribute per render: Remotion renders frames out of order). */
export const useTank = (kind: TankKind) => useMemo(() => tankGeometry(kind), [kind]);

export const deformed = (g: THREE.BufferGeometry, fill: number, seed: number, wobble = 0) => {
  const src = g.attributes.position.array as Float32Array;
  const out = new Float32Array(src.length);
  deform(src, out, fill, seed, wobble);
  const d = new THREE.BufferGeometry();
  d.setAttribute("position", new THREE.BufferAttribute(out, 3));
  return d;
};
