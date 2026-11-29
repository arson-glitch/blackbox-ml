/**
 * Canvas rendering for the binocular field. No text is drawn on the canvas: every number
 * lives in the DOM where the fact audit can see it. Tanks use the same Sherman side
 * outline and deflate curve as the episode's ending (scenes/tank.ts).
 */
import { GROUND, TANK_W, WHEELS, tankPath } from "../scenes/tank";
import { farLook, reveal, type Tank } from "./field";

export const COOL = "#3FE0FF";
export const HOT = "#FF2E4D";
const BASE = "#07080C";

export type FieldState = {
  field: readonly Tank[];
  marks: ReadonlySet<number>;
  /** Show the tanks at all (round three can leave the field empty). */
  tanks: boolean;
  /** 0 = far view; 0..1 = the zoom-in reveal in progress; 1 = revealed. */
  reveal: number;
  /** Night tint for the listening round. */
  dusk: boolean;
  /** Engine cue: progress 0..1 while playing, 1 = hold the rings, null = none. */
  rings: number | null;
  /** Radio cue: same convention as rings. */
  arcs: number | null;
  /** Binocular mask (the analyst's view). */
  binoculars: boolean;
  /** Seconds since mount, for wobble. */
  t: number;
  reduced: boolean;
};

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const band = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));

/** Screen placement of a tank (bottom centre and scale) for a w×h view. */
export const place = (tank: Pick<Tank, "rank" | "col">, w: number, h: number) => {
  const look = farLook(tank);
  const s = ((Math.min(w, h * 1.9) * 0.19) / TANK_W) * look.scale;
  return { x: look.x * w, y: look.y * h, s, haze: look.haze };
};

const corners = (ctx: CanvasRenderingContext2D, x: number, y: number, bw: number, bh: number, color: string) => {
  const l = Math.min(10, bw * 0.25);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [cx, cy, dx, dy] of [
    [x, y, 1, 1],
    [x + bw, y, -1, 1],
    [x, y + bh, 1, -1],
    [x + bw, y + bh, -1, -1],
  ] as const) {
    ctx.moveTo(cx, cy + dy * l);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * l, cy);
  }
  ctx.stroke();
};

