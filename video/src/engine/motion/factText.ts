import type { Fact } from "@blackbox/schema";

/**
 * The video's one number formatter for facts. Years are labels: String(1927), never through
 * a locale formatter (no "1,927"). Other values group exactly ("32,768"), never rounded.
 */
export const factText = (f: Pick<Fact, "value" | "kind"> | undefined, opts: { group?: boolean } = {}): string => {
  if (!f || f.value === undefined) throw new Error("factText: fact has no value");
  if (f.kind === "year") return String(f.value);
  return opts.group === false ? String(f.value) : numText(f.value);
};

/** Exact grouping for a computed number (e.g. 32,768 ÷ 2^k). */
export const numText = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 6 });
