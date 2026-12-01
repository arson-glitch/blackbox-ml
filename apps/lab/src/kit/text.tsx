/** @jsxImportSource preact */
import type { FactRef } from "./facts";
import { formatFact } from "./facts";

/** Rich text whose only numbers are fact references: q`Doubles every ${F.ref("x")}.` */
export type RichText = readonly (string | FactRef)[];

export const q = (strings: TemplateStringsArray, ...refs: FactRef[]): RichText =>
  strings.flatMap((s, i) => (i < refs.length ? [s, refs[i] as FactRef] : [s])).filter((p) => p !== "");

export const plain = (t: RichText) => t.map((p) => (typeof p === "string" ? p : formatFact(p))).join("");

/** A verified number. data-fact lets the DOM audit trace it back to episode.yaml. */
export const Fact = ({ of }: { of: FactRef }) => (
  <span
    class="num fact"
    data-fact={of.id}
    data-kind={of.fact.kind === "year" ? "year" : undefined}
    data-derived={of.factor !== undefined ? (of.derived ? "derived" : "distractor") : undefined}
    title={of.factor === undefined || of.derived ? of.fact.claim : undefined}
  >
    {formatFact(of)}
  </span>
);

/** A number the player produced (time survived, reaction, score). Never a claim about the world. */
export const Measured = ({ value, decimals = 0, unit, group = false, ...rest }: { value: number; decimals?: number; unit?: string; class?: string; group?: boolean }) => (
  <span class={`num measured ${rest.class ?? ""}`} data-measured="">
    {group ? value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : value.toFixed(decimals)}
    {unit ? <span class="unit">{unit.startsWith("/") || unit === "%" ? unit : ` ${unit}`}</span> : null}
  </span>
);

export const Text = ({ t }: { t: RichText }) => (
  <>{t.map((p, i) => (typeof p === "string" ? p : <Fact key={i} of={p} />))}</>
);

/** Corner-bracket frame, the channel's signature (same motif as the video reticle). */
export const Reticle = ({ children, tone = "cool", class: cls = "" }: { children?: preact.ComponentChildren; tone?: "cool" | "hot" | "dim"; class?: string }) => (
  <div class={`reticle reticle--${tone} ${cls}`}>{children}</div>
);
