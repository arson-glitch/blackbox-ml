import { interpolate, interpolateColors, Easing } from "remotion";
import { colors } from "./tokens";

/**
 * Colour escalation: cool cyan until the twist beat, then a fast blend to
 * crimson. Returns the accent and a 0..1 "heat" value for other effects.
 */
export const accentAt = (frame: number, twistFrame: number, rampFrames = 12) => {
  const heat = interpolate(frame, [twistFrame, twistFrame + rampFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const accent = interpolateColors(heat, [0, 1], [colors.cool, colors.hot]);
  return { accent, heat };
};
