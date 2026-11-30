import { Easing, interpolate, interpolateColors } from "remotion";
import type { Palette } from "../types";
import { colors } from "./tokens";

export const defaultPalette: Palette = { cool: colors.cool, hot: colors.hot, amber: colors.amber };

/**
 * Colour escalation: cool until the twist frame, then a fast blend to hot.
 * Returns the accent and a 0..1 heat value for other effects.
 */
export const accentAt = (frame: number, twistFrame: number, palette: Palette = defaultPalette, rampFrames = 12) => {
  // No twist beat (twistFrame = Infinity): the accent stays cool for the whole episode.
  if (!Number.isFinite(twistFrame)) return { accent: palette.cool, heat: 0 };
  const heat = interpolate(frame, [twistFrame, twistFrame + rampFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const accent = interpolateColors(heat, [0, 1], [palette.cool, palette.hot]);
  return { accent, heat };
};
