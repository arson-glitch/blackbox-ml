import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { colors, DashFlow, gutterPx, loop, MorphPath, mono, platformUi, px, sine, toPath, WIDTH, type SceneProps } from "@engine";
import { LOOP } from "./shots";

/**
 * b11 "One steady beat.": match cut from b10's circuit loop. The loop unrolls into a flat
 * sine wave, which then scrolls steadily on an oscilloscope grid, with a glow riding along it.
 */
const X0 = gutterPx;
const X1 = WIDTH - platformUi.rightRailPx - 20;

const SineBeat: React.FC<SceneProps> = ({ accent }) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const phase = frame * 0.35;
  const wave = sine(X0, X1, LOOP.cy, 150, 3, phase, 160);
  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <AbsoluteFill
        style={{
          backgroundImage: `repeating-linear-gradient(90deg, ${accent}14 0 1px, transparent 1px 90px), repeating-linear-gradient(0deg, ${accent}14 0 1px, transparent 1px 90px)`,
          backgroundPosition: `${-frame * 4}px 0`,
        }}
      />
      <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0 }}>
        <line x1={X0} x2={X1} y1={LOOP.cy} y2={LOOP.cy} stroke={`${accent}44`} strokeWidth={2} />
      </svg>
      <MorphPath from={loop(LOOP.cx, LOOP.cy, LOOP.r, LOOP.r, 96)} to={wave} t={t} color={accent} width={7} />
      {t >= 1 ? <DashFlow color={accent} glow={16} segments={[{ d: toPath(wave), speed: 18, dash: 40, gap: 120, width: 9, opacity: 0.9 }]} /> : null}
      <div style={{ position: "absolute", left: gutterPx, top: px(0.66), font: `500 28px ${mono}`, letterSpacing: "0.12em", color: colors.textMuted, opacity: t }}>
        CRYSTAL OSCILLATOR · STEADY FREQUENCY
      </div>
    </AbsoluteFill>
  );
};

export default SineBeat;
