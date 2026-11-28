/** In the browser: load one lesson's code on demand, so each lesson page ships only its own chunk. */
import type { LessonModule } from "@lab/kit";

const lazy = import.meta.glob<{ lesson: LessonModule }>("../../../../episodes/*/lab/index.ts");

export const loadLesson = async (slug: string): Promise<LessonModule> => {
  const entry = Object.entries(lazy).find(([p]) => p.includes(`/episodes/${slug}/lab/`));
  if (!entry) throw new Error(`no lesson for ${slug}`);
  return (await entry[1]()).lesson;
};
