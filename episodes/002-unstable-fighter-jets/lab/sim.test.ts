import { describe, expect, it } from "vitest";
import { FACTS } from "@lab/facts/002-unstable-fighter-jets";
import { DT, PitchSim, median3 } from "./sim";

// The sim is driven by the verified facts, never by copies of their numbers.
const params = {
  doubleTimeSec: FACTS.x29_time_to_double.value / 1000,
  controlRateHz: FACTS.x29_fcs_rate.value,
};

describe("computer OFF (manual)", () => {
  it("an uncorrected error doubles every time-to-double", () => {
    const s = new PitchSim({ ...params, turbulence: 0 }, "manual", 7);
    s.run(s.gustAt + DT);
    const t0 = s.theta;
    s.run(params.doubleTimeSec);
    expect(s.theta / t0).toBeCloseTo(2, 1);
  });

  it("does not move before the gust, and ignores early input", () => {
    const s = new PitchSim(params, "manual", 3);
    s.run(s.gustAt - 0.05, () => 1);
    expect(s.theta).toBe(0);
    expect(s.reaction).toBeNull();
  });

  it("a perfect pilot with human reaction time still loses it", () => {
    // Delayed proportional control (a textbook pilot) at the verified human reaction time.
    // For θ̇ = λθ + u(t−τ), no gain stabilises the jet once λτ > 1 — here λτ ≈ 1.23.
    const tau = FACTS.human_reaction.value / 1000;
    const lag = Math.round(tau / DT);
    for (const gain of [0.05, 0.1, 0.2, 0.4, 0.8]) {
      for (const seed of [1, 2, 3]) {
        const history: number[] = [];
        const s = new PitchSim(params, "manual", seed).run(10, (sim) => {
          history.push(sim.phase === "flying" ? sim.theta : 0);
          const seen = history[history.length - 1 - lag] ?? 0;
          return Math.max(-1, Math.min(1, -gain * seen));
        });
        expect(s.phase, `gain ${gain}, seed ${seed}`).toBe("crashed");
      }
    }
  });

  it("records the reaction time from the gust", () => {
    const s = new PitchSim(params, "manual", 5);
    s.run(10, (sim) => (sim.flown > 0.3 ? -Math.sign(sim.theta) : 0));
    expect(s.reaction).toBeCloseTo(0.3, 1);
    expect(s.doublingsBeforeReaction).toBeCloseTo(0.3 / params.doubleTimeSec, 0);
  });
});

describe("computer ON (fly-by-wire)", () => {
  it("corrects at the flight-computer rate", () => {
    const s = new PitchSim(params, "fbw", 1).run(2);
    expect(s.corrections).toBeGreaterThanOrEqual(2 * params.controlRateHz - 1);
    expect(s.corrections).toBeLessThanOrEqual(2 * params.controlRateHz + 1);
  });

  it("holds the jet while the player shakes the stick, through channel faults", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      let k = 0;
      const s = new PitchSim(params, "fbw", seed).run(30, () => (Math.floor(k++ / 20) % 2 ? 1 : -1));
      expect(s.phase).toBe("flying");
      expect(Math.abs(s.theta)).toBeLessThan(s.p.failDeg / 3);
      expect(s.outvoted).toBeGreaterThan(0);
    }
  });

  it("the voter ignores one hard-over channel", () => {
    expect(median3(0.1, 1, 0.12)).toBeCloseTo(0.12);
    expect(median3(-1, 0.1, 0.12)).toBeCloseTo(0.1);
  });
});
