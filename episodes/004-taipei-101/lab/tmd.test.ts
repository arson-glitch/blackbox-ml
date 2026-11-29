import { describe, expect, it } from "vitest";
import { AMP_MAX, defaultParams, defaultViewParams, TIME_SCALE, denHartog, energy, metresPerUnit, SOUDELOR_STRENGTH, steadyState, sweepPeaks, TmdSim, type Params } from "./tmd";

const P = (o: Partial<Params> = {}): Params => ({ ...defaultParams(), ...o });
const DT = 0.01;

/** Amplitude of x over the last `periods` forcing periods of a long RK4 run. */
const simAmplitude = (p: Params, seconds: number, periods = 4) => {
  const sim = new TmdSim(p);
  const n = Math.round(seconds / DT);
  const tail = Math.round((periods * 2 * Math.PI) / p.omega / DT);
  let x = 0;
  let y = 0;
  for (let i = 0; i < n; i++) {
    sim.step(DT);
    if (i > n - tail) {
      x = Math.max(x, Math.abs(sim.s.x));
      y = Math.max(y, Math.abs(sim.s.y));
    }
  }
  return { x, y, sim };
};

describe("tuned mass damper model", () => {
  it("Den Hartog's textbook tuning matches the formulas (mass ratio 2%)", () => {
    const d = denHartog(0.02);
    expect(d.f).toBeCloseTo(1 / 1.02, 10);
    expect(d.zetaD).toBeCloseTo(Math.sqrt(0.06 / (8 * 1.02 ** 3)), 10);
    expect(d.zetaD).toBeCloseTo(0.08407, 4);
  });

  it("RK4 conserves energy with no damping and no input (50 periods)", () => {
    const p = P({ amp: 0, zetaT: 0, zetaD: 0 });
    const sim = new TmdSim(p);
    sim.s = { x: 1, v: 0, y: 0.3, w: 0 };
    const e0 = energy(p, sim.s);
    const steps = Math.round((50 * 2 * Math.PI) / DT);
    for (let i = 0; i < steps; i++) sim.step(DT);
    expect(Math.abs(energy(p, sim.s) - e0) / e0).toBeLessThan(1e-6);
  });

  it("with damping and no input, energy only goes down, and the sinks account for it", () => {
    const p = P({ amp: 0 });
    const sim = new TmdSim(p);
    sim.s = { x: 1, v: 0, y: 0, w: 0 };
    const e0 = energy(p, sim.s);
    let prev = e0;
    for (let i = 0; i < 20000; i++) {
      sim.step(DT);
      const e = energy(p, sim.s);
      expect(e).toBeLessThanOrEqual(prev + 1e-12);
      prev = e;
    }
    expect(prev).toBeLessThan(0.01 * e0);
    expect(prev + sim.absorbedHyd + sim.absorbedStruct).toBeCloseTo(e0, 3);
  });

  it("RK4 steady state matches the analytic response within 2%", () => {
    for (const omega of [0.9, 1, 1.1]) {
      const p = P({ omega, amp: 0.01 });
      const a = simAmplitude(p, 1500);
      const ss = steadyState(p);
      expect(Math.abs(a.x - ss.x) / ss.x).toBeLessThan(0.02);
      expect(Math.abs(a.y - ss.y) / ss.y).toBeLessThan(0.02);
    }
  });

  it("textbook tuning beats a mistuned ball, and both beat no damper", () => {
    const tuned = sweepPeaks(P()).max.x;
    const low = sweepPeaks(P({ f: 0.8 })).max.x;
    const high = sweepPeaks(P({ f: 1.2 })).max.x;
    const bare = sweepPeaks(P({ damperOn: false })).max.x;
    expect(tuned).toBeLessThan(low);
    expect(tuned).toBeLessThan(high);
    expect(tuned).toBeLessThan(bare / 3);
    // Tuning is the point: the same ball, mistuned by 20%, lets the worst sway more than double.
    expect(low).toBeGreaterThan(2 * tuned);
    expect(high).toBeGreaterThan(2 * tuned);
  });

  it("with zero hydraulic damping the response splits into two peaks around the tuned frequency", () => {
    const p = P({ zetaD: 0 });
    const { peaks } = sweepPeaks(p);
    const big = peaks.filter((pk) => pk.x > 0.1);
    expect(big).toHaveLength(2);
    expect(big[0]!.omega).toBeLessThan(p.f);
    expect(big[1]!.omega).toBeGreaterThan(p.f);
    // At exactly the tuned frequency the tower stands still (the classic anti-resonance).
    expect(steadyState(p, p.f).x).toBeLessThan(1e-3 * big[0]!.x);
  });

  it("too much hydraulic damping locks the ball: it acts like dead weight, so the middle is best", () => {
    const locked = sweepPeaks(P({ zetaD: 50 })).max.x;
    const tuned = sweepPeaks(P()).max.x;
    // A rigid extra 2% of mass on the tower: X = amp / |1 − (1+μ)Ω² + 2iζΩ|.
    let deadWeight = 0;
    for (let o = 0.6; o <= 1.4; o += 0.0005) deadWeight = Math.max(deadWeight, 0.01 / Math.hypot(1 - 1.02 * o * o, 2 * 0.01 * o));
    expect(Math.abs(locked - deadWeight) / deadWeight).toBeLessThan(0.1);
    expect(tuned).toBeLessThan(locked / 3);
    const some = sweepPeaks(P({ zetaD: 0.02 })).max.x;
    expect(tuned).toBeLessThan(some);
  });

  it("at the tuned frequency the ball's swing lags the tower by about 90°", () => {
    const p = P({ omega: denHartog(0.02).f });
    expect(steadyState(p).lagDeg).toBeCloseTo(90, 0);
    const sim = simAmplitude(p, 1500).sim;
    expect(sim.phaseLagDeg()).toBeGreaterThan(80);
    expect(sim.phaseLagDeg()).toBeLessThan(100);
  });

  it("the Soudelor preset swings the ball about 1 m in the model's (illustrative) scale", () => {
    const k = metresPerUnit(1);
    const p = P({ amp: SOUDELOR_STRENGTH * AMP_MAX });
    expect(steadyState(p).y * k).toBeCloseTo(1, 6);
    expect(simAmplitude(p, 1500).y * k).toBeCloseTo(1, 1);
  });

  it("the bumper ring never lets the ball past the limit, and counts the energy it takes", () => {
    const k = metresPerUnit(1);
    const limit = 1.5 / k; // 150 cm in model units
    const p = P({ amp: AMP_MAX, yLimit: limit });
    const sim = new TmdSim(p);
    let maxY = 0;
    for (let i = 0; i < 100000; i++) {
      sim.step(DT);
      maxY = Math.max(maxY, Math.abs(sim.s.y));
    }
    expect(maxY).toBeLessThanOrEqual(limit + 1e-12);
    expect(sim.bumps).toBeGreaterThan(0);
    expect(sim.absorbedBump).toBeGreaterThan(0);
  });

  it("a quake input works too: the damper calms the tower against ground shaking", () => {
    const withD = simAmplitude(P({ input: "quake" }), 1500).x;
    const bare = simAmplitude(P({ input: "quake", damperOn: false }), 1500).x;
    expect(withD).toBeLessThan(bare / 3);
  });

  it("the opening view is already swaying at steady state, and the damper visibly wins within 2 s", () => {
    const p = defaultViewParams();
    const sim = new TmdSim(p);
    sim.setSteady();
    let bare = 0;
    let damped = 0;
    const steps = Math.round((2 * TIME_SCALE) / DT);
    for (let i = 0; i < steps; i++) {
      sim.step(DT);
      bare = Math.max(bare, Math.abs(sim.bare.x));
      damped = Math.max(damped, Math.abs(sim.s.x));
    }
    const ss = steadyState(p);
    // Already built up: the bare tower is at its full resonant sway from the first second.
    expect(bare).toBeGreaterThan(0.95 * ss.bare);
    expect(damped / bare).toBeLessThanOrEqual(0.5);
    // It is the true steady state: the damped tower's peak matches the analytic amplitude.
    expect(Math.abs(damped - ss.x) / ss.x).toBeLessThan(0.02);
    // And the phase dial reads about a quarter cycle from the start.
    expect(sim.phaseLagDeg()).toBeGreaterThan(70);
    expect(sim.phaseLagDeg()).toBeLessThan(110);
  });

  it("restart from rest really starts from rest", () => {
    const sim = new TmdSim(defaultViewParams());
    sim.setSteady();
    sim.reset();
    expect(sim.s).toEqual({ x: 0, v: 0, y: 0, w: 0 });
    expect(sim.bare).toEqual({ x: 0, v: 0 });
  });
});
