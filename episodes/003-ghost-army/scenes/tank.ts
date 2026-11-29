/**
 * Side-view silhouette of a rubber M4 Sherman dummy (ground at y = 262), the same
 * profile tank3d.ts extrudes: VVSS bogies, sloped glacis, rounded cast turret,
 * barrel past the nose (with a little rubber sag). Inflation lifts every outline
 * point off a flat sheet; wrinkles fade as it fills.
 */
export const GROUND = 262;
export const TANK_W = 640;
export const TANK_H = 270;

/** Heights above the ground (h) → profile y. */
const H = (pts: [number, number][]) => pts.map(([x, h]) => [x, GROUND - h] as [number, number]);

// Clockwise outline: rear idler → track bottom → nose → glacis → mantlet → gun → turret dome → cupola → deck → back.
const OUTLINE: [number, number][] = H([
  [1, 50],
  [8, 26],
  [28, 9],
  [85, 0],
  [455, 0],
  [500, 6],
  [530, 17],
  [546, 52],
  [548, 68],
  [548, 96],
  [530, 96],
  [395, 176],
  [358, 176],
  [358, 188],
  [380, 188],
  [380, 200],
  [520, 196],
  [650, 186],
  [650, 202],
  [520, 212],
  [380, 216],
  [380, 230],
  [350, 230],
  [340, 236],
  [320, 248],
  [290, 257],
  [262, 260],
  [240, 258],
  [240, 271],
  [195, 271],
  [195, 245],
  [180, 232],
  [166, 194],
  [166, 176],
  [28, 176],
  [12, 160],
  [20, 92],
  [7, 72],
]);

/** Outline resampled to ~n evenly spaced points so wrinkles look organic. */
const densify = (pts: [number, number][], n: number) => {
  const closed = [...pts, pts[0]];
  const seg = closed.slice(1).map((p, i) => Math.hypot(p[0] - closed[i][0], p[1] - closed[i][1]));
  const total = seg.reduce((a, b) => a + b, 0);
  const out: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    let d = (k / n) * total;
    let i = 0;
    while (d > seg[i] && i < seg.length - 1) d -= seg[i++];
    const t = seg[i] ? d / seg[i] : 0;
    out.push([closed[i][0] + (closed[i + 1][0] - closed[i][0]) * t, closed[i][1] + (closed[i + 1][1] - closed[i][1]) * t]);
  }
  return out;
};

const DENSE = densify(OUTLINE, 220);

/** VVSS bogie wheels: three bogies × two wheels. */
export const WHEELS = [115, 165, 245, 295, 375, 425];

/**
 * SVG path of the dummy at inflation `fill` (0 = flat sheet, 1 = full).
 * `seed` animates the wrinkles; pass the frame for a living surface.
 */
export const tankPath = (fill: number, seed: number) => {
  const f = Math.max(0, fill);
  const slack = Math.pow(Math.max(0, 1 - Math.min(1, f)), 1.4);
  const pts = DENSE.map(([x, y], i) => {
    const lift = (GROUND - y) * f;
    const wrinkle = slack * (10 * Math.sin(i * 0.83 + seed * 0.21) + 6 * Math.sin(i * 2.1 - seed * 0.13)) * (y < GROUND - 1 ? 1 : 0);
    // A flat sheet is a little wider than the tank it becomes.
    const spread = (x - TANK_W / 2) * 0.12 * slack;
    return [x + spread, GROUND - Math.max(0, lift + wrinkle * Math.min(1, f * 3 + 0.15))] as const;
  });
  return `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L")} Z`;
};
