/**
 * Canvas for the halving machine: the tuning-fork crystal (left) and the watch's second hand
 * (right). No text is drawn on the canvas: every number lives in the DOM (<Fact>/<Measured>).
 * The fork's motion is ILLUSTRATIVE: slowed down and exaggerated (32,768 Hz can't be seen).
 */
export const COOL = "#3FE0FF";
const BASE = "#07080C";
const SIGNAL = "#ECEFF4";
const HAZE = "#8D95A3";

export type Frame = {
  /** Seconds since start (for the slowed-down vibration). */
  t: number;
  running: boolean;
  /** Second-hand position in steps (0..59), already stepped. */
  step: number;
  /** True while the last stage outputs exactly one pulse a second. */
  ticking: boolean;
  /** 0..1 flash after a step. */
  flash: number;
  reduced: boolean;
};

export const drawMachine = (ctx: CanvasRenderingContext2D, w: number, h: number, f: Frame) => {
  ctx.fillStyle = BASE;
  ctx.fillRect(0, 0, w, h);

  // ── the fork (left half) ──
  const fx = w * 0.27;
  const top = h * 0.12;
  const len = h * 0.62;
  const tineW = Math.max(6, w * 0.022);
  const gap = Math.max(8, w * 0.03);
  // Illustrative: a slow, exaggerated swing (the real one is 32,768 times a second and tiny).
  const swing = f.running && !f.reduced ? Math.sin(f.t * 2 * Math.PI * 6) * gap * 0.35 : 0;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = COOL;
  ctx.lineWidth = 2;
  ctx.shadowColor = COOL;
  ctx.shadowBlur = f.running ? 12 : 0;
  for (const side of [-1, 1]) {
    const x0 = fx + side * (gap / 2 + tineW / 2);
    const bend = side * swing;
    ctx.beginPath();
    ctx.moveTo(x0 - tineW / 2 + bend, top);
    ctx.quadraticCurveTo(x0 - tineW / 2 + bend * 0.4, top + len * 0.5, x0 - tineW / 2, top + len);
    ctx.lineTo(x0 + tineW / 2, top + len);
    ctx.quadraticCurveTo(x0 + tineW / 2 + bend * 0.4, top + len * 0.5, x0 + tineW / 2 + bend, top);
    ctx.closePath();
    ctx.fillStyle = "rgba(63,224,255,0.12)";
    ctx.fill();
    ctx.stroke();
  }
  // stem + the can it sits in
  const stemW = gap + tineW * 2;
  ctx.beginPath();
  ctx.rect(fx - stemW / 2, top + len, stemW, h * 0.08);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = HAZE;
  ctx.beginPath();
  ctx.rect(fx - stemW, top + len + h * 0.08, stemW * 2, h * 0.1);
  ctx.stroke();
  // motion ticks beside the tines while running
  if (f.running && !f.reduced) {
    ctx.strokeStyle = "rgba(63,224,255,0.5)";
    for (const side of [-1, 1]) {
      const x = fx + side * (gap / 2 + tineW + 10);
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo(x + side * k * 6, top + 6 + k * 10);
        ctx.lineTo(x + side * k * 6, top + 22 + k * 10);
        ctx.stroke();
      }
    }
  }

  // ── the dial (right half) ──
  const cx = w * 0.7;
  // Lower and a little smaller than centred, so the "Second hand" tag above it never touches the rim.
  const cy = h * 0.56;
  const r = Math.min(h * 0.34, w * 0.22);
  ctx.strokeStyle = "rgba(236,239,244,0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const l = i % 5 ? r * 0.06 : r * 0.14;
    ctx.strokeStyle = i % 5 ? "rgba(236,239,244,0.25)" : "rgba(236,239,244,0.6)";
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * (r - 4), cy - Math.cos(a) * (r - 4));
    ctx.lineTo(cx + Math.sin(a) * (r - 4 - l), cy - Math.cos(a) * (r - 4 - l));
    ctx.stroke();
  }
  const a = (f.step / 60) * Math.PI * 2;
  ctx.strokeStyle = f.ticking ? COOL : SIGNAL;
  ctx.lineWidth = 3;
  ctx.shadowColor = COOL;
  ctx.shadowBlur = f.ticking ? 8 + 14 * f.flash : 0;
  ctx.beginPath();
  ctx.moveTo(cx - Math.sin(a) * r * 0.18, cy + Math.cos(a) * r * 0.18);
  ctx.lineTo(cx + Math.sin(a) * r * 0.86, cy - Math.cos(a) * r * 0.86);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = f.ticking ? COOL : SIGNAL;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // the wire from the crystal to the watch: dashes run while running
  ctx.strokeStyle = "rgba(63,224,255,0.55)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  ctx.lineDashOffset = f.reduced ? 0 : -f.t * 60;
  ctx.beginPath();
  ctx.moveTo(fx + stemW, top + len + h * 0.13);
  ctx.lineTo(cx - r - 10, top + len + h * 0.13);
  ctx.lineTo(cx - r - 10, cy);
  ctx.stroke();
  ctx.setLineDash([]);
};
