/**
 * BlackBox Lab contracts — shared by the CLI (generation + lint) and the site.
 *
 * The site never sees episode.yaml directly. `bb lab sync` turns each episode's
 * VERIFIED facts into a typed module, so a lesson can only reference a number
 * that a human has checked against its sources.
 */
import { z } from "zod";

/** A verified fact as shipped to the browser (claim + value + sources, nothing else). */
export type LabFact = {
  id: string;
  claim: string;
  value?: number;
  unit?: string;
  kind?: "year";
  sources: { title: string; publisher: string; url?: string; citation?: string }[];
};

/** A Lab-scoped photo/illustration as shipped to the site (credit + web derivatives). */
export type LabImage = {
  id: string;
  /** Site paths, small → large. */
  srcset: { src: string; width: number }[];
  width: number;
  height: number;
  title: string;
  author: string;
  license: string;
  licenseUrl?: string;
  sourceUrl: string;
  /** The exact credit line shown under the image and in the credits block. */
  credit: string;
};

/** One published episode in the Lab manifest (apps/lab/content/episodes.json), written by `bb export`. */
export const LabManifestEntry = z.object({
  slug: z.string(),
  /** YYYY-MM-DD of the export that published it. */
  publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Site path of the card thumbnail, e.g. "episodes/<slug>/cover.jpg"; null until a cover exists. */
  cover: z.string().nullable(),
});
export const LabManifest = z.object({ episodes: z.array(LabManifestEntry) });
export type LabManifest = z.infer<typeof LabManifest>;
export type LabManifestEntry = z.infer<typeof LabManifestEntry>;

/** Channel-level links for the hub buttons (apps/lab/content/channel.json). A null URL hides the button. */
export const LabChannel = z.object({
  handle: z.string(),
  tagline: z.string(),
  /** Public source repository, linked from the hub footer. */
  repo: z.url(),
  links: z.object({ youtube: z.url().nullable(), instagram: z.url().nullable(), tiktok: z.url().nullable() }),
  /**
   * Newsletter signup (Buttondown embed form, no JS). An empty username still renders the box,
   * with a disabled "Signup opens soon" button, and the build logs a warning.
   * TODO: set the Buttondown username.
   */
  newsletter: z.object({ buttondownUsername: z.string().regex(/^[A-Za-z0-9_-]*$/, "a Buttondown username: letters, digits, _ or -") }),
});
export type LabChannel = z.infer<typeof LabChannel>;
