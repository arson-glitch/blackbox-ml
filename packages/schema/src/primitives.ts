/**
 * Names of the engine's reusable scene primitives. The video package's
 * registry is typed as Record<PrimitiveName, Component>, so this list and the
 * real components can't drift apart.
 */
export const PRIMITIVES = [
  "ThreeDSignalPath",
  "HeroStatCounter",
  "ComparisonSplit",
  "TelemetryHUD",
  "GeoMap",
  "MediaBackdrop",
] as const;
export type PrimitiveName = (typeof PRIMITIVES)[number];

/** Global layers every episode gets; not referenced per beat. */
export const GLOBAL_LAYERS = ["KineticHeadline", "Grain", "Vignette", "LightBloom", "PostFX"] as const;

export const SFX = ["whoosh", "subhit", "tick", "glitch", "whip", "click", "pop", "ticker", "stamp", "zap", "blip"] as const;
export type SfxName = (typeof SFX)[number];
