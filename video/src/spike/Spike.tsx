import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Grain } from "../fx/Grain";
import { LightBloom, Vignette } from "../fx/Vignette";
import { SafeZones } from "../layout/SafeZones";
import { HeroStatCounter } from "../scenes/HeroStatCounter";
import { KineticHeadline } from "../scenes/KineticHeadline";
import { accentAt } from "../theme/accent";
import { colors } from "../theme/tokens";
import { SignalScene } from "./SignalScene";

export type SpikeProps = { showSafeZones: boolean; twistFrame: number };

/** 3-second look-dev spike: 3D + bloom + grain + vignette + typography + safe zones. */
export const Spike: React.FC<SpikeProps> = ({ showSafeZones, twistFrame }) => {
  const frame = useCurrentFrame();
  const { accent, heat } = accentAt(frame, twistFrame);

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <SignalScene accent={accent} heat={heat} />
      <LightBloom color={accent} y={0.48} opacity={0.22 + heat * 0.1} />
      <Vignette />
      <KineticHeadline
        accent={accent}
        words={[
          { text: "They", start: 2 },
          { text: "paid", start: 9 },
          { text: "$300 million", start: 16, emphasis: true },
          { text: "for", start: 34 },
          { text: "3 milliseconds.", start: 40 },
        ]}
      />
      <HeroStatCounter
        value={300_000_000}
        prefix="$"
        label="Tunnel cost"
        source="Spread Networks · 2010"
        start={14}
        countFrames={34}
        accent={accent}
      />
      <Grain opacity={0.08} />
      {showSafeZones ? <SafeZones /> : null}
    </AbsoluteFill>
  );
};
