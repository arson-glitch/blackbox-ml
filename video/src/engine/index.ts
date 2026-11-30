/**
 * Public engine API for per-episode custom scenes (import from "@engine").
 * Nothing in the engine knows about any specific episode.
 */
export * from "./three";
export * from "./types";
export { accentAt, defaultPalette } from "./theme/accent";
export { colors, gutterPx, platformUi, px, safeCenterX, WIDTH, HEIGHT, zones } from "./theme/tokens";
export { mono, sans } from "./theme/fonts";
export { mulberry32, fbm, valueNoise } from "./fx/rng";
export { HudOverlay } from "./primitives/TelemetryHUD";
/** Primitives custom scenes can compose (e.g. markers over a real map, a year card over a photo). */
export { GeoMap } from "./primitives/GeoMap";
export { MediaBackdrop } from "./primitives/MediaBackdrop";
/** Fast-pacing motion grammar (EP5+): drift, whip-pans, dash flows, match-cut morphs, 2.5D labels, comparisons. */
export * from "./motion";
export { HeroStatCounter } from "./layers/HeroStatCounter";
