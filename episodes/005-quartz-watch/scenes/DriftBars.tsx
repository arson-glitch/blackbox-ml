import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { colors, ComparisonBars, factText, gutterPx, mono, platformUi, px, WIDTH, type SceneProps } from "@engine";

/**
 * b37 "boosts accuracy.": NIST's own comparison. The same 0.1 Hz error puts a pendulum clock off
 * by one second in ten seconds, but a 32,768 Hz watch only about 0.26 seconds a day.
 * The pendulum bar races to full; the watch bar barely moves (bar scales illustrative).
 */
const DriftBars: React.FC<SceneProps> = ({ accent, facts }) => {
  const frame = useCurrentFrame();
  const off = factText(facts.drift_offset);
  const win = factText(facts.pendulum_window);
  const day = factText(facts.drift_watch);
  const head = interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 6px)" }} />
      <div style={{ position: "absolute", left: gutterPx, top: px(0.33), font: `800 64px ${mono}`, letterSpacing: "0.06em", color: colors.textActive, opacity: head }}>
        {off} HZ OFF →
      </div>
      <ComparisonBars
        x={gutterPx}
        y={px(0.45)}
        width={WIDTH - gutterPx - platformUi.rightRailPx - 20}
        labels={[`PENDULUM · 1 S IN ${win} S`, `QUARTZ · ABOUT ${day} S A DAY`]}
        accent={accent}
        mode="fill"
        fills={[1, 0.03]}
        fillFrames={[8, 20]}
        at={2}
      />
      <div style={{ position: "absolute", left: gutterPx, top: px(0.62), font: `500 24px ${mono}`, letterSpacing: "0.1em", color: colors.textMuted }}>
        NIST · BAR SCALES ILLUSTRATIVE
      </div>
    </AbsoluteFill>
  );
};

export default DriftBars;
