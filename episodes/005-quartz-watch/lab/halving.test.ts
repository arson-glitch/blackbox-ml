import { describe, expect, it } from "vitest";
import { F } from "./facts";
import { blinks, chain, driftPerDay, isOneHz, outputAfter, secondsToOneSecondOff, stagesToOne, vibrations } from "./halving";

const QUARTZ = F.value("quartz_freq");
const STAGES = F.value("divider_stages");

describe("the halving chain", () => {
  it("32,768 is two to the fifteenth", () => {
    expect(2 ** 15).toBe(QUARTZ);
    expect(QUARTZ).toBe(32768);
    expect(STAGES).toBe(15);
  });

  it("fifteen halvings of 32,768 give exactly one pulse a second, through whole numbers", () => {
    expect(stagesToOne(QUARTZ)).toBe(STAGES);
    const c = chain(QUARTZ, STAGES);
    expect(c[0]).toBe(16384);
    expect(c[STAGES - 1]).toBe(1);
    for (const f of c) expect(Number.isInteger(f)).toBe(true);
    expect(isOneHz(QUARTZ, STAGES)).toBe(true);
    expect(isOneHz(QUARTZ, STAGES - 1)).toBe(false);
    expect(isOneHz(QUARTZ, STAGES + 1)).toBe(false);
  });

  it("the Astron's 8,192 Hz takes thirteen halvings (and so does Frei's design)", () => {
    expect(stagesToOne(F.value("astron_freq"))).toBe(F.value("astron_stages"));
    expect(stagesToOne(F.value("frei_freq"))).toBe(F.value("frei_stages"));
    expect(F.value("astron_stages")).toBe(13);
    expect(isOneHz(F.value("astron_freq"), F.value("astron_stages"))).toBe(true);
  });

  it("a frequency that isn't a power of two never lands on one by halving", () => {
    expect(stagesToOne(50_000)).toBeNull();
    expect(stagesToOne(32_000)).toBeNull();
    expect(stagesToOne(F.value("marrison_crystal") * 1000)).toBeNull();
  });
});

describe("Marrison's reducing gear", () => {
  it("divides by ten, twice: a factor of a hundred, never a halving", () => {
    const ten = F.value("marrison_divider");
    expect(ten).toBe(10);
    expect(outputAfter(1000, 2, "ten")).toBe(10);
    expect(outputAfter(1000, 2, "ten")).toBe(1000 / ten / ten);
    expect(chain(1000, 2, "ten")).toEqual([100, 10]);
    expect(outputAfter(1000, 2, "ten")).not.toBe(outputAfter(1000, 2, "half"));
  });
});

describe("drift (NIST's example)", () => {
  it("0.1 Hz off a 32,768 Hz crystal is roughly 0.26 s a day, one second in 327,680", () => {
    const off = F.value("drift_offset");
    expect(driftPerDay(off, QUARTZ)).toBeCloseTo(0.2637, 4);
    expect(driftPerDay(off, QUARTZ).toFixed(2)).toBe(String(F.value("drift_watch")));
    expect(secondsToOneSecondOff(off, QUARTZ)).toBeCloseTo(F.value("drift_seconds"), 6);
    expect(driftPerDay(-off, QUARTZ)).toBe(driftPerDay(off, QUARTZ));
  });

  it("the same 0.1 Hz on a one-swing-a-second pendulum is one second in ten", () => {
    expect(secondsToOneSecondOff(F.value("drift_offset"), 1)).toBeCloseTo(F.value("pendulum_window"), 9);
    expect(secondsToOneSecondOff(0, QUARTZ)).toBe(Infinity);
  });
});

describe("display helpers", () => {
  it("counts whole vibrations and only blinks LEDs slow enough to see", () => {
    expect(vibrations(1, QUARTZ)).toBe(QUARTZ);
    expect(vibrations(0.5, QUARTZ)).toBe(16384);
    expect(blinks(1)).toBe(true);
    expect(blinks(4)).toBe(true);
    expect(blinks(8)).toBe(false);
  });
});
