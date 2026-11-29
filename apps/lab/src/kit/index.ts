/** Public API for lesson modules in episodes/<slug>/lab/. */
export { createFacts, formatFact, factValue, sourcesOf, type FactData, type FactRef } from "./facts";
export { q, plain, Fact, Measured, Text, Reticle, type RichText } from "./text";
export type { Article, ArticleBlock, Drawings, LessonModule, PlayResult, PlayStat, QuizQuestion } from "./types";
export { usePrefersReducedMotion } from "./motion";
export { SvgCanvas } from "./svg-canvas";
