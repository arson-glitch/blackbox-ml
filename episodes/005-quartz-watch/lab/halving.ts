/**
 * The halving machine's arithmetic. Pure functions, no DOM.
 * A divider stage either halves its input (a binary flip-flop, as in every quartz watch) or,
 * for Marrison's refined clock, divides by ten (his "reducing gear"). Never mixed up.
 */

export type DividerKind = "half" | "ten";

/** Frequency after k stages of a given kind. */
export const outputAfter = (input: number, k: number, kind: DividerKind = "half") => input / (kind === "half" ? 2 : 10) ** k;

/** Every stage's output, stage 1 … n. */
export const chain = (input: number, n: number, kind: DividerKind = "half") => Array.from({ length: n }, (_, i) => outputAfter(input, i + 1, kind));

/**
 * How many halvings take `input` to exactly 1 Hz, or null if halving never lands on 1
 * (only a power of two does).
 */
export const stagesToOne = (input: number): number | null => {
  if (!Number.isInteger(input) || input < 1) return null;
  let n = 0;
  let f = input;
  while (f > 1) {
    if (f % 2) return null;
    f /= 2;
    n++;
  }
  return n;
};

/** True when exactly one pulse a second comes out. */
export const isOneHz = (input: number, k: number, kind: DividerKind = "half") => outputAfter(input, k, kind) === 1;

export const SECONDS_PER_DAY = 86_400;

/**
 * NIST's drift arithmetic: a crystal `offsetHz` off its nominal frequency gains or loses one
 * second every nominal/offset seconds, i.e. offset/nominal × a day's seconds per day.
 */
export const driftPerDay = (offsetHz: number, nominalHz: number) => (Math.abs(offsetHz) / nominalHz) * SECONDS_PER_DAY;

/** Seconds until the error adds up to one whole second. */
export const secondsToOneSecondOff = (offsetHz: number, nominalHz: number) => (offsetHz === 0 ? Infinity : nominalHz / Math.abs(offsetHz));

/** Vibrations of the crystal over `seconds` (an exact count of elapsed run time × rate). */
export const vibrations = (seconds: number, hz: number) => Math.floor(seconds * hz);

/** An LED fast enough to blink visibly (at its true rate) or a steady glow. */
export const BLINK_MAX_HZ = 4;
export const blinks = (hz: number) => hz <= BLINK_MAX_HZ;

/** LED state at time t for a square wave at hz (on for the first half of each cycle). */
export const ledOn = (hz: number, t: number) => (t * hz) % 1 < 0.5;
