import { z } from "zod";
import { PRIMITIVES, SFX } from "./primitives";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "expected #RRGGBB");
const slug = z.string().regex(/^\d{3}-[a-z0-9-]+$/, "expected NNN-kebab-case");
const id = z.string().regex(/^[a-z][a-z0-9_]*$/, "expected snake_case id");

export const Source = z
  .object({
  title: z.string(),
  url: z.url().optional(),
  /** Page/chapter reference for books and filings without a stable URL. */
  citation: z.string().optional(),
  publisher: z.string(),
  /** ISO date or year of publication. */
  date: z.string().optional(),
  /** Primary = the party itself (company release, filing, the book's own text). */
  kind: z.enum(["primary", "secondary", "derived"]),
  /** Exact wording that supports the claim, when available. */
  quote: z.string().optional(),
  })
  .refine((s) => s.url || s.citation, "source needs a url or a citation");

export const Fact = z.object({
  id,
  claim: z.string(),
  /** Numeric value used by counters. Omit for non-numeric claims. */
  value: z.number().optional(),
  unit: z.string().optional(),
  /** Ways the number may appear in narration, e.g. ["$300 million"]. Used by lint. */
  spoken: z.array(z.string()).default([]),
  sources: z.array(Source).min(1),
  /** Flipped to true by a human after checking the sources. Required for approval. */
  verified: z.boolean().default(false),
  notes: z.string().optional(),
});

/** Reference to a scene component: a shared engine primitive or a per-episode custom scene. */
export const SceneRef = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("primitive"), name: z.enum(PRIMITIVES), props: z.record(z.string(), z.unknown()).default({}) }),
  z.object({
    kind: z.literal("custom"),
    /** Component file at episodes/<slug>/scenes/<name>.tsx (default export). */
    name: z.string().regex(/^[A-Z][A-Za-z0-9]*$/),
    props: z.record(z.string(), z.unknown()).default({}),
  }),
]);

export const StatRef = z.object({
  fact: id,
  label: z.string(),
  /** Small source line under the label, e.g. "ZAYO · SEC 10-Q · 2017". */
  sourceLine: z.string().optional(),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
  decimals: z.number().int().min(0).max(3).default(0),
  /** Optional "from" value for counters like 14.65 → 13.33. */
  fromFact: id.optional(),
});

export const Beat = z.object({
  id: z.string().regex(/^b\d{2}(-[a-z0-9-]+)?$/, "expected b01-name"),
  /**
   * Narration. Markup (visual only, stripped before TTS):
   *   *word or phrase*  → emphasis (reticle lock-on, stays white)
   *   |                 → headline chunk break
   */
  text: z.string().min(1),
  /** Fact ids this line relies on. Every number in `text` must match one. */
  facts: z.array(id).default([]),
  /** Marks the twist: accent escalates cool → hot from here on. */
  twist: z.boolean().default(false),
  scene: SceneRef,
  stat: StatRef.optional(),
  hud: z.boolean().default(false),
  sfx: z.array(z.enum(SFX)).default([]),
  /** Free-text direction for the visual, for humans. */
  direction: z.string().optional(),
});

export const Voice = z.object({
  provider: z.literal("elevenlabs"),
  voiceId: z.string(),
  modelId: z.string(),
  settings: z
    .object({
      stability: z.number().min(0).max(1),
      similarity_boost: z.number().min(0).max(1),
      style: z.number().min(0).max(1).default(0),
      use_speaker_boost: z.boolean().default(true),
      speed: z.number().min(0.7).max(1.2).default(1),
    })
    .strict(),
});

export const Episode = z
  .object({
    schemaVersion: z.literal(1),
    slug,
    title: z.string(),
    series: z.string().default("Hidden Systems"),
    format: z
      .object({
        fps: z.literal(30).default(30),
        width: z.literal(1080).default(1080),
        height: z.literal(1920).default(1920),
        targetSeconds: z.tuple([z.number(), z.number()]).default([35, 55]),
      })
      .prefault({}),
    palette: z
      .object({ cool: hex.optional(), hot: hex.optional(), amber: hex.optional() })
      .prefault({}),
    voice: Voice,
    music: z.object({ bed: z.string(), gainDb: z.number().default(-24) }).optional(),
    /** Long storytelling caption, relative to the episode folder. Part of the approval hash. */
    caption: z.string().default("caption.md"),
    facts: z.array(Fact).min(1),
    beats: z.array(Beat).min(1),
  })
  .strict();

export type Episode = z.infer<typeof Episode>;
export type Beat = z.infer<typeof Beat>;
export type Fact = z.infer<typeof Fact>;
export type SceneRef = z.infer<typeof SceneRef>;
export type StatRef = z.infer<typeof StatRef>;
