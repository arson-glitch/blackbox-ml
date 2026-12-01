import type { Beat, EpisodeData, Fact, ResolvedMedia } from "@blackbox/schema";

export type Palette = { cool: string; hot: string; amber: string };

/** Everything a scene gets from the engine. Frames inside a scene are local to its beat. */
export type SceneContext = {
  beat: Beat;
  beatIndex: number;
  /** Length of this beat's sequence in frames (includes the fade-in overlap). */
  durationInFrames: number;
  /** Local frame at which the beat's first word is spoken. */
  speechFrame: number;
  /** Local frame at which the beat's first emphasised phrase is spoken. */
  emphasisFrame: number;
  /** This beat's spoken words with local start and end frames (emphasis = group id or null). */
  words: { text: string; frame: number; endFrame: number; emphasis: string | null }[];
  facts: Record<string, Fact>;
  /** Fetched real-world media by id (null = declared but not fetched). */
  media: Record<string, ResolvedMedia | null>;
  palette: Palette;
  /** Current accent (cool → hot after the twist) and heat 0..1. */
  accent: string;
  heat: number;
};

export type SceneProps<P = Record<string, unknown>> = SceneContext & { props: P };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SceneComponent = React.FC<SceneProps<any>>;

export type GeneratedEpisode = {
  data: EpisodeData;
  customScenes: Record<string, SceneComponent>;
};

/** Read a string prop with a default and an allowed set. */
export const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
