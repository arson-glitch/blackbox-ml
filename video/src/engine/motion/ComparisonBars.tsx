import { interpolate, useCurrentFrame } from "remotion";
import { mono } from "../theme/fonts";
import { colors } from "../theme/tokens";

/**
 * A scale comparison as two labelled bars. "ticks": the top bar is packed with hair-thin
 * ticks (`denseTicks` of them, drawn as a texture), the bottom one holds a single fat tick.
 * "fill": two bars filling to `fills` (0..1) — e.g. a long drift against a short one.
 * Labels come from props (numbers in them must come from facts).
 */
export const ComparisonBars: React.FC<{
  x: number;
  y: number;
  width: number;
  labels: [string, string];
  accent: string;
  mode: "ticks" | "fill";
  /** "fill": target fill of each bar, 0..1. */
  fills?: [number, number];
  /** Local frame the bars draw on from. */
  at?: number;
  /** "ticks": ticks drawn in the dense bar (a texture; the label carries the real number). */
  denseTicks?: number;
  hot?: [boolean, boolean];
  /** Frames for "fill" bars to reach their fill (per bar). */
  fillFrames?: [number, number];
}> = ({ x, y, width, labels, accent, mode, fills = [1, 0.05], at = 0, denseTicks = 220, hot = [false, false], fillFrames = [24, 24] }) => {
  const frame = useCurrentFrame();
  const on = interpolate(frame, [at, at + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const barH = 46;
  const row = (k: 0 | 1) => {
    const color = hot[k] ? colors.hot : accent;
    const top = y + k * (barH + 64);
    const drawn = interpolate(frame, [at + k * 4, at + k * 4 + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    let body: React.ReactNode;
    if (mode === "ticks") {
      if (k === 0) {
        const n = Math.round(denseTicks * drawn);
        const shift = (frame * 3) % (width / denseTicks);
        body = (
          <svg width={width} height={barH} style={{ position: "absolute", left: 0, top: 0, filter: `drop-shadow(0 0 6px ${color})` }}>
            {Array.from({ length: n }, (_, i) => (
              <line key={i} x1={(i * width) / denseTicks + shift} x2={(i * width) / denseTicks + shift} y1={4} y2={barH - 4} stroke={color} strokeWidth={1.4} />
            ))}
          </svg>
        );
      } else {
        body = <div style={{ position: "absolute", left: 4, top: 2, width: 22, height: barH - 4, background: color, boxShadow: `0 0 18px ${color}`, opacity: drawn }} />;
      }
    } else {
      const f = fills[k] * interpolate(frame, [at + 4, at + 4 + fillFrames[k]], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      body = <div style={{ position: "absolute", left: 0, top: 0, width: Math.max(4, width * f), height: barH, background: color, boxShadow: `0 0 18px ${color}88` }} />;
    }
    return (
      <div key={k} style={{ position: "absolute", left: x, top, width, opacity: on }}>
        <div style={{ position: "absolute", left: 0, top: -40, font: `500 28px ${mono}`, letterSpacing: "0.08em", color: colors.textActive, whiteSpace: "nowrap", textShadow: `0 0 12px ${colors.base}` }}>{labels[k]}</div>
        <div style={{ position: "absolute", left: 0, top: 0, width, height: barH, border: `2px solid ${colors.textMuted}88`, background: `${colors.base}cc`, boxSizing: "border-box", overflow: "hidden" }}>{body}</div>
      </div>
    );
  };
  return (
    <>
      {row(0)}
      {row(1)}
    </>
  );
};
