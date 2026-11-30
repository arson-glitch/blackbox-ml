/**
 * Pure point-array shapes for match cuts: every shape is resampled to the same number of
 * points (by arc length), so one shape can morph into the next with a plain lerp.
 * Coordinates are frame pixels. No rendering here (unit-tested in shapes.test.ts).
 */
export type Pt = readonly [number, number];
export type Shape = { pts: Pt[]; closed: boolean };

const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Resample a polyline (closed = back to the start) to n points evenly spaced by arc length. */
export const resample = (shape: Shape, n: number): Shape => {
  const src = shape.closed ? [...shape.pts, shape.pts[0]!] : shape.pts;
  if (src.length < 2 || n < 2) throw new Error("resample: need at least 2 points");
  const seg = src.slice(1).map((p, i) => dist(src[i]!, p));
  const total = seg.reduce((a, b) => a + b, 0);
  const count = shape.closed ? n : n - 1; // closed: n points spread over the loop, last ≠ first
  const out: Pt[] = [];
  let k = 0;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const target = (total * i) / count;
    while (k < seg.length - 1 && acc + seg[k]! < target) acc += seg[k++]!;
    const t = seg[k]! ? Math.min(1, Math.max(0, (target - acc) / seg[k]!)) : 0;
    const a = src[k]!;
    const b = src[k + 1]!;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return { pts: out, closed: shape.closed };
};

/** Point-wise blend of two shapes with equal point counts; the result is closed only at t = 0 or 1 if they differ. */
export const lerpShape = (a: Shape, b: Shape, t: number): Shape => {
  if (a.pts.length !== b.pts.length) throw new Error(`lerpShape: ${a.pts.length} vs ${b.pts.length} points`);
  return {
    pts: a.pts.map((p, i) => [p[0] + (b.pts[i]![0] - p[0]) * t, p[1] + (b.pts[i]![1] - p[1]) * t] as Pt),
    closed: t < 0.5 ? a.closed : b.closed,
  };
};

export const toPath = (s: Shape) =>
  s.pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("") + (s.closed ? "Z" : "");

/** Path length (for stroke-dash drawing). */
export const pathLength = (s: Shape) => {
  const pts = s.closed ? [...s.pts, s.pts[0]!] : s.pts;
  return pts.slice(1).reduce((n, p, i) => n + dist(pts[i]!, p), 0);
};

/** A rounded rectangle (centre cx, cy), e.g. a crystal can seen from the side. */
export const roundedRect = (cx: number, cy: number, w: number, h: number, r: number, perCorner = 8): Shape => {
  const pts: Pt[] = [];
  const corners: [number, number, number][] = [
    [cx + w / 2 - r, cy - h / 2 + r, -Math.PI / 2],
    [cx + w / 2 - r, cy + h / 2 - r, 0],
    [cx - w / 2 + r, cy + h / 2 - r, Math.PI / 2],
    [cx - w / 2 + r, cy - h / 2 + r, Math.PI],
  ];
  for (const [x, y, a0] of corners) for (let i = 0; i <= perCorner; i++) {
    const a = a0 + (Math.PI / 2) * (i / perCorner);
    pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
  }
  return { pts, closed: true };
};

/** An ellipse/circle loop starting at the top, clockwise. */
export const loop = (cx: number, cy: number, rx: number, ry: number, n = 64): Shape => ({
  pts: Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as Pt;
  }),
  closed: true,
});

/** A sine wave from x0 to x1 about y (open). */
export const sine = (x0: number, x1: number, y: number, amp: number, cycles: number, phase = 0, n = 96): Shape => ({
  pts: Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return [x0 + (x1 - x0) * t, y - amp * Math.sin(2 * Math.PI * cycles * t + phase)] as Pt;
  }),
  closed: false,
});

/** Outline of a two-tine tuning fork (stem down), centred on cx, tines from top to stemTop. */
export const fork = (cx: number, top: number, height: number, width: number): Shape => {
  const tine = width * 0.32;
  const gap = width - 2 * tine;
  const stemTop = top + height * 0.68;
  const stemW = width * 0.36;
  const bottom = top + height;
  const l = cx - width / 2;
  const r = cx + width / 2;
  return {
    pts: [
      [l, top],
      [l + tine, top],
      [l + tine, stemTop - gap * 0.6],
      [cx - gap / 2 + gap / 2 - 0.01, stemTop - gap * 0.6 + gap / 2], // the crotch between the tines
      [r - tine, stemTop - gap * 0.6],
      [r - tine, top],
      [r, top],
      [r, stemTop],
      [cx + stemW / 2, stemTop + height * 0.08],
      [cx + stemW / 2, bottom],
      [cx - stemW / 2, bottom],
      [cx - stemW / 2, stemTop + height * 0.08],
      [l, stemTop],
    ],
    closed: true,
  };
};
