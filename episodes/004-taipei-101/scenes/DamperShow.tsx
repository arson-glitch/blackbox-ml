import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { colors, MediaBackdrop, type SceneProps } from "@engine";

/**
 * b06: "Mass damper of Taipei 101 201911" by Wpcpey (CC BY 4.0), a portrait view with visitors
 * at the railing above the ball. A slow push that pans from the ball up to the visitors.
 */
const DamperShow: React.FC<SceneProps<{ media: string }>> = (ctx) => {
  const frame = useCurrentFrame();
  const fy = interpolate(frame, [0, ctx.durationInFrames], [0.6, 0.3], { easing: Easing.inOut(Easing.sin) });
  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <MediaBackdrop {...ctx} props={{ media: ctx.props.media, focus: [0.5, fy], zoom: [1.12, 1.22], grade: 0.32, label: "ON SHOW" }} />
    </AbsoluteFill>
  );
};

export default DamperShow;
