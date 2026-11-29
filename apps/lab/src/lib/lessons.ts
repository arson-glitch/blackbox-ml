/**
 * Lesson discovery at BUILD time. Any episodes/<slug>/lab/index.ts exporting `lesson`
 * is a lesson; nothing in the site shell changes when Episode N gets one.
 * (The browser-side lazy loader lives in lessons.client.ts so it never pulls these in eagerly.)
 */
import type { Drawings, LessonModule } from "@lab/kit";

export const slugOf = (path: string) => path.match(/episodes\/([^/]+)\/lab\/index\.ts$/)?.[1] ?? "";

export const lessonsAtBuild = (): Map<string, LessonModule> => {
  const mods = import.meta.glob<{ lesson: LessonModule }>("../../../../episodes/*/lab/index.ts", { eager: true });
  const out = new Map<string, LessonModule>();
  for (const [path, mod] of Object.entries(mods)) {
    const slug = slugOf(path);
    if (mod.lesson.slug !== slug) throw new Error(`episodes/${slug}/lab: lesson.slug is "${mod.lesson.slug}", expected "${slug}"`);
    out.set(slug, mod.lesson);
  }
  return out;
};

/** Build-time only: an episode's article drawings (episodes/<slug>/lab/drawings.ts), rendered to inline SVG by the page. */
export const drawingsAtBuild = (slug: string): Drawings => {
  const mods = import.meta.glob<{ drawings: Drawings }>("../../../../episodes/*/lab/drawings.ts", { eager: true });
  const entry = Object.entries(mods).find(([p]) => p.includes(`/episodes/${slug}/lab/`));
  return entry?.[1].drawings ?? {};
};
