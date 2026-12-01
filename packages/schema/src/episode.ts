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
  /**
   * "year": a calendar year. Shown as written (2004, never "2,004" or "2,000"):
   * no grouping, no rounding, no unit.
   */
  kind: z.literal("year").optional(),
  notes: z.string().optional(),
}).refine((f) => f.kind !== "year" || (f.value !== undefined && Number.isInteger(f.value) && f.value >= 1000 && f.value <= 2999 && f.unit === undefined), {
  message: 'kind "year" needs an integer value 1000-2999 and no unit',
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
  /** Display size multiplier for the counter digits (visual only; not in the approval hash). */
  scale: z.number().min(0.5).max(2).default(1),
});

/** Where a beat SFX lands. Plain names keep the original behaviour (on the cut). */
export const SfxCue = z
  .object({
    name: z.enum(SFX),
    /**
     * "start" = the beat's cut (default) · "emphasis" = its first emphasised word ·
     * "words" = every spoken word · "end" = the beat's end · a number = seconds after the cut.
     */
    at: z.union([z.enum(["start", "emphasis", "words", "end"]), z.number().min(0)]).default("start"),
    /** Play only this much of the sound (seconds); default = the whole file. */
    durSec: z.number().positive().optional(),
    /** Level trim on top of the library level, dB. */
    gainDb: z.number().min(-30).max(12).default(0),
  })
  .strict();

/** How a beat's visuals arrive. "cut"/"fade" match the old `cut` flag; whips slide in from that side with motion blur. */
export const BEAT_ENTER = ["cut", "fade", "whip-left", "whip-right", "whip-up", "whip-down"] as const;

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
  /** Hard cut into this beat (no crossfade from the previous one). Visual only. */
  cut: z.boolean().default(false),
  scene: SceneRef,
  stat: StatRef.optional(),
  hud: z.boolean().default(false),
  sfx: z.array(z.union([z.enum(SFX), SfxCue])).default([]),
  /** Visual entrance (overrides `cut`). Whips are visual only: not in the approval hash. */
  enter: z.enum(BEAT_ENTER).optional(),
  /**
   * Seconds the beat's visuals start before its first word (default 0.12). 0 puts the cut
   * exactly on the word, e.g. a countdown on a fixed grid. Visual only.
   */
  leadInSec: z.number().min(0).max(0.5).optional(),
  /**
   * Silence inserted before this beat's first word, in seconds (timing only: the
   * narration text, and so the approval, is unchanged). Lets a line breathe.
   */
  pauseBefore: z.number().min(0).max(1.5).default(0),
  /**
   * Show this beat's first headline chunk whole, fully settled, from the beat's first
   * frame instead of typing it on word by word (a hook that reads on a frozen frame 0).
   * Later chunks type on as usual. Visual only.
   */
  captionInstant: z.boolean().default(false),
  /** Free-text direction for the visual, for humans. */
  direction: z.string().optional(),
});

const LonLat = z.object({ lon: z.number().min(-180).max(180), lat: z.number().min(-90).max(90) });

export const MAP_LAYERS = ["land", "lakes", "coast", "rivers", "states", "urban", "railroads", "roads"] as const;
export type MapLayer = (typeof MAP_LAYERS)[number];

/** Real geography rendered from Natural Earth (public domain) in the engine's dark style. */
export const MapMedia = z.object({
  type: z.literal("map"),
  points: z.array(LonLat.extend({ id, name: z.string(), note: z.string().optional() })).min(1),
  /** Great-circle routes between points, optionally through waypoints. */
  routes: z.array(z.object({ id, from: id, to: id, via: z.array(LonLat).default([]) })).default([]),
  /** [west, south, east, north]; defaults to the points' extent. */
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
  layers: z.array(z.enum(MAP_LAYERS)).default(["land", "lakes", "coast", "rivers", "states", "urban", "railroads"]),
});

export const PROVIDERS = ["wikimedia", "pexels", "unsplash"] as const;
const Provider = z.enum(PROVIDERS);

/** Real photo, fetched automatically by `bb assets` with licence + attribution. */
export const PhotoMedia = z.object({
  type: z.literal("photo"),
  query: z.string(),
  source: Provider.default("wikimedia"),
  fallback: z.array(Provider).default(["pexels", "unsplash"]),
  minWidth: z.number().int().default(1600),
  /** Index into the ranked, licence-filtered results (0 = best). */
  pick: z.number().int().min(0).default(0),
  /** Pin an exact Wikimedia Commons file, e.g. "File:Foo.jpg". Overrides query. */
  file: z.string().optional(),
  /**
   * Manual import: a DVIDS image id (dvidshub.net/image/<id>). Overrides query/source.
   * Accepted only if DVIDS marks it PUBLIC DOMAIN and credits a U.S. military photographer.
   */
  dvids: z.number().int().positive().optional(),
  /**
   * Where the asset may appear. "lab" = BlackBox Lab pages (shown unmodified, resized only).
   * A beat may only use media scoped to "video" (bb lint enforces it), which keeps
   * share-alike images out of edited video frames.
   */
  scope: z.array(z.enum(["video", "lab"])).min(1).default(["video"]),
  /** Exact credit line to show with the image on the Lab (overrides the generated one there). */
  credit: z.string().optional(),
  /**
   * The video adapts this image (text or graphics over it). Written under the asset in
   * LICENSES.md, e.g. a share-alike notice for the adapted frames. Display rule only.
   */
  adapted: z.string().optional(),
});

/** Real video clip (muted b-roll). */
export const FootageMedia = PhotoMedia.extend({
  type: z.literal("footage"),
  source: Provider.default("pexels"),
  fallback: z.array(Provider).default(["wikimedia"]),
  minWidth: z.number().int().default(1080),
});

