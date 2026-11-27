import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { Episode } from "@blackbox/schema";
import { episodeDir } from "./paths";

export type Loaded = {
  slug: string;
  dir: string;
  episode: Episode;
  caption: string | null;
};

export class EpisodeError extends Error {}

export const loadEpisode = (slug: string): Loaded => {
  const dir = episodeDir(slug);
  const file = join(dir, "episode.yaml");
  if (!existsSync(file)) throw new EpisodeError(`No episode at ${file}`);
  const raw = parse(readFileSync(file, "utf8"));
  const result = Episode.safeParse(raw);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  ✗ ${i.path.join(".") || "(root)"}: ${i.message}`);
    throw new EpisodeError(`episode.yaml failed schema validation:\n${lines.join("\n")}`);
  }
  if (result.data.slug !== slug) throw new EpisodeError(`slug in episode.yaml (${result.data.slug}) ≠ folder name (${slug})`);
  const captionPath = join(dir, result.data.caption);
  const caption = existsSync(captionPath) ? readFileSync(captionPath, "utf8") : null;
  return { slug, dir, episode: result.data, caption };
};
