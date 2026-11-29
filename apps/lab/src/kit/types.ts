import type { ComponentType } from "preact";
import type { RichText } from "./text";

/** One stat the player earned, shown on the end screen as a measured value. */
export type PlayStat = { label: string; value: number; unit?: string; decimals?: number };

export type PlayResult = {
  /** The headline result, e.g. survived 1.4 s. */
  headline: PlayStat;
  stats: PlayStat[];
  /** The shareable sentence, built from the player's own result. */
  shareLine: string;
};

export type QuizQuestion = {
  prompt: RichText;
  choices: RichText[];
  /** Index into `choices`. */
  answer: number;
  /** Shown after answering; should cite the fact the question is built on. */
  explain: RichText;
};

/**
 * What an episode's `lab/index.ts` exports as `lesson`.
 * Adding a lesson = adding one folder; the site discovers it by glob.
 */
export type LessonModule = {
  /** Must equal the episode folder name. */
  slug: string;
  title: string;
  /** One-line hook under the title. */
  intro: RichText;
  /** Name of the play step in the progress row (default "Play"), e.g. "Fly" or "Rounds". */
  playLabel?: string;
  /** The interactive part. Calls onDone once the player has finished playing. */
  Play: ComponentType<{ onDone: (r: PlayResult) => void }>;
  quiz: QuizQuestion[];
  /** "Simplified model" disclaimer. */
  modelNote: RichText;
  /** Fact ids whose sources are listed under the lesson. */
  cites: readonly string[];
};