/** Media ids a beat's scene uses: `props.media` plus any `props.photos` list. */
export const sceneMediaRefs = (props: Record<string, unknown>): unknown[] => [
  ...(props.media !== undefined ? [props.media] : []),
  ...(Array.isArray(props.photos) ? props.photos : props.photos !== undefined ? [props.photos] : []),
];

export const Media = z.discriminatedUnion("type", [MapMedia, PhotoMedia, FootageMedia]);
export type Media = z.infer<typeof Media>;
export type MapMedia = z.infer<typeof MapMedia>;
export type PhotoMedia = z.infer<typeof PhotoMedia>;
export type FootageMedia = z.infer<typeof FootageMedia>;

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
        /** Hold after the last word before the hard cut, in seconds (visual timing only). */
        outroSec: z.number().min(0).max(6).default(0.7),
      })
      .prefault({}),
    palette: z
      .object({ cool: hex.optional(), hot: hex.optional(), amber: hex.optional() })
      .prefault({}),
    voice: Voice,
    /** Music bed: a library track (assets/music) or synth name; gainDb = LU below the narration before ducking. */
    music: z
      .object({
        bed: z.string(),
        gainDb: z.number().max(0).default(-16),
        /** Seconds into the track to start from (skip a quiet intro). */
        startOffsetSec: z.number().min(0).default(0),
        /** Beat whose start the music enters on; default = from the first frame. */
        enterAtBeat: z.string().optional(),
        fadeInSec: z.number().min(0).max(5).default(0.4),
      })
      .optional(),
    /**
     * Gapless narration: a deterministic edit of the TTS take (cached next to it) that cuts
     * the silences and breaths between words down to a fixed gap, shifting the word timings
     * with it, and can lay single-word beats on a fixed time grid. Timing only: not part of
     * the approval hash or the TTS cache key (the words and the voice are unchanged).
     */
    voiceEdit: z
      .object({
        /** Gap kept between words, ms. */
        keepGapMs: z.number().min(0).max(400).default(40),
        /** Gap kept after a word ending in . , ? ! : or ; (ms). */
        keepGapAfterPunctMs: z.number().min(0).max(600).default(90),
        /**
         * Gap kept after a sentence end (. ? !), ms. Like every keep it's a cap: a shorter gap in
         * the take stays as it is. Defaults to keepGapAfterPunctMs (so commas and sentence ends
         * are treated alike unless this is set).
         */
        keepGapAfterSentenceMs: z.number().min(0).max(1000).optional(),
        /** Audio kept either side of a cut so consonants aren't clipped (ms; never more than half the kept gap). */
        padMs: z.number().min(0).max(80).default(25),
        /** Fade in/out at every splice (ms). */
        fadeMs: z.number().min(0).max(20).default(5),
        /** One-word beats placed exactly `stepSec` apart (each word starts on the grid). */
        grid: z
          .object({
            beats: z.array(z.string()).min(2),
            stepSec: z.number().min(0.15).max(2),
            /** Extra hold after the last grid word, on top of its own step (s). */
            holdLastSec: z.number().min(0).max(2).default(0.3),
            /** A word longer than its slot is sped up (pitch kept) by at most this factor. */
            maxTempo: z.number().min(1).max(2).default(1.35),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    /**
     * Re-voice single beats without re-voicing the script (e.g. a garbled number). Each patch is
     * a small TTS take of that beat's line (`text` may spell numbers out), with the main voice
     * and model; `previousText` is passed to the TTS for matching prosody, `speed` overrides
     * the voice speed for the patch only. Its words replace the beat's words in the edit;
     * captions still show the script's tokens.
     */
    voicePatches: z
      .array(
        z
          .object({
            beat: z.string(),
            text: z.string().min(1),
            previousText: z.string().optional(),
            speed: z.number().min(0.7).max(1.2).optional(),
          })
          .strict(),
      )
      .optional(),
    /** Automatic SFX: `chunk` plays on every caption chunk as it pops on. Visual-timing only. */
    sfxAuto: z
      .object({
        chunk: z.enum(SFX).optional(),
        /** A sound on each bracket-highlighted (*emphasis*) phrase as it pops on (lighter than every chunk). */
        emphasis: z.enum(SFX).optional(),
        gainDb: z.number().min(-30).max(12).default(0),
        /** Skip the pop on a beat's first chunk (the cut already has a sound). */
        skipBeatStart: z.boolean().default(false),
      })
      .strict()
      .optional(),
    /** Cover frame for export (defaults to just before the end of the first beat). */
    cover: z.object({ frame: z.number().int().min(0) }).optional(),
    /** Long storytelling caption, relative to the episode folder. Part of the approval hash. */
    caption: z.string().default("caption.md"),
    /** Where the published episode lives. Not part of the approval hash. Used by BlackBox Lab cards. */
    links: z
      .object({ instagram: z.url().optional(), youtube: z.url().optional(), tiktok: z.url().optional() })
      .strict()
      .optional(),
    facts: z.array(Fact).min(1),
    /** Real-world media by id; scenes reference them with `props.media`. Fetched by `bb assets`. */
    media: z.record(id, Media).default({}),
    beats: z.array(Beat).min(1),
  })
  .strict();

export type Episode = z.infer<typeof Episode>;
export type Beat = z.infer<typeof Beat>;
export type Fact = z.infer<typeof Fact>;
export type SceneRef = z.infer<typeof SceneRef>;
export type StatRef = z.infer<typeof StatRef>;
export type SfxCue = z.infer<typeof SfxCue>;
export type BeatEnter = (typeof BEAT_ENTER)[number];
export type VoiceEdit = NonNullable<Episode["voiceEdit"]>;
