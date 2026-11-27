import type { PrimitiveName } from "@blackbox/schema";
import { ComparisonSplit } from "./primitives/ComparisonSplit";
import { GeoMap } from "./primitives/GeoMap";
import { MediaBackdrop } from "./primitives/MediaBackdrop";
import { HeroStatScene } from "./primitives/HeroStatScene";
import { TelemetryHUD } from "./primitives/TelemetryHUD";
import { ThreeDSignalPath } from "./primitives/ThreeDSignalPath";
import type { SceneComponent } from "./types";

/**
 * Engine primitives by name. Typed against the schema's PRIMITIVES list, so
 * adding a name there without a component here (or vice versa) fails typecheck.
 */
export const PRIMITIVE_REGISTRY: Record<PrimitiveName, SceneComponent> = {
  ThreeDSignalPath,
  HeroStatCounter: HeroStatScene,
  ComparisonSplit,
  TelemetryHUD,
  GeoMap,
  MediaBackdrop,
};
