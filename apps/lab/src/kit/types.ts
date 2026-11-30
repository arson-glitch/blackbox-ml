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
 * A block of a lesson's article (the written story under the interactive).
 * Rendered at build time as static HTML: no JS on the page for the article.
 */
export type ArticleBlock =
  /** Plain text, or rich text when a heading names a verified number ("Where 32,768 comes from"). */
  | { kind: "heading"; text: string | RichText }
  | { kind: "p"; text: RichText }
  /** A credited image by media id (scope "lab" in episode.yaml); shown unmodified, credit underneath. */
  | { kind: "figure"; image: string; alt: string; label?: string }
  /**
   * The lesson's own illustration, rendered at build time to inline SVG (no JS, no image file).
   * `id` names a renderer exported from the episode's lab/drawings.ts, which only the build
   * loads (never the browser). `labels` sit above its left and right halves.
   */
  | { kind: "drawing"; id: string; alt: string; caption: string; credit: string; labels?: readonly [string, string] }
  /** A link back up to the interactive, e.g. after the "How it works" section. */
  | { kind: "try"; text: string };

export type Article = {
  /** The article's heading (sentence case). */
  title: string;
  blocks: ArticleBlock[];
};

/** What an episode's optional `lab/drawings.ts` exports as `drawings`: build-time SVG renderers by id. */
export type Drawings = Record<string, (alt: string) => string>;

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
  /** Optional written story shown on the same page, below the lesson. */
  article?: Article;
};
