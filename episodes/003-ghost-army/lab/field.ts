/**
 * Game logic for "Can you spot the fake army?". Pure functions, no DOM.
 *
 * The field is ILLUSTRATIVE: how many tanks it holds and which are rubber are game
 * choices, not a historical dummy count. Nothing here is shown as a fact.
 */

export type Kind = "rubber" | "steel";
export type Tank = {
  /** 0 = back rank (farthest), RANKS - 1 = front rank. */
  rank: number;
  /** 0 = leftmost. */
  col: number;
  kind: Kind;
};

export const RANKS = 3;
export const COLS = 4;
/** Tanks in the game field (a game parameter, not a historical count). */
export const FIELD_SIZE = RANKS * COLS;

/** Small deterministic PRNG so a seed always gives the same field. */
export const mulberry32 = (seed: number) => () => {
  let t = (seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** A field of RANKS × COLS tanks; roughly half are rubber (between 5 and 7 of 12). */
export const makeField = (seed: number): Tank[] => {
  const r = mulberry32(seed);
  const rubberCount = 5 + Math.floor(r() * 3);
  const order = Array.from({ length: FIELD_SIZE }, (_, i) => i).sort(() => r() - 0.5);
  const rubber = new Set(order.slice(0, rubberCount));
  return Array.from({ length: FIELD_SIZE }, (_, i) => ({ rank: Math.floor(i / COLS), col: i % COLS, kind: rubber.has(i) ? "rubber" : "steel" }));
};

/** A sector where every tank is rubber (round two). */
export const makeDummySector = (): Tank[] => Array.from({ length: FIELD_SIZE }, (_, i) => ({ rank: Math.floor(i / COLS), col: i % COLS, kind: "rubber" as const }));

/**
 * What an observer at altitude can see of a tank: position, size and haze only.
 * Deliberately a function of position alone; rubber and steel look identical.
 */
export type FarLook = { x: number; y: number; scale: number; haze: number };
export const farLook = (t: Pick<Tank, "rank" | "col">): FarLook => {
  const depth = (t.rank + 1) / RANKS; // 1/3 back … 1 front
  const scale = 0.45 + 0.55 * depth;
  const spread = 0.62 + 0.3 * depth;
  // Alternate ranks are staggered by half a column, like vehicles parked in a field (and so tap targets never stack).
  const x = 0.5 + ((t.col - (COLS - 1) / 2 + (t.rank % 2 ? 0.25 : -0.25)) / COLS) * spread;
  const y = 0.38 + 0.4 * ((t.rank + 0.5) / RANKS);
  return { x, y, scale, haze: 0.55 + 0.45 * depth };
};

/** How many tanks the player classified correctly (marked = "I think it's rubber"). */
export const score = (field: readonly Tank[], marked: ReadonlySet<number>) =>
  field.reduce((n, t, i) => n + ((t.kind === "rubber") === marked.has(i) ? 1 : 0), 0);

/** At or above this, a score is worth calling luck rather than chance. */
export const luckyAt = (size: number) => size - 1;

/** Reveal classification: what each tank does when the view zooms in. */
export const reveal = (t: Tank) => (t.kind === "rubber" ? { seams: true, deflates: true } : { seams: false, deflates: false });

// ───────────── Round three: the deceiver ─────────────

export type Channels = { visual: boolean; sound: boolean; radio: boolean };
export type Verdict = "empty" | "noise" | "decoys" | "probe" | "division";

/** How many independent kinds of evidence point at a division. */
export const evidence = (c: Channels) => (c.visual ? 1 : 0) + (c.sound ? 1 : 0) + (c.radio ? 1 : 0);

/**
 * The analyst's call. A simplified rule: tanks you can see but not hear look like decoys,
 * sound with nothing to see is just noise, and only sight, sound and radio together read as a division.
 */
export const analyst = (c: Channels): Verdict => {
  const n = evidence(c);
  if (n === 0) return "empty";
  if (!c.visual) return "noise";
  if (n === 1) return "decoys";
  if (n === 2) return "probe";
  return "division";
};

/** Verdicts from least to most convinced. */
export const CONVICTION: readonly Verdict[] = ["empty", "noise", "decoys", "probe", "division"];
