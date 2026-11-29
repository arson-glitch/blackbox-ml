/**
 * Canvas drawing for "Can you calm a skyscraper?". The canvas paints NO text:
 * every label and number lives in the DOM, where the fact audit can see it.
 *
 * Left: the bare tower. Right: the same tower with its damper (and a magnified
 * view of the ball). Bottom band: both towers' top displacement over time.
 */

const C = {
  bg: "#07080c",
  panel: "#12151c",
  rule: "rgba(236,239,244,0.10)",
  ruleStrong: "rgba(236,239,244,0.22)",
  signal: "#eceff4",
  haze: "#8d95a3",
  cool: "#3fe0ff",
  coolSoft: "#9cebff",
  hot: "#ff2e4d",
};

export type Frame = {
  /** Tower-top displacement, model units: bare and damped. */
  bareX: number;
  dampedX: number;
  /** Ball swing relative to the tower (model units) and the bumper limit. */
  ballY: number;
  yLimit: number;
  damperOn: boolean;
  /** 0..1, how recently the ball hit the bumper ring (1 = just now). */
  bump: number;
  reduced: boolean;
  /** Ring buffers for the trace (oldest first). */
  traceBare: Float32Array;
  traceDamped: Float32Array;
  traceLen: number;
  /** Ball's height on the tower as a fraction (92nd of 101 floors). */
  ballAt: number;
  /** Number of struts to draw under the ball (the 8 hydraulic dampers). */
  struts: number;
  /**
   * Vertical scale of the sway trace: the displacement drawn at the band's usable edge.
   * Shared by both lines so the comparison stays honest. Omit to fit the visible data.
   */
  traceScale?: number;
};

// ── Sway trace scale: linear, shared by both series, fitted to what's on screen ──

/** Smallest scale, so a tower at rest draws a flat line rather than magnified noise. */
export const TRACE_FLOOR = 0.05;
/** Room above the largest swing in view. */
export const TRACE_HEADROOM = 1.15;
/** Pixels kept clear at the band's top and bottom (plus half the thickest line). */
export const TRACE_PAD = 5;
/** How fast the scale relaxes back down when the swings shrink (per frame). */
const TRACE_RELAX = 0.04;

/** Largest |displacement| in the visible part of both series. */
export const tracePeak = (a: Float32Array, b: Float32Array, len: number) => {
  let m = 0;
  for (let i = 0; i < len; i++) m = Math.max(m, Math.abs(a[i]!), Math.abs(b[i]!));
  return m;
};

/**
 * Next trace scale. Grows at once when a swing would leave the band (so nothing ever
 * clips), relaxes slowly when the swings shrink (so it doesn't jitter), never below the floor.
 */
export const fitTraceScale = (peak: number, prev?: number) => {
  const target = Math.max(TRACE_FLOOR, peak * TRACE_HEADROOM);
  if (prev === undefined || !Number.isFinite(prev) || target >= prev) return target;
  return prev + (target - prev) * TRACE_RELAX;
};

/**
 * Strip at the bottom of the trace band reserved for the DOM "Sway trace" label
 * (.tmd__traceTag). The plot never enters it, so the lines can't run behind the label.
 */
export const TRACE_LABEL_H = 18;

/**
 * The trace band's place in a canvas of height H: the whole band (top, height), and inside
 * it the plot area the lines are fitted to (plotTop, plotHeight), above the label strip.
 */
export const traceBand = (H: number) => {
  const plotHeight = Math.max(44, Math.round(H * 0.2));
  const height = plotHeight + TRACE_LABEL_H;
  const top = H - height;
  return { top, height, plotTop: top, plotHeight, labelTop: top + plotHeight };
};

/** Canvas y of displacement v in the band (clamped to the band as a last guard). */
export const traceY = (v: number, scale: number, top: number, height: number) => {
  const half = height / 2 - TRACE_PAD;
  const y = top + height / 2 - (v / scale) * half;
  return Math.min(top + height - TRACE_PAD, Math.max(top + TRACE_PAD, y));
};

/** Visual gains: a soft clamp so a runaway bare tower stays on the canvas. */
const SWAY_REF = 0.3;
const swayPx = (x: number, max: number) => Math.tanh(x / SWAY_REF) * max;

