import { describe, expect, it } from "vitest";
import { fitTraceScale, TRACE_FLOOR, TRACE_HEADROOM, TRACE_LABEL_H, TRACE_PAD, traceBand, tracePeak, traceY } from "./draw";
import { AMP_MAX, defaultViewParams, metresPerUnit, SOUDELOR_STRENGTH, TmdSim, type Params } from "./tmd";
import { Trace, warmUp } from "./view";

const Y_LIMIT = 1.5 / metresPerUnit(1); // the 150 cm ring in model units (illustrative scale)

/**
 * Replay the live view frame by frame (60 fps) the way CalmTheTower does: trace sampling plus
 * the smoothed, shared scale. Returns the worst |v| / scale seen on screen (must stay ≤ 1/headroom).
 */
const worstFill = (p: Params, opts: { warm: boolean; seconds: number }) => {
  const sim = new TmdSim(p);
  const trace = new Trace();
  if (opts.warm) warmUp(sim, trace);
  let scale: number | undefined;
  let worst = 0;
  const check = () => {
    scale = fitTraceScale(tracePeak(trace.bare, trace.damped, trace.len), scale);
    for (let i = 0; i < trace.len; i++) worst = Math.max(worst, Math.abs(trace.bare[i]!) / scale, Math.abs(trace.damped[i]!) / scale);
  };
  check();
  for (let f = 0; f < opts.seconds * 60; f++) {
    trace.run(sim, 1 / 60);
    check();
  }
  return { worst, scale: scale! };
};

describe("sway trace fits its box", () => {
  const cases: [string, Params, boolean][] = [
    ["default built-up view", defaultViewParams(), true],
    ["max strength from the built-up view (bumper ring on)", { ...defaultViewParams(), amp: AMP_MAX, yLimit: Y_LIMIT }, true],
    ["max strength from rest", { ...defaultViewParams(), amp: AMP_MAX, yLimit: Y_LIMIT }, false],
    ["Soudelor preset", { ...defaultViewParams(), amp: SOUDELOR_STRENGTH * AMP_MAX, yLimit: Y_LIMIT }, true],
    ["quake from rest, max strength", { ...defaultViewParams(), input: "quake", amp: AMP_MAX, yLimit: Y_LIMIT }, false],
    ["damper off at max strength", { ...defaultViewParams(), amp: AMP_MAX, damperOn: false }, true],
  ];
  for (const [name, p, warm] of cases)
    it(`${name}: both lines stay inside, with headroom`, () => {
      const { worst } = worstFill(p, { warm, seconds: 40 });
      expect(worst).toBeLessThanOrEqual(1 / TRACE_HEADROOM + 1e-9);
      expect(worst).toBeGreaterThan(0.5); // and the box is actually used, not a tiny squiggle
    });

  // Phone (220 px canvas at 390 wide), the desktop clamp's ends (230, 400) and the post diagram (320).
  const HEIGHTS = [220, 230, 320, 400];

  it("maps the scale's edge inside the plot area at phone and desktop canvas heights", () => {
    for (const H of HEIGHTS) {
      const { top, height, plotTop, plotHeight } = traceBand(H);
      expect(top + height).toBe(H);
      expect(plotTop).toBeGreaterThanOrEqual(top);
      const s = 0.7;
      for (const v of [-s, -s / TRACE_HEADROOM, 0, s / TRACE_HEADROOM, s]) {
        const y = traceY(v, s, plotTop, plotHeight);
        expect(y).toBeGreaterThanOrEqual(plotTop + TRACE_PAD);
        expect(y).toBeLessThanOrEqual(plotTop + plotHeight - TRACE_PAD);
      }
      // Linear and shared: half the displacement is half the distance from the centre line.
      const mid = plotTop + plotHeight / 2;
      expect(Math.abs(traceY(s / 2, s, plotTop, plotHeight) - mid)).toBeCloseTo(Math.abs(traceY(s, s, plotTop, plotHeight) - mid) / 2, 6);
    }
  });

  it("keeps every plotted y out of the label strip, even past the scale (lines up to 2 px wide)", () => {
    const LINE_HALF = 1;
    for (const H of HEIGHTS) {
      const { top, height, plotTop, plotHeight, labelTop } = traceBand(H);
      // The label strip is the bottom of the band, its own reserved height, outside the plot.
      expect(labelTop).toBe(top + height - TRACE_LABEL_H);
      expect(plotTop + plotHeight).toBeLessThanOrEqual(labelTop);
      const s = 0.4;
      let lowest = -Infinity;
      for (let v = -5 * s; v <= 5 * s; v += s / 50) lowest = Math.max(lowest, traceY(v, s, plotTop, plotHeight));
      expect(lowest + LINE_HALF).toBeLessThan(labelTop);
    }
  });

  it("plays the real worst case with no line in the label strip", () => {
    const H = 220;
    const { plotTop, plotHeight, labelTop } = traceBand(H);
    const sim = new TmdSim({ ...defaultViewParams(), amp: AMP_MAX, damperOn: false });
    const trace = new Trace();
    warmUp(sim, trace);
    let scale: number | undefined;
    let lowest = -Infinity;
    for (let f = 0; f < 20 * 60; f++) {
      trace.run(sim, 1 / 60);
      scale = fitTraceScale(tracePeak(trace.bare, trace.damped, trace.len), scale);
      for (let i = 0; i < trace.len; i++) lowest = Math.max(lowest, traceY(trace.bare[i]!, scale, plotTop, plotHeight), traceY(trace.damped[i]!, scale, plotTop, plotHeight));
    }
    expect(lowest + 1).toBeLessThan(labelTop);
  });

  it("never shrinks below the floor, grows at once, relaxes slowly", () => {
    expect(fitTraceScale(0)).toBe(TRACE_FLOOR);
    expect(fitTraceScale(1, 0.2)).toBeCloseTo(TRACE_HEADROOM, 10);
    const relaxed = fitTraceScale(0.1, 1);
    expect(relaxed).toBeLessThan(1);
    expect(relaxed).toBeGreaterThan(0.9);
  });
});
