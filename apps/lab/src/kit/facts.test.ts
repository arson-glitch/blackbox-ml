import { describe, expect, it } from "vitest";
import { createFacts, formatFact } from "./facts";

const src = [{ title: "t", publisher: "p", url: "https://example.org" }];
const F = createFacts({
  completed: { id: "completed", claim: "Completed in 2004", value: 2004, kind: "year", sources: src },
  storm: { id: "storm", claim: "Storm in 2015", value: 2015, kind: "year", sources: src },
  count: { id: "count", claim: "A count of 2004 things", value: 2004, sources: src },
  height: { id: "height", claim: "508 m", value: 508, unit: "m", sources: src },
  plate: { id: "plate", claim: "12.5 cm", value: 12.5, unit: "cm", sources: src },
  mass: { id: "mass", claim: "660 metric tons", value: 660, unit: "metric tons", sources: src },
  troops: { id: "troops", claim: "1,100 soldiers", value: 1100, unit: "soldiers", sources: src },
  quartz: { id: "quartz", claim: "usually 32,768 Hz", value: 32768, unit: "Hz", sources: src },
  frei: { id: "frei", claim: "8,192 Hz", value: 8192, unit: "Hz", sources: src },
  drift: { id: "drift", claim: "roughly 0.26 seconds per day", value: 0.26, unit: "s per day", sources: src },
  small: { id: "small", claim: "32 things", value: 32, sources: src },
} as const);

describe("formatFact", () => {
  it("shows a year exactly as written: 2004 → \"2004\"", () => {
    expect(formatFact(F.ref("completed"))).toBe("2004");
    expect(formatFact(F.ref("storm"))).toBe("2015");
  });

  it("never groups or rounds a year, even with a unit override", () => {
    expect(formatFact(F.ref("completed", { unit: "AD" }))).toBe("2004");
  });

  it("refuses to scale a year into a quiz distractor", () => {
    expect(() => F.wrong("completed" as never, 2)).toThrow(/year/);
  });

  it("keeps the existing number formatting for quantities", () => {
    expect(formatFact(F.ref("height"))).toBe("508 m");
    expect(formatFact(F.ref("plate"))).toBe("12.5 cm");
    expect(formatFact(F.ref("mass"))).toBe("660 metric tons");
    expect(formatFact(F.ref("troops"))).toBe("1,100 soldiers");
    // A non-year whole number is grouped and shown exactly (no 3-significant-figure rounding).
    expect(formatFact(F.ref("count"))).toBe("2,004");
  });

  it("shows whole numbers exactly: 32,768 is never 32,800", () => {
    expect(formatFact(F.ref("quartz"))).toBe("32,768 Hz");
    expect(formatFact(F.ref("frei"))).toBe("8,192 Hz");
    expect(formatFact(F.ref("drift"))).toBe("0.26 s per day");
    expect(formatFact(F.ref("plate"))).toBe("12.5 cm");
  });

  it("still trims non-integer results to three significant figures", () => {
    expect(formatFact(F.wrong("small", 1 / 3))).toBe("10.7");
  });

  it("derives exact numbers from a fact (the halving chain)", () => {
    const r = F.derived("quartz", 2 ** -4, { unit: "" });
    expect(formatFact(r)).toBe("2,048");
    expect(r.derived).toBe(true);
    expect(formatFact(F.derived("quartz", 2 ** -15, { unit: "" }))).toBe("1");
    expect(() => F.derived("completed" as never, 2)).toThrow(/year/);
  });

  it("can quote a number ungrouped, exactly as a source wrote it", () => {
    expect(formatFact(F.ref("quartz", { group: false }))).toBe("32768 Hz");
  });
});
