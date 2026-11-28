/**
 * Canvas rendering for the X-29 side view. No text is drawn on the canvas:
 * every number lives in the DOM where the fact audit can see it.
 */
import type { PitchSim } from "./sim";

export const COOL = "#3FE0FF";
export const HOT = "#FF2E4D";
const BASE = "#07080C";

/** X-29 side profile, nose at +x, length 2 units. Hand-traced, simplified. */
const FUSELAGE: [number, number][] = [
  [1.0, 0.0], [0.86, 0.035], [0.62, 0.065], [0.52, 0.085], [0.42, 0.15], [0.3, 0.15], [0.2, 0.1],
  [-0.5, 0.085], [-0.58, 0.09], [-0.84, 0.43], [-0.97, 0.43], [-0.95, 0.09], [-1.0, 0.04],
  [-1.0, -0.035], [-0.72, -0.07], [0.12, -0.085], [0.3, -0.13], [0.52, -0.12], [0.6, -0.05], [0.86, -0.02],
];
const CANARD: [number, number][] = [[0.5, -0.02], [0.3, 0.0], [0.24, -0.015], [0.44, -0.035]];
const WING: [number, number][] = [[0.16, -0.02], [-0.32, -0.01], [-0.4, -0.035], [0.08, -0.05]];
const STRAKE: [number, number][] = [[-0.62, -0.06], [-1.02, -0.05], [-1.02, -0.07], [-0.66, -0.08]];

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
export const mix = (a: string, b: string, t: number) => {
  const [x, y] = [hex(a), hex(b)];
  const c = x.map((v, i) => Math.round(v + ((y[i] as number) - v) * Math.min(1, Math.max(0, t))));
  return `rgb(${c.join(",")})`;
};

const poly = (ctx: CanvasRenderingContext2D, pts: [number, number][], s: number) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * s, -y * s) : ctx.moveTo(x * s, -y * s)));
  ctx.closePath();
};

export type DrawOpts = { reduced: boolean; tumble: number; flash: number };

export const drawScene = (ctx: CanvasRenderingContext2D, w: number, h: number, sim: PitchSim, o: DrawOpts) => {
  const danger = Math.abs(sim.theta) / sim.p.failDeg;
  const tone = sim.phase === "crashed" ? HOT : mix(COOL, HOT, danger * 1.15);
  const cx = w * 0.5;
  const cy = h * 0.5;

  ctx.fillStyle = BASE;
  ctx.fillRect(0, 0, w, h);

  // Horizon + pitch ladder (unlabelled; spacing is purely visual).
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = "rgba(156,235,255,0.10)";
  ctx.lineWidth = 1;
  const step = h * 0.12;
  for (let k = -4; k <= 4; k++) {
    const y = k * step;
    const half = k === 0 ? w : w * 0.08;
    ctx.globalAlpha = k === 0 ? 1 : 0.6;
    ctx.beginPath();
    ctx.moveTo(-half, y);
    ctx.lineTo(half, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Speed streaks (decorative; off under reduced motion).
  if (!o.reduced) {
    ctx.strokeStyle = "rgba(156,235,255,0.07)";
    const off = (sim.t * w * 0.9) % (w * 0.5);
    for (let i = 0; i < 9; i++) {
      const y = ((i * 0.137 + 0.06) % 1) * h;
      const x = w - ((off + i * w * 0.23) % (w * 1.3));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w * 0.12, y);
      ctx.stroke();
    }
  }

  // Jet.
  const s = Math.min(w * 0.3, h * 0.55);
  const visual = sim.theta + o.tumble;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-visual * Math.PI) / 180);
  ctx.lineJoin = "round";
  ctx.shadowColor = tone;
  ctx.shadowBlur = o.reduced ? 0 : 14;
  ctx.strokeStyle = tone;
  ctx.fillStyle = "rgba(7,8,12,0.85)";
  ctx.lineWidth = 2;
  poly(ctx, FUSELAGE, s);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.5;
  for (const part of [WING, STRAKE]) {
    poly(ctx, part, s);
    ctx.stroke();
  }
  // Canard deflects with the elevator command — the part the computer is actually moving.
  ctx.save();
  ctx.translate(0.37 * s, 0.02 * s);
  ctx.rotate((-sim.elevator * 18 * Math.PI) / 180);
  ctx.translate(-0.37 * s, -0.02 * s);
  poly(ctx, CANARD, s);
  ctx.fillStyle = tone;
  ctx.fill();
  ctx.restore();
  // Nose vector.
  ctx.shadowBlur = 0;
  ctx.setLineDash([4, 6]);
  ctx.strokeStyle = tone;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(1.05 * s, 0);
  ctx.lineTo(1.05 * s + w * 0.25, 0);
  ctx.stroke();
  ctx.restore();

  // Danger band: the zone where the jet departs.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = `rgba(255,46,77,${0.18 + danger * 0.5})`;
  ctx.setLineDash([2, 5]);
  for (const sign of [-1, 1]) {
    const a = (sign * sim.p.failDeg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * w, -Math.sin(a) * w);
    ctx.stroke();
  }
  ctx.restore();

  // Control tape (fbw): one step per flight-computer correction.
  if (sim.mode === "fbw" && sim.tape.length > 1) {
    const tapeH = h * 0.14;
    const y0 = h - tapeH * 0.6 - 8;
    const dx = (w - 24) / 160;
    ctx.strokeStyle = COOL;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    sim.tape.forEach((v, i) => {
      const x = 12 + i * dx;
      const y = y0 - v * tapeH * 0.5;
      // Zero-order hold: each command is held flat until the next correction.
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y);
    });
    ctx.stroke();
    ctx.strokeStyle = "rgba(156,235,255,0.15)";
    ctx.beginPath();
    ctx.moveTo(12, y0);
    ctx.lineTo(w - 12, y0);
    ctx.stroke();
  }

  if (o.flash > 0) {
    ctx.fillStyle = `rgba(255,46,77,${o.flash * 0.35})`;
    ctx.fillRect(0, 0, w, h);
  }
};
