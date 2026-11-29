import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { mono, sans } from "../theme/fonts";
import { colors, gutterPx, platformUi, px, WIDTH, zones } from "../theme/tokens";

export type HeroStatCounterProps = {
  value: number;
  /** Optional starting value (e.g. 14.65 → 13.33 counts down). Defaults to 0. */
  from?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  label: string;
  source?: string;
  /** Frames: count starts at `start` and lands at `start + countFrames`. */
  start: number;
  countFrames?: number;
  accent: string;
  /** Digit size multiplier (still limited by the safe width). */
  scale?: number;
};

const RAIL_BUFFER_PX = 32;

/** Approximate advance widths (em) for Inter 800 with tabular digits and -0.03em tracking. */
const estimateEm = (text: string) =>
  [...text].reduce((sum, ch) => {
    if (/[0-9]/.test(ch)) return sum + 0.66;
    if (ch === "," || ch === ".") return sum + 0.3;
    if (ch === "$") return sum + 0.68;
    if (ch === "%") return sum + 0.9;
    if (ch === " ") return sum + 0.26;
    if (ch === "→") return sum + 0.9;
    return sum + 0.72; // letters (e.g. "MS", "MI")
  }, 0) - text.length * 0.03;

const format = (n: number, decimals: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

export const HeroStatCounter: React.FC<HeroStatCounterProps> = ({
  value,
  from = 0,
  prefix = "",
  suffix = "",
  decimals = 0,
  label,
  source,
  start,
  countFrames = 36,
  scale = 1,
  accent,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = interpolate(frame, [start, start + countFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.exp),
  });
  const enter = spring({ frame: frame - start, fps, config: { damping: 16, stiffness: 160 } });
  const land = spring({ frame: frame - (start + countFrames * 0.6), fps, config: { damping: 9, stiffness: 260, mass: 0.6 } });

  const finalText = [value, from].map((v) => `${prefix}${format(v, decimals)}${suffix}`).sort((a, b) => b.length - a.length)[0];
  const shown = t >= 0.995 ? value : from + (value - from) * t;
  const text = `${prefix}${format(shown, decimals)}${suffix}`;

  // Keep clear of the right-hand button rail (plus room for the glow), then fit
  // the final string into 88% of that width using per-glyph advance estimates.
  const left = gutterPx;
  const width = WIDTH - gutterPx - platformUi.rightRailPx - RAIL_BUFFER_PX;
  const fontSize = Math.min(190 * scale, (width * 0.88) / estimateEm(finalText));

  return (
    <div
      style={{
        position: "absolute",
        top: px(zones.stat[0]),
        height: px(zones.stat[1] - zones.stat[0]),
        left,
        width,
        display: "flex",
        flexDirection: "column", isolation: "isolate",
        alignItems: "center",
        justifyContent: "center",
        opacity: enter,
        transform: `translateY(${(1 - enter) * 40}px)`,
      }}
    >
      <div style={{ position: "absolute", inset: "-10% -20%", background: "radial-gradient(ellipse 50% 50% at 50% 50%, rgba(7,8,12,0.78) 0%, rgba(7,8,12,0) 100%)", zIndex: -1 }} />
      <div
        style={{
          fontFamily: sans,
          fontWeight: 800,
          fontSize,
          fontVariantNumeric: "tabular-nums",
          letterSpacing: "-0.03em",
          color: accent,
          textShadow: `0 0 40px ${accent}88, 0 0 4px ${accent}`,
          transform: `scale(${1 + 0.04 * Math.sin(Math.min(land, 1) * Math.PI)})`,
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </div>
      <div style={{ marginTop: 14, font: `700 26px ${sans}`, letterSpacing: "0.32em", color: colors.textActive, textTransform: "uppercase" }}>
        {label}
      </div>
      {source ? (
        <div style={{ marginTop: 10, font: `500 18px ${mono}`, letterSpacing: "0.14em", color: colors.textMuted, textTransform: "uppercase" }}>
          {source}
        </div>
      ) : null}
    </div>
  );
};
