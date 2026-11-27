import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { mono, sans } from "../theme/fonts";
import { colors, gutterPx, platformUi, px, WIDTH } from "../theme/tokens";
import type { SceneProps } from "../types";

type Props = { left: string; right: string; leftLabel?: string; rightLabel?: string; from?: string; to?: string };

const fmt = (v: number, unit?: string) => `${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}${unit ? ` ${unit.toUpperCase()}` : ""}`;

/**
 * Two lanes racing the same distance; each pulse's travel time is
 * proportional to its fact value, so the faster link visibly arrives first.
 */
export const ComparisonSplit: React.FC<SceneProps<Props>> = ({ props, facts, accent, speechFrame, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lanes = [
    { fact: facts[props.left], label: props.leftLabel ?? props.left },
    { fact: facts[props.right], label: props.rightLabel ?? props.right },
  ];
  const values = lanes.map((l) => l.fact?.value ?? 1);
  const max = Math.max(...values);
  const winner = values.indexOf(Math.min(...values));

  const start = Math.max(4, speechFrame - 4);
  const slowest = Math.max(24, Math.min(durationInFrames - start - 12, 2.2 * fps));
  const x0 = gutterPx + 40;
  const x1 = WIDTH - platformUi.rightRailPx - 40;
  const appear = spring({ frame, fps, config: { damping: 18, stiffness: 140 } });

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      {/* faint grid */}
      <AbsoluteFill
        style={{
          opacity: 0.35,
          backgroundImage: `linear-gradient(${accent}22 1px, transparent 1px), linear-gradient(90deg, ${accent}22 1px, transparent 1px)`,
          backgroundSize: "54px 54px",
          maskImage: "radial-gradient(ellipse 70% 45% at 50% 42%, black 0%, transparent 100%)",
        }}
      />
      {lanes.map((lane, i) => {
        const y = px(0.35 + i * 0.13);
        const dur = (slowest * values[i]) / max;
        const p = interpolate(frame, [start, start + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) });
        const arrived = p >= 1;
        const isWinner = i === winner;
        const laneColor = arrived && !isWinner ? colors.textMuted : accent;
        const px1 = x0 + (x1 - x0) * p;
        return (
          <div key={i} style={{ opacity: appear, transform: `translateY(${(1 - appear) * 30}px)` }}>
            <div style={{ position: "absolute", left: x0, top: y - 64, font: `500 24px ${mono}`, letterSpacing: "0.18em", color: colors.textActive, textTransform: "uppercase" }}>
              {lane.label}
            </div>
            <div style={{ position: "absolute", left: x0, top: y - 2, width: x1 - x0, height: 4, background: `${colors.textMuted}44`, borderRadius: 2 }} />
            <div
              style={{
                position: "absolute",
                left: x0,
                top: y - 3,
                width: px1 - x0,
                height: 6,
                borderRadius: 3,
                background: `linear-gradient(90deg, ${laneColor}00, ${laneColor})`,
                boxShadow: `0 0 18px ${laneColor}`,
              }}
            />
            {p > 0 && !arrived ? (
              <div style={{ position: "absolute", left: px1 - 13, top: y - 13, width: 26, height: 26, borderRadius: 13, background: "#fff", boxShadow: `0 0 24px 8px ${accent}` }} />
            ) : null}
            {["CHI", "NJ"].map((tag, k) => (
              <div key={tag} style={{ position: "absolute", left: k ? x1 - 30 : x0 - 4, top: y + 18, font: `500 20px ${mono}`, letterSpacing: "0.14em", color: colors.textMuted }}>
                {tag}
              </div>
            ))}
            {arrived && lane.fact?.value !== undefined ? (
              <div
                style={{
                  position: "absolute",
                  right: WIDTH - x1,
                  top: y - 70,
                  font: `800 34px ${sans}`,
                  fontVariantNumeric: "tabular-nums",
                  color: isWinner ? accent : colors.textMuted,
                  textShadow: isWinner ? `0 0 18px ${accent}` : undefined,
                }}
              >
                {fmt(lane.fact.value, lane.fact.unit)}
              </div>
            ) : null}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
