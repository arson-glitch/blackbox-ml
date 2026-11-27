import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const findRoot = (start: string): string => {
  let dir = start;
  while (!existsSync(join(dir, "pnpm-workspace.yaml"))) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error("Could not find repo root (pnpm-workspace.yaml)");
    dir = parent;
  }
  return dir;
};

export const repoRoot = findRoot(dirname(fileURLToPath(import.meta.url)));
export const episodesDir = join(repoRoot, "episodes");
export const episodeDir = (slug: string) => resolve(episodesDir, slug);
export const cacheDir = join(repoRoot, "cache");
