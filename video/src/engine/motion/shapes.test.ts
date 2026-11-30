import { describe, expect, it } from "vitest";
import { fork, lerpShape, loop, pathLength, resample, roundedRect, sine, toPath } from "./shapes";

describe("shapes", () => {
  it("resamples any shape to exactly n points", () => {
    for (const s of [roundedRect(500, 900, 120, 300, 30), loop(500, 900, 200, 200), sine(100, 900, 900, 60, 3), fork(540, 400, 600, 200)])
      expect(resample(s, 120).pts).toHaveLength(120);
  });

  it("spaces resampled points evenly along the path", () => {
    const s = resample(sine(0, 1000, 500, 0, 1), 11); // a flat line
    s.pts.forEach((p, i) => expect(p[0]).toBeCloseTo(i * 100, 6));
  });

  it("keeps a closed loop closed and an open line open", () => {
    expect(resample(loop(0, 0, 10, 10), 40).closed).toBe(true);
    expect(toPath(resample(loop(0, 0, 10, 10), 40))).toMatch(/Z$/);
    expect(toPath(resample(sine(0, 10, 0, 1, 1), 40))).not.toMatch(/Z$/);
  });

  it("closed resampling doesn't duplicate the start point", () => {
    const s = resample(loop(0, 0, 100, 100), 4);
    const [a, b] = [s.pts[0]!, s.pts[3]!];
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(1);
  });

  it("lerps between equal-count shapes and lands exactly on each end", () => {
    const a = resample(roundedRect(500, 900, 120, 300, 30), 64);
    const b = resample(loop(500, 900, 260, 260), 64);
    expect(lerpShape(a, b, 0).pts).toEqual(a.pts);
    expect(lerpShape(a, b, 1).pts).toEqual(b.pts);
    const mid = lerpShape(a, b, 0.5).pts[10]!;
    expect(mid[0]).toBeCloseTo((a.pts[10]![0] + b.pts[10]![0]) / 2, 9);
    expect(() => lerpShape(a, resample(b, 63), 0.5)).toThrow();
  });

  it("measures path length (a 100×100 square loop is 400)", () => {
    expect(pathLength({ pts: [[0, 0], [100, 0], [100, 100], [0, 100]], closed: true })).toBeCloseTo(400, 9);
  });
});
