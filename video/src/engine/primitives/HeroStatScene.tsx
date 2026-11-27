import { interpolate, useCurrentFrame } from "remotion";
import { CameraRig, Particles, Stage3D, Terrain } from "../three";
import type { SceneProps } from "../types";

/**
 * Minimal backdrop for stat-led beats: the counter itself is drawn by the
 * engine's stat layer whenever a beat has `stat:`.
 */
export const HeroStatScene: React.FC<SceneProps> = ({ accent, durationInFrames }) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [0, durationInFrames], [0, 1]);
  return (
    <Stage3D>
      <CameraRig position={[0, 14 + t * 2, 70 - t * 6]} lookAt={[0, 0, 20]} />
      <Terrain accent={accent} glow={0.5} />
      <Particles frame={frame} color={accent} count={1800} />
    </Stage3D>
  );
};
