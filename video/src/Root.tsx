import { Composition } from "remotion";
import { FPS, HEIGHT, WIDTH } from "./theme/tokens";
import { Spike, type SpikeProps } from "./spike/Spike";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Spike"
      component={Spike}
      durationInFrames={90}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ showSafeZones: false, twistFrame: 58 } satisfies SpikeProps}
    />
  );
};
