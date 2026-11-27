import { useMemo } from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { colors } from "../theme/tokens";
import { CameraRig, GlowPath, mix, Particles, Stage3D, straightRoute, Terrain, windingRoute } from "../three";
import { pick, type SceneProps } from "../types";

type Vec3 = [number, number, number];
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Vec3;

const CAMERAS = {
  "low-dolly": { from: { pos: [-1.2, 4.5, 84], look: [0, 0, 30] }, to: { pos: [0.8, 8.5, 70], look: [0, 0, 14] } },
  "high-orbit": { from: { pos: [-38, 46, 60], look: [0, 0, -8] }, to: { pos: [-20, 52, 76], look: [0, 0, -12] } },
  "pull-out": { from: { pos: [0, 6, 64], look: [0, 1, 20] }, to: { pos: [0, 90, 40], look: [0, 0, -20] } },
} satisfies Record<string, { from: { pos: Vec3; look: Vec3 }; to: { pos: Vec3; look: Vec3 } }>;

/**
 * The signal route over dark terrain. Props:
 *   route: straight | winding     camera: low-dolly | high-orbit | pull-out
 *   state: live | dimmed
 */
export const ThreeDSignalPath: React.FC<SceneProps> = ({ props, accent, durationInFrames }) => {
  const frame = useCurrentFrame();
  const route = pick(props.route, ["straight", "winding"] as const, "straight");
  const cam = CAMERAS[pick(props.camera, ["low-dolly", "high-orbit", "pull-out"] as const, "low-dolly")];
  const dimmed = pick(props.state, ["live", "dimmed"] as const, "live") === "dimmed";
  const curve = useMemo(() => (route === "winding" ? windingRoute() : straightRoute()), [route]);

  const t = interpolate(frame, [0, durationInFrames - 1], [0, 1], { easing: Easing.inOut(Easing.cubic) });
  const drawFrames = route === "winding" ? durationInFrames : Math.max(36, durationInFrames * 0.6);
  const progress = dimmed
    ? 1
    : interpolate(frame, [4, drawFrames], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: route === "winding" ? Easing.linear : Easing.bezier(0.65, 0, 0.35, 1),
      });

  const beamColor = dimmed ? `#${mix(accent, colors.textMuted, 0.65).getHexString()}` : accent;
  return (
    <Stage3D>
      <CameraRig position={lerp3(cam.from.pos as Vec3, cam.to.pos as Vec3, t)} lookAt={lerp3(cam.from.look as Vec3, cam.to.look as Vec3, t)} />
      <Terrain accent={accent} glow={dimmed ? 0.6 : 1} fogFar={cam === CAMERAS["pull-out"] ? 120 + t * 160 : 120} />
      <GlowPath curve={curve} progress={progress} color={beamColor} intensity={dimmed ? 1.6 : 6} halo={!dimmed} radius={route === "winding" ? 0.14 : 0.09} />
      <Particles frame={frame} color={accent} />
    </Stage3D>
  );
};
