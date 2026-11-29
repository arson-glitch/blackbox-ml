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
    // A non-year quantity still groups (and rounds to 3 significant figures), as before.
    expect(formatFact(F.ref("count"))).toBe("2,000");
  });
});