/** Draw one tower as stacked, slightly flaring segments, bent by its top displacement. */
const tower = (ctx: CanvasRenderingContext2D, cx: number, base: number, h: number, w: number, topDx: number, stroke: string, fill: string) => {
  const segs = 8;
  const segH = (h * 0.86) / segs;
  const shape = (f: number) => topDx * (1 - Math.cos((Math.PI / 2) * f)); // first-mode-ish bending
  ctx.lineWidth = 1.5;
  // podium
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  const podH = h * 0.08;
  ctx.beginPath();
  ctx.rect(cx - w * 0.75, base - podH, w * 1.5, podH);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < segs; i++) {
    const f0 = (podH + i * segH) / h;
    const f1 = (podH + (i + 1) * segH) / h;
    const y0 = base - podH - i * segH;
    const y1 = y0 - segH;
    const d0 = shape(f0);
    const d1 = shape(f1);
    // each "peak" flares outward toward its top
    const wb = w * 0.42;
    const wt = w * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx + d0 - wb, y0);
    ctx.lineTo(cx + d0 + wb, y0);
    ctx.lineTo(cx + d1 + wt, y1);
    ctx.lineTo(cx + d1 - wt, y1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // spire
  const topY = base - podH - segs * segH;
  const dTop = shape(1);
  ctx.beginPath();
  ctx.moveTo(cx + dTop - w * 0.18, topY);
  ctx.lineTo(cx + dTop + w * 0.18, topY);
  ctx.lineTo(cx + dTop * 1.04, topY - h * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  return { shape, topY };
};

export const drawScene = (ctx: CanvasRenderingContext2D, W: number, H: number, f: Frame) => {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  const { top: sceneH, height: traceH, plotTop, plotHeight, labelTop } = traceBand(H);
  const base = sceneH - 10;
  const towerH = sceneH - 40;
  const colW = W / 2;
  const tw = Math.min(46, colW * 0.2);
  const maxSway = Math.min(colW * 0.3, 80);

  // ground + centre rule
  ctx.strokeStyle = C.ruleStrong;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, base + 0.5);
  ctx.lineTo(W, base + 0.5);
  ctx.stroke();
  ctx.strokeStyle = C.rule;
  ctx.beginPath();
  ctx.moveTo(colW + 0.5, 0);
  ctx.lineTo(colW + 0.5, sceneH);
  ctx.stroke();

  // plumb lines (where "upright" is)
  ctx.setLineDash([3, 5]);
  for (const cx of [colW * 0.42, colW + colW * 0.42]) {
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.lineTo(cx, base - towerH);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // left: bare tower (crimson when it sways hard)
  const bareDx = swayPx(f.bareX, maxSway);
  const bareHot = Math.abs(f.bareX) > SWAY_REF * 0.8;
  tower(ctx, colW * 0.42, base, towerH, tw, bareDx, bareHot ? C.hot : C.haze, "rgba(141,149,163,0.10)");

  // right: damped tower
  const dDx = swayPx(f.dampedX, maxSway);
  const t = tower(ctx, colW + colW * 0.42, base, towerH, tw, dDx, f.damperOn ? C.cool : C.haze, "rgba(63,224,255,0.08)");

  // the ball inside the right tower, at the 92nd of 101 floors (drawn big enough to see)
  const cxR = colW + colW * 0.42;
  const hb = f.ballAt;
  const ballY = base - towerH * hb;
  const ballX = cxR + t.shape(hb) + (f.damperOn ? Math.tanh(f.ballY / (f.yLimit || 1)) * tw * 0.35 : 0);
  ctx.fillStyle = f.damperOn ? C.signal : C.haze;
  ctx.beginPath();
  ctx.arc(ballX, ballY, Math.max(3, tw * 0.16), 0, Math.PI * 2);
  ctx.fill();

  // magnified damper (right edge of the right panel)
  const iw = Math.min(colW * 0.42, 120);
  const ih = Math.min(sceneH * 0.62, 150);
  const ix = W - iw - 8;
  const iy = 10;
  ctx.fillStyle = C.panel;
  ctx.strokeStyle = C.ruleStrong;
  ctx.lineWidth = 1;
  ctx.fillRect(ix, iy, iw, ih);
  ctx.strokeRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1);
  // leader from the ball to the inset
  ctx.strokeStyle = C.rule;
  ctx.beginPath();
  ctx.moveTo(ballX, ballY);
  ctx.lineTo(ix, iy + ih * 0.6);
  ctx.stroke();

  const pivotX = ix + iw / 2;
  const pivotY = iy + 12;
  const ringY = iy + ih * 0.72;
  const r = Math.min(iw * 0.2, ih * 0.15);
  const travel = iw * 0.3; // the bumper ring sits at ±travel
  const off = f.damperOn ? Math.max(-1, Math.min(1, f.ballY / (f.yLimit || 1))) * travel : 0;
  const bx = pivotX + off;
  const by = ringY - r * 0.2;
  // cables
  ctx.strokeStyle = C.haze;
  ctx.lineWidth = 1;
  for (const dx of [-r * 0.7, -r * 0.25, r * 0.25, r * 0.7]) {
    ctx.beginPath();
    ctx.moveTo(pivotX + dx, pivotY);
    ctx.lineTo(bx + dx, by - r * 0.6);
    ctx.stroke();
  }
  // bumper ring stops
  const bumpHot = f.bump > 0 && (f.reduced ? true : f.bump > 0.5 || Math.floor(f.bump * 12) % 2 === 0);
  ctx.strokeStyle = bumpHot ? C.hot : C.ruleStrong;
  ctx.lineWidth = bumpHot ? 3 : 2;
  for (const s of [-1, 1]) {
    const x = pivotX + s * (travel + r);
    ctx.beginPath();
    ctx.moveTo(x, by - r);
    ctx.lineTo(x, by + r);
    ctx.stroke();
  }
  // hydraulic dampers: struts from the ball down to the floor (front ones only)
  const floorY = iy + ih - 10;
  ctx.strokeStyle = f.damperOn ? C.cool : C.haze;
  ctx.lineWidth = 2;
  const n = Math.max(2, Math.min(8, f.struts));
  for (let i = 0; i < n / 2; i++) {
    const a = ((i + 0.5) / (n / 2) - 0.5) * 1.6;
    ctx.beginPath();
    ctx.moveTo(bx + Math.sin(a) * r * 0.8, by + r * 0.6);
    ctx.lineTo(pivotX + a * r * 1.6, floorY);
    ctx.stroke();
  }
  ctx.strokeStyle = C.ruleStrong;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ix + 6, floorY + 0.5);
  ctx.lineTo(ix + iw - 6, floorY + 0.5);
  ctx.stroke();
  // ball
  ctx.fillStyle = f.damperOn ? C.signal : C.haze;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.bg;
  ctx.lineWidth = 1;
  for (let k = 1; k < 5; k++) {
    const yy = by - r + (2 * r * k) / 5;
    const half = Math.sqrt(Math.max(0, r * r - (yy - by) ** 2));
    ctx.beginPath();
    ctx.moveTo(bx - half, yy);
    ctx.lineTo(bx + half, yy);
    ctx.stroke();
  }

  // trace band
  const ty = sceneH;
  ctx.fillStyle = C.panel;
  ctx.fillRect(0, ty, W, traceH);
  ctx.strokeStyle = C.rule;
  ctx.beginPath();
  // centre line of the plot, and the hairline above the label strip
  ctx.moveTo(0, plotTop + plotHeight / 2 + 0.5);
  ctx.lineTo(W, plotTop + plotHeight / 2 + 0.5);
  ctx.moveTo(0, labelTop + 0.5);
  ctx.lineTo(W, labelTop + 0.5);
  ctx.stroke();
  const scale = f.traceScale ?? fitTraceScale(tracePeak(f.traceBare, f.traceDamped, f.traceLen));
  const plot = (buf: Float32Array, color: string, width: number) => {
    if (f.traceLen < 2) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i < f.traceLen; i++) {
      const x = (i / (buf.length - 1)) * W;
      const y = traceY(buf[i]!, scale, plotTop, plotHeight);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  plot(f.traceBare, bareHot ? C.hot : C.haze, 1.5);
  plot(f.traceDamped, C.cool, 2);
};
