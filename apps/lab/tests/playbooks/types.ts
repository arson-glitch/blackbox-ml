import type { Page } from "playwright";

/** What the shared audit hands a lesson's playbook. */
export type PlayCtx = {
  page: Page;
  slug: string;
  /** Context label (phone / desktop / reduced-motion), for screenshot names. */
  label: string;
  touch: boolean;
  reducedMotion: boolean;
  /** Fail if any visible digit is not a fact, a measured result, meta or a source. */
  audit: (where: string) => Promise<void>;
  noScroll: (where: string) => Promise<void>;
  shot: (name: string) => Promise<void>;
  ok: (msg: string) => void;
  fail: (msg: string) => void;
};

/**
 * One lesson's end-to-end route through its play stage. The shared harness handles the
 * hub, JS budget, intro, quiz, end screen, share text and progress around it.
 */
export type Playbook = {
  /** Accessible name of the intro's first Start button. */
  start: RegExp;
  /** From the intro (Start not yet pressed) to the first quiz question. */
  play: (c: PlayCtx) => Promise<void>;
  /** The share text the end screen copies, including the runner's quiz suffix. */
  share: RegExp;
  /** Optional: after Start, put the sim in a telling state for the screenshot script (tests/shots.ts). */
  shotSetup?: (page: Page) => Promise<void>;
};
