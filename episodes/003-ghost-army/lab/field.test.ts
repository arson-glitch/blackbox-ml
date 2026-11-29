import { describe, expect, it } from "vitest";
import { FACTS } from "@lab/facts/003-ghost-army";
import { CONVICTION, FIELD_SIZE, analyst, evidence, farLook, luckyAt, makeDummySector, makeField, mulberry32, reveal, score, type Channels } from "./field";

const SEEDS = Array.from({ length: 2000 }, (_, i) => i * 7919 + 13);

describe("round one: from the air", () => {
  it("at a distance, a tank's look depends only on where it is, never on whether it is rubber", () => {
    for (const seed of SEEDS.slice(0, 200)) {
      for (const t of makeField(seed)) {
        const asRubber = farLook({ ...t, kind: "rubber" } as never);
        const asSteel = farLook({ ...t, kind: "steel" } as never);
        expect(asRubber).toEqual(asSteel);
      }
    }
  });

  it("any marking strategy based on what is visible scores about chance", () => {
    // A strategy can only see positions (farLook). Try several, including a seeded random one.
    const strategies: Record<string, (i: number) => boolean> = {
      none: () => false,
      all: () => true,
      front: (i) => farLook({ rank: Math.floor(i / 4), col: i % 4 }).scale > 0.9,
      left: (i) => farLook({ rank: Math.floor(i / 4), col: i % 4 }).x < 0.5,
    };
    for (const [name, pick] of Object.entries(strategies)) {
      let total = 0;
      for (const seed of SEEDS) {
        const marks = new Set(Array.from({ length: FIELD_SIZE }, (_, i) => i).filter(pick));
        total += score(makeField(seed), marks);
      }
      const mean = total / SEEDS.length;
      expect(mean, name).toBeGreaterThan(FIELD_SIZE * 0.4);
      expect(mean, name).toBeLessThan(FIELD_SIZE * 0.6);
    }
    const r = mulberry32(99);
    let total = 0;
    for (const seed of SEEDS) total += score(makeField(seed), new Set(Array.from({ length: FIELD_SIZE }, (_, i) => i).filter(() => r() < 0.5)));
    expect(total / SEEDS.length).toBeCloseTo(FIELD_SIZE / 2, 0);
  });

  it("a 'lucky' score is rare for a guesser", () => {
    const r = mulberry32(5);
    let lucky = 0;
    for (const seed of SEEDS) {
      const s = score(makeField(seed), new Set(Array.from({ length: FIELD_SIZE }, (_, i) => i).filter(() => r() < 0.5)));
      if (s >= luckyAt(FIELD_SIZE)) lucky++;
    }
    expect(lucky / SEEDS.length).toBeLessThan(0.01);
  });

  it("fields are deterministic per seed and roughly half rubber", () => {
    for (const seed of SEEDS.slice(0, 100)) {
      expect(makeField(seed)).toEqual(makeField(seed));
      const rubber = makeField(seed).filter((t) => t.kind === "rubber").length;
      expect(rubber).toBeGreaterThanOrEqual(5);
      expect(rubber).toBeLessThanOrEqual(7);
    }
  });

  it("the reveal classifies every tank by what it is, and scoring counts exact matches", () => {
    const field = makeField(42);
    const rubber = new Set(field.flatMap((t, i) => (t.kind === "rubber" ? [i] : [])));
    for (const t of field) expect(reveal(t).deflates).toBe(t.kind === "rubber");
    expect(score(field, rubber)).toBe(FIELD_SIZE);
    expect(score(field, new Set(Array.from({ length: FIELD_SIZE }, (_, i) => i).filter((i) => !rubber.has(i))))).toBe(0);
  });
});

describe("round two: listen", () => {
  it("the listening sector is entirely rubber", () => {
    expect(makeDummySector().every((t) => t.kind === "rubber")).toBe(true);
  });

  it("the sound-range fact used on screen is the verified one", () => {
    expect(FACTS.ga_sound_range.value).toBeGreaterThan(0);
    expect(FACTS.ga_sound_range.unit).toBe("miles");
  });
});

describe("round three: the deceiver", () => {
  const all = (visual: boolean, sound: boolean, radio: boolean): Channels => ({ visual, sound, radio });

  it("tanks alone leave the analyst unconvinced", () => {
    expect(analyst(all(true, false, false))).toBe("decoys");
  });
  it("sight, sound and radio together sell a division", () => {
    expect(analyst(all(true, true, true))).toBe("division");
  });
  it("sound or radio with nothing to see is only noise", () => {
    expect(analyst(all(false, true, false))).toBe("noise");
    expect(analyst(all(false, false, true))).toBe("noise");
    expect(analyst(all(false, true, true))).toBe("noise");
  });
  it("adding a channel never makes the analyst less convinced", () => {
    const combos = [0, 1, 2, 3, 4, 5, 6, 7].map((m) => all(!!(m & 1), !!(m & 2), !!(m & 4)));
    for (const a of combos)
      for (const k of ["visual", "sound", "radio"] as const) {
        if (a[k]) continue;
        const b = { ...a, [k]: true };
        expect(CONVICTION.indexOf(analyst(b)), `${JSON.stringify(a)} + ${k}`).toBeGreaterThanOrEqual(CONVICTION.indexOf(analyst(a)));
        expect(evidence(b)).toBe(evidence(a) + 1);
      }
  });
});
