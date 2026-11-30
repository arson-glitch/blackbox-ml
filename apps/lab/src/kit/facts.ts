/**
 * The only way a lesson can put a number on screen.
 *
 * Fact modules are generated from episode.yaml by `bb lab sync` and contain only
 * verified facts, as literal types. `createFacts(FACTS).ref("id")` therefore
 * fails to compile for a typo, an unverified fact, or a fact without a number.
 */

/** A verified fact as generated (deeply readonly, because the module is `as const`). */
export type FactData = {
  readonly id: string;
  readonly claim: string;
  readonly value?: number;
  readonly unit?: string;
  /** "year": shown as written, e.g. 2004 (no grouping, no rounding, no unit). */
  readonly kind?: "year";
  readonly sources: readonly { readonly title: string; readonly publisher: string; readonly url?: string; readonly citation?: string }[];
};

/**
 * A displayable reference to a fact. `factor` scales it: a quiz distractor (F.wrong) or, with
 * `derived`, exact arithmetic on a verified value (F.derived, e.g. 32,768 ÷ 2⁴ = 2,048).
 */
export type FactRef = {
  readonly kind: "fact";
  readonly id: string;
  readonly fact: FactData;
  readonly factor?: number;
  /** True for F.derived: a true number computed from the fact, not a wrong answer. */
  readonly derived?: boolean;
  /** Unit override for display, e.g. "/s" instead of "per second". Must not contain digits (lint). */
  readonly unit?: string;
  /** false: no thousands separator, for a number quoted exactly as a source wrote it ("32768 Hz"). */
  readonly group?: boolean;
};

type RefOpts = { unit?: string; group?: boolean };

type NumericIds<T> = { [K in keyof T]: T[K] extends { readonly value: number } ? K : never }[keyof T] & string;

export const createFacts = <T extends Record<string, FactData>>(all: T) => ({
  all,
  /** Show a verified number. */
  ref: <K extends NumericIds<T>>(id: K, opts: RefOpts = {}): FactRef => ({ kind: "fact", id, fact: all[id] as FactData, ...opts }),
  /**
   * A true number derived from a verified fact by exact arithmetic (e.g. the halving chain,
   * 32,768 × 2⁻ᵏ). Tagged data-derived="derived" so the audit traces it to its source fact.
   */
  derived: <K extends NumericIds<T>>(id: K, factor: number, opts: RefOpts = {}): FactRef => {
    if ((all[id] as FactData).kind === "year") throw new Error(`fact "${id}" is a year; a year can't be scaled`);
    return { kind: "fact", id, fact: all[id] as FactData, factor, derived: true, ...opts };
  },
  /**
   * A wrong answer for a quiz, derived from a verified fact by an explicit factor
   * (so the audit can trace every number on screen back to a source).
   */
  wrong: <K extends NumericIds<T>>(id: K, factor: number, opts: { unit?: string } = {}): FactRef => {
    if ((all[id] as FactData).kind === "year") throw new Error(`fact "${id}" is a year; a year can't be scaled into a distractor`);
    return { kind: "fact", id, fact: all[id] as FactData, factor, ...opts };
  },
  /** The raw value, for simulation maths only (never rendered directly). */
  value: <K extends NumericIds<T>>(id: K): number => (all[id] as FactData).value as number,
});

const TIGHT_UNITS = new Set(["%"]);

/**
 * Whole numbers are shown exactly (32,768 stays 32,768; 8,192 stays 8,192). Only non-integers
 * are trimmed to three significant figures (e.g. a distractor of 32 × ⅓ → 10.7).
 */
const trim = (v: number) => (Number.isInteger(v) ? v : Number(v.toPrecision(3)));

export const factValue = (r: FactRef) => trim((r.fact.value ?? NaN) * (r.factor ?? 1));

export const formatFact = (r: FactRef): string => {
  // Years are labels, not quantities: 2004 must never become "2,004" (grouping) or "2,000" (rounding).
  if (r.fact.kind === "year") {
    const y = r.fact.value;
    if (y === undefined || !Number.isInteger(y)) throw new Error(`fact "${r.id}" is a year without an integer value`);
    return String(y);
  }
  const v = factValue(r);
  if (!Number.isFinite(v)) throw new Error(`fact "${r.id}" has no numeric value`);
  const unit = r.unit ?? r.fact.unit ?? "";
  const n = v.toLocaleString("en-US", { maximumFractionDigits: 2, useGrouping: r.group !== false });
  if (!unit) return n;
  return TIGHT_UNITS.has(unit) || unit.startsWith("/") ? `${n}${unit}` : `${n} ${unit}`;
};

/** Deduplicated sources for a set of facts, in first-seen order. */
export const sourcesOf = (facts: readonly FactData[]) => {
  const seen = new Map<string, FactData["sources"][number]>();
  for (const f of facts) for (const s of f.sources) seen.set(s.url ?? s.citation ?? s.title, seen.get(s.url ?? s.citation ?? s.title) ?? s);
  return [...seen.values()];
};
