/**
 * Build-time illustrations for the post, by id (see ArticleBlock "drawing").
 * Loaded only by the site build, so none of this ships to the browser.
 */
import type { Drawings } from "@lab/kit";
import { tmdDiagramSvg } from "./diagram";

export const drawings: Drawings = { tmd: tmdDiagramSvg };