const drawTank = (ctx: CanvasRenderingContext2D, tank: Tank, i: number, w: number, h: number, st: FieldState) => {
  const { x, y, s, haze } = place(tank, w, h);
  const r = reveal(tank);
  const p = st.reveal;
  const near = p > 0;
  // Rubber: seams appear, it wobbles, then sighs flat. Steel: stays hard.
  const wob = r.deflates && near && !st.reduced ? 0.05 * Math.sin(st.t * 14 + i) * band(p, 0.25, 0.45) * (1 - band(p, 0.55, 0.7)) : 0;
  const fill = r.deflates && near ? 1 - 0.97 * ease(band(p, 0.55, 1)) : 1;
  const path = new Path2D(tankPath(fill, i * 3 + (st.reduced ? 0 : st.t * 6)));

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s * (1 + wob));
  ctx.translate(-TANK_W / 2, -GROUND);
  const steel = !r.deflates && near;
  ctx.globalAlpha = near ? 1 : haze;
  ctx.fillStyle = steel ? "#1E2433" : "#0C0F16";
  ctx.fill(path);
  ctx.lineJoin = "round";
  ctx.lineWidth = 2.2 / s;
  ctx.strokeStyle = steel ? "#ECEFF4" : COOL;
  ctx.stroke(path);
  if (steel) {
    ctx.lineWidth = 1.6 / s;
    for (const wx of WHEELS) {
      ctx.beginPath();
      ctx.arc(wx, GROUND - 24, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (r.seams && near && fill > 0.2) {
    // Glued seams: a dashed inner line, like the video's rubber dummy.
    ctx.globalAlpha = 0.55 * band(p, 0.15, 0.35);
    ctx.setLineDash([10 / s, 12 / s]);
    ctx.strokeStyle = "#ECEFF4";
    ctx.lineWidth = 1.2 / s;
    ctx.translate(0, 8);
    ctx.stroke(path);
    ctx.setLineDash([]);
  }
  ctx.restore();

  if (st.marks.has(i)) {
    const bw = TANK_W * s * 1.06;
    const bh = (GROUND - 70) * s * 1.1;
    corners(ctx, x - bw / 2, y - bh - 4, bw, bh + 8, HOT);
  }
};

const drawRings = (ctx: CanvasRenderingContext2D, w: number, h: number, p: number, reduced: boolean) => {
  const sx = w * 0.9;
  const sy = h * 0.66;
  // The speaker truck: a low box with a horn on top.
  ctx.strokeStyle = COOL;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(sx - 18, sy - 12, 36, 12);
  ctx.beginPath();
  ctx.moveTo(sx - 4, sy - 12);
  ctx.lineTo(sx - 12, sy - 22);
  ctx.lineTo(sx + 4, sy - 22);
  ctx.stroke();
  const maxR = Math.hypot(w, h) * 0.75;
  for (let k = 0; k < 4; k++) {
    const f = reduced ? (k + 1) / 5 : (p * 2.2 + k / 4) % 1;
    ctx.globalAlpha = (1 - f) * 0.55;
    ctx.beginPath();
    ctx.arc(sx - 8, sy - 20, f * maxR, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
};

const drawArcs = (ctx: CanvasRenderingContext2D, w: number, h: number, p: number, reduced: boolean) => {
  const mx = w * 0.09;
  const my = h * 0.42;
  ctx.strokeStyle = COOL;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(mx, h * 0.7);
  ctx.lineTo(mx, my);
  ctx.stroke();
  for (let k = 0; k < 3; k++) {
    const on = reduced ? 1 : (Math.sin(p * 30 - k * 1.2) + 1) / 2;
    ctx.globalAlpha = 0.25 + 0.6 * on;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(mx, my, 10 + k * 10, side < 0 ? Math.PI * 0.8 : -Math.PI * 0.2, side < 0 ? Math.PI * 1.2 : Math.PI * 0.2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
};

export const drawField = (ctx: CanvasRenderingContext2D, w: number, h: number, st: FieldState) => {
  ctx.fillStyle = BASE;
  ctx.fillRect(0, 0, w, h);

  // Binoculars: draw the scene only inside the union of two overlapping lenses.
  const lens = Math.min(h * 0.62, w * 0.36);
  ctx.save();
  if (st.binoculars) {
    ctx.beginPath();
    ctx.arc(w / 2 - lens * 0.55, h / 2, lens, 0, Math.PI * 2);
    ctx.moveTo(w / 2 + lens * 0.55 + lens, h / 2);
    ctx.arc(w / 2 + lens * 0.55, h / 2, lens, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#0B0E14";
    ctx.fillRect(0, 0, w, h);
  }

  const z = 1 + 0.45 * ease(band(st.reveal, 0, 0.35));
  ctx.save();
  ctx.translate(w / 2, h * 0.6);
  ctx.scale(z, z);
  ctx.translate(-w / 2, -h * 0.6);

  // Ground: faint rank lines receding to a horizon.
  const horizon = h * 0.26;
  ctx.strokeStyle = st.dusk ? "rgba(156,235,255,0.06)" : "rgba(156,235,255,0.10)";
  ctx.lineWidth = 1;
  for (let k = 0; k < 9; k++) {
    const y = horizon + (h - horizon) * Math.pow(k / 8, 1.6);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let k = -6; k <= 6; k++) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + k * w * 0.04, horizon);
    ctx.lineTo(w / 2 + k * w * 0.22, h);
    ctx.stroke();
  }

  if (st.tanks) st.field.forEach((tank, i) => drawTank(ctx, tank, i, w, h, st));
  if (st.rings !== null) drawRings(ctx, w, h, st.rings, st.reduced);
  if (st.arcs !== null) drawArcs(ctx, w, h, st.arcs, st.reduced);
  ctx.restore();

  if (st.dusk) {
    ctx.fillStyle = "rgba(7,8,12,0.35)";
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();

  if (st.binoculars) {
    // Centre reticle.
    ctx.strokeStyle = "rgba(156,235,255,0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 14, h / 2);
    ctx.lineTo(w / 2 + 14, h / 2);
    ctx.moveTo(w / 2, h / 2 - 14);
    ctx.lineTo(w / 2, h / 2 + 14);
    ctx.stroke();
  }
};
